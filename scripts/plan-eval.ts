/**
 * Batería de pruebas de la IA del planificador.
 *
 *   npm run eval:ia            # todos los objetivos
 *   npm run eval:ia -- 1 3     # sólo los objetivos 1 y 3
 *
 * Requiere GEMINI_API_KEY (o ANTHROPIC_API_KEY). Gasta 2 peticiones por objetivo.
 * Detrás de un proxy HTTPS, Node necesita NODE_USE_ENV_PROXY=1.
 * Escribe el informe en docs/evaluacion-ia.md.
 */
import { writeFileSync } from "node:fs";
import { PLAN_SYSTEM, planPrompt, QUESTIONS_SYSTEM, questionsPrompt } from "../src/lib/ai/prompts";
import { AiError, generateJson, providerInfo } from "../src/lib/ai/providers";
import { AiPlanSchema, AiQuestionsSchema, type QuestionsInput } from "../src/lib/planner/schema";
import type { Category } from "../src/lib/types";

interface Case {
  title: string;
  category: Category;
  outcome: string;
  motivation: string;
  weeks: number;
  /** Contexto de la persona ficticia, usado como respuesta adicional */
  persona: string;
}

const CASES: Case[] = [
  { title: "Estudiar la Biblia en un año", category: "personal", outcome: "Haber leído la Biblia completa y entender su estructura", motivation: "Quiero conocer a fondo mi fe.", weeks: 52, persona: "Nunca la he leído entera. Leeré por la noche antes de dormir, unos 20 minutos." },
  { title: "Estar más sano", category: "health", outcome: "Tener más energía y dormir mejor", motivation: "Me noto cansado todo el día.", weeks: 13, persona: "Trabajo sentado en oficina, no hago ejercicio, bebo poca agua y ceno tarde." },
  { title: "Aprender inglés", category: "learning", outcome: "Mantener una conversación de trabajo de 30 minutos", motivation: "Mi empresa trabaja con clientes de fuera.", weeks: 52, persona: "Nivel básico del colegio, entiendo algo leyendo pero no hablo." },
  { title: "Ahorrar 10.000 €", category: "finance", outcome: "10.000 € en una cuenta de ahorro", motivation: "Entrada para un piso.", weeks: 52, persona: "Cobro 1.900 € netos al mes, pago 700 € de alquiler y no llevo control de gastos." },
  { title: "Dejar de fumar", category: "health", outcome: "Tres meses seguidos sin fumar", motivation: "Por mi salud y por mis hijos.", weeks: 13, persona: "Fumo 15 cigarrillos al día desde hace 10 años. Lo intenté una vez y recaí a las dos semanas." },
  { title: "Montar un negocio de repostería casera", category: "projects", outcome: "Ingresos de 1.000 € al mes", motivation: "Quiero dedicarme a lo que me gusta.", weeks: 26, persona: "Hago tartas para amigos, tengo trabajo a jornada completa y presupuesto inicial de 1.500 €." },
  { title: "Mejorar la relación con mi pareja", category: "relationships", outcome: "Sentirnos más conectados y discutir menos", motivation: "Llevamos una temporada distanciados.", weeks: 12, persona: "Llevamos 8 años, tenemos un hijo pequeño y apenas tenemos tiempo para nosotros." },
  { title: "Aprobar las oposiciones a auxiliar administrativo", category: "career", outcome: "Aprobar el examen", motivation: "Quiero estabilidad laboral.", weeks: 40, persona: "Trabajo media jornada por las mañanas; el temario tiene unos 25 temas." },
];

const GENERIC = /esfu[eé]rzate|s[eé] constante|mant[eé]n la motivaci[oó]n|mantente motivad|cree en ti|ten paciencia|organ[ií]zate mejor/i;

/** El plan gratuito limita peticiones por minuto: espera y reintenta. */
async function withRetry<T>(fn: () => Promise<T>): Promise<T> {
  for (let i = 0; ; i++) {
    try {
      return await fn();
    } catch (e) {
      if (!(e instanceof AiError) || e.status !== 429 || i >= 2) throw e;
      process.stdout.write("(límite por minuto, espero 65 s) ");
      await new Promise((r) => setTimeout(r, 65_000));
    }
  }
}

function addWeeks(iso: string, w: number) {
  const d = new Date(`${iso}T00:00:00`);
  d.setDate(d.getDate() + w * 7);
  return d.toISOString().slice(0, 10);
}

