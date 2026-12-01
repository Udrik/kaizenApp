import { z } from "zod";
import type { Category, ClarifyingQuestion, Difficulty, PlanDraft, PlanInput } from "../types";
import { uid } from "../utils";

const CATEGORY_VALUES = ["health", "learning", "finance", "career", "personal", "relationships", "projects", "other"] as const;
const ISO = /^\d{4}-\d{2}-\d{2}$/;

/* ------------------------------------------------------------------
   Preguntas adaptadas al objetivo
------------------------------------------------------------------- */

export const AiQuestionsSchema = z.object({
  category: z.enum(CATEGORY_VALUES).describe("Categoría que mejor encaja con el objetivo"),
  questions: z
    .array(
      z.object({
        question: z.string().describe("Pregunta breve, en segunda persona"),
        hint: z.string().describe("Una frase: por qué se pregunta"),
        options: z.array(z.string()).describe("Entre 2 y 5 respuestas cortas"),
        multiple: z.boolean().describe("true sólo si tiene sentido elegir varias opciones"),
      }),
    )
    .describe("Entre 2 y 4 preguntas"),
});
export type AiQuestions = z.infer<typeof AiQuestionsSchema>;

export const QuestionsInputSchema = z.object({
  title: z.string().trim().min(3).max(200),
  description: z.string().max(2000),
  category: z.enum(CATEGORY_VALUES),
  motivation: z.string().max(2000),
  outcome: z.string().max(1000),
  startDate: z.string().regex(ISO),
  deadline: z.string().regex(ISO).nullable(),
  totalWeeks: z.number().int().min(1).max(260),
});
export type QuestionsInput = z.infer<typeof QuestionsInputSchema>;

export function normalizeQuestions(q: AiQuestions): { category: Category; questions: ClarifyingQuestion[] } {
  return {
    category: q.category,
    questions: q.questions
      .filter((x) => x.question.trim())
      .slice(0, 4)
      .map((x) => ({
        id: uid(),
        question: x.question.trim(),
        hint: x.hint.trim(),
        options: [...new Set(x.options.map((o) => o.trim()).filter(Boolean))].slice(0, 5),
        multiple: x.multiple,
      })),
  };
}

/* ------------------------------------------------------------------
   Plan
------------------------------------------------------------------- */

export const AiPlanSchema = z.object({
  summary: z.string().describe("Resumen del plan en 1-2 frases, en español de España"),
  phases: z.array(
    z.object({
      title: z.string(),
      description: z.string(),
      durationWeeks: z.number().int().min(1).max(260),
      milestones: z.array(z.object({ title: z.string(), description: z.string() })),
      habits: z.array(
        z.object({
          title: z.string(),
          description: z.string(),
          minutes: z
            .number()
            .int()
            .min(0)
            .max(240)
            .describe("Duración en minutos; 0 si la acción no se mide en tiempo"),
          frequency: z.enum(["daily", "weekdays", "custom"]),
          days: z.array(z.number().int().min(0).max(6)).describe("Días 0=domingo..6=sábado, sólo si frequency=custom"),
          difficulty: z.number().int().min(1).max(3).describe("1 fácil, 2 media, 3 exigente"),
        }),
      ),
      actions: z.array(z.object({ title: z.string() })),
    }),
  ),
});
export type AiPlan = z.infer<typeof AiPlanSchema>;

export const PlanInputSchema = QuestionsInputSchema.extend({
  answers: z
    .array(z.object({ question: z.string().max(300), answer: z.string().max(1000) }))
    .max(10),
}) satisfies z.ZodType<PlanInput>;

/** Normaliza la salida del modelo a un borrador editable, acotando valores. */
export function aiPlanToDraft(plan: AiPlan, totalWeeks: number): PlanDraft {
  const phases = plan.phases.slice(0, 6);
  // Ajusta las semanas para que sumen la duración pedida.
  const sum = phases.reduce((a, p) => a + Math.max(1, p.durationWeeks), 0);
  const weeks = phases.map((p) => Math.max(1, Math.round((Math.max(1, p.durationWeeks) * totalWeeks) / (sum || 1))));
  if (weeks.length) {
    const diff = totalWeeks - weeks.reduce((a, w) => a + w, 0);
    weeks[weeks.length - 1] = Math.max(1, weeks[weeks.length - 1] + diff);
  }
  return {
    summary: plan.summary.trim(),
    source: "ai",
    phases: phases.map((p, i) => ({
      key: uid(),
      // El modelo a veces repite «Fase 1:» dentro del título; la app ya numera.
      title: p.title.replace(/^\s*fase\s*\d+\s*[:.\-–—]\s*/i, "").trim() || p.title.trim(),
      description: p.description.trim(),
      durationWeeks: weeks[i],
      milestones: p.milestones.slice(0, 8).map((m) => ({ key: uid(), title: m.title.trim(), description: m.description.trim() })),
      actions: p.actions.slice(0, 8).map((a) => ({ key: uid(), title: a.title.trim() })),
      habits: p.habits.slice(0, 8).map((h) => {
        const days = [...new Set(h.days.filter((d) => d >= 0 && d <= 6))].sort();
        const custom = h.frequency === "custom" && days.length > 0;
        return {
          key: uid(),
          title: h.title.trim(),
          description: h.description.trim(),
          minutes: Math.min(240, Math.max(0, Math.round(h.minutes))),
          frequency: custom ? { type: "custom" as const, days } : { type: h.frequency === "custom" ? ("daily" as const) : h.frequency, days: [] },
          difficulty: Math.min(3, Math.max(1, Math.round(h.difficulty))) as Difficulty,
        };
      }),
    })),
  };
}