async function main() {
  const info = providerInfo();
  if (!info.available) throw new Error("Define GEMINI_API_KEY o ANTHROPIC_API_KEY");
  const only = process.argv.slice(2).map(Number).filter(Boolean);
  const today = new Date().toISOString().slice(0, 10);
  const out: string[] = [`# Evaluación de la IA del planificador`, ``, `Fecha: ${today} · Proveedor: ${info.provider} · Modelo pedido: ${info.model}`, ``];
  const summary: string[] = [];
  // Guarda el informe tras cada objetivo para no perder nada si algo falla.
  const write = () =>
    writeFileSync(
      "docs/evaluacion-ia.md",
      [...out.slice(0, 4), `| # | Objetivo | Preguntas | Fases | Hábitos sin duración | Tiempo | Avisos |`, `|---|---|---|---|---|---|---|`, ...summary, ``, ...out.slice(4)].join("\n"),
    );

  for (const [i, c] of CASES.entries()) {
    if (only.length && !only.includes(i + 1)) continue;
    const input: QuestionsInput = {
      title: c.title, description: "", category: c.category, motivation: c.motivation, outcome: c.outcome,
      startDate: today, deadline: addWeeks(today, c.weeks), totalWeeks: c.weeks,
    };
    process.stdout.write(`${i + 1}. ${c.title} … `);
    const t0 = Date.now();
    let q, p;
    try {
      q = await withRetry(() => generateJson({ system: QUESTIONS_SYSTEM, prompt: questionsPrompt(input), schema: AiQuestionsSchema, maxOutputTokens: 4000, thinking: "low" }));
    } catch (e) {
      console.log("ERROR:", e instanceof Error ? e.message : e);
      summary.push(`| ${i + 1} | ${c.title} | — | — | — | — | error: ${e instanceof Error ? e.message : e} |`);
      write();
      continue;
    }
    const t1 = Date.now();
    // Respuestas: primera opción de cada pregunta + contexto de la persona
    const answers = [
      ...q.data.questions.map((x) => ({ question: x.question, answer: x.options[0] ?? "" })),
      { question: "Algo más que debamos saber", answer: c.persona },
    ];
    try {
      p = await withRetry(() => generateJson({ system: PLAN_SYSTEM, prompt: planPrompt({ ...input, answers }), schema: AiPlanSchema, maxOutputTokens: 16000 }));
    } catch (e) {
      console.log("ERROR:", e instanceof Error ? e.message : e);
      summary.push(`| ${i + 1} | ${c.title} | ${q.data.questions.length} | — | — | — | error: ${e instanceof Error ? e.message : e} |`);
      write();
      continue;
    }
    const t2 = Date.now();
    const plan = p.data;

    // Comprobaciones automáticas
    const issues: string[] = [];
    const sumWeeks = plan.phases.reduce((a, ph) => a + ph.durationWeeks, 0);
    if (sumWeeks !== c.weeks) issues.push(`semanas suman ${sumWeeks} (pedidas ${c.weeks})`);
    if (plan.phases.length < 2 || plan.phases.length > 5) issues.push(`${plan.phases.length} fases`);
    const all = JSON.stringify(plan);
    if (GENERIC.test(all)) issues.push(`frase genérica: «${all.match(GENERIC)![0]}»`);
    for (const [pi, ph] of plan.phases.entries()) {
      if (ph.habits.length < 1 || ph.habits.length > 5) issues.push(`fase ${pi + 1}: ${ph.habits.length} hábitos`);
      if (ph.milestones.length < 1) issues.push(`fase ${pi + 1}: sin hitos`);
      for (const h of ph.habits) {
        const m = h.title.match(/(\d+)\s*min/);
        if (m && Number(m[1]) !== h.minutes) issues.push(`«${h.title}» dice ${m[1]} min pero minutes=${h.minutes}`);
        if (h.frequency === "custom" && h.days.length === 0) issues.push(`«${h.title}» custom sin días`);
      }
    }
    const hard1 = plan.phases[0]?.habits.filter((h) => h.difficulty === 3).length ?? 0;
    if (hard1) issues.push(`fase 1 con ${hard1} hábitos exigentes`);
    const noTime = plan.phases.flatMap((ph) => ph.habits).filter((h) => h.minutes === 0).length;

    summary.push(`| ${i + 1} | ${c.title} | ${q.data.questions.length} | ${plan.phases.length} | ${noTime} | ${((t2 - t0) / 1000).toFixed(1)} s | ${issues.length ? issues.join("; ") : "ok"} |`);
    console.log(issues.length ? `${issues.length} avisos` : "ok", `(${((t1 - t0) / 1000).toFixed(1)} + ${((t2 - t1) / 1000).toFixed(1)} s, ${p.model})`);

    out.push(`## ${i + 1}. ${c.title}`, ``, `**Resultado buscado:** ${c.outcome} · **Plazo:** ${c.weeks} semanas · **Persona:** ${c.persona}`, ``);
    out.push(`### Preguntas (categoría sugerida: ${q.data.category})`, ``);
    for (const x of q.data.questions) out.push(`- **${x.question}** _(${x.hint})_ — ${x.options.join(" / ")}${x.multiple ? " · varias" : ""}`);
    out.push(``, `### Plan`, ``, `> ${plan.summary}`, ``);
    for (const [pi, ph] of plan.phases.entries()) {
      out.push(`**Fase ${pi + 1} · ${ph.title}** (${ph.durationWeeks} sem.) — ${ph.description}`, ``);
      for (const m of ph.milestones) out.push(`- 🏁 ${m.title}${m.description ? ` — ${m.description}` : ""}`);
      for (const h of ph.habits) {
        const freq = h.frequency === "custom" ? `días ${h.days.join(",")}` : h.frequency === "daily" ? "cada día" : "L-V";
        out.push(`- 🔁 ${h.title} · ${h.minutes ? `${h.minutes} min` : "sin duración"} · ${freq} · dif. ${h.difficulty} — ${h.description}`);
      }
      for (const a of ph.actions) out.push(`- ☑️ ${a.title}`);
      out.push(``);
    }
    out.push(`**Comprobaciones automáticas:** ${issues.length ? issues.join("; ") : "sin avisos"}`, ``, `---`, ``);
    write();
  }
  write();
  console.log("\nInforme: docs/evaluacion-ia.md");
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
