"use client";

import {
  ArrowLeft,
  ArrowRight,
  CalendarRange,
  Check,
  Infinity as InfinityIcon,
  Loader2,
  PenLine,
  RefreshCw,
  Sparkles,
  TrendingUp,
  X,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { cleanPlan, PlanEditor, planIsValid } from "@/components/goals/plan-editor";
import { AiUnavailable, GeneratingState, SourceNote, useAiStatus } from "@/components/goals/plan-generation";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ConfirmDialog } from "@/components/ui/dialog";
import { Field, Input, Textarea } from "@/components/ui/input";
import { ChoiceCards, Segmented } from "@/components/ui/segmented";
import { CATEGORIES, CATEGORY_ORDER, PRIORITIES, TIMEFRAME_OPTIONS } from "@/lib/constants";
import { addDaysISO, diffDays, longDate, todayISO } from "@/lib/dates";
import { fetchQuestions, generatePlan } from "@/lib/planner";
import { useStore, type GoalFormValues } from "@/lib/store";
import type { Category, ClarifyingQuestion, ContextAnswer, PlanDraft, Priority } from "@/lib/types";
import { cn, uid } from "@/lib/utils";

type Timeframe = number | "date" | "none";

interface AnswerState {
  selected: string[];
  other: string;
}

interface WizardState {
  title: string;
  description: string;
  category: Category;
  categoryTouched: boolean;
  motivation: string;
  outcome: string;
  priority: Priority;
  timeframe: Timeframe;
  startDate: string;
  deadline: string;
  /** Firma del objetivo con la que se generaron las preguntas */
  questionsKey: string | null;
  questions: ClarifyingQuestion[];
  answers: Record<string, AnswerState>;
  extra: string;
}

const DRAFT_KEY = "kaizen:wizard:v2";
const NO_DEADLINE_WEEKS = 12;

const EXAMPLES: { title: string; category: Category }[] = [
  { title: "Estudiar la Biblia en un año", category: "personal" },
  { title: "Estar más sano", category: "health" },
  { title: "Aprender inglés en 12 meses", category: "learning" },
  { title: "Ahorrar 10.000 €", category: "finance" },
  { title: "Dejar de fumar", category: "health" },
  { title: "Crear un negocio rentable", category: "projects" },
];

const STEPS = [
  { title: "¿Qué quieres conseguir?", short: "Objetivo" },
  { title: "¿Por qué quieres conseguirlo?", short: "Motivo" },
  { title: "¿En cuánto tiempo?", short: "Plazo" },
  { title: "Unas preguntas para ajustar tu plan", short: "Contexto" },
  { title: "Tu plan", short: "Plan" },
];
const QUESTIONS_STEP = 3;
const PLAN_STEP = 4;

function initial(): WizardState {
  const today = todayISO();
  return {
    title: "",
    description: "",
    category: "personal",
    categoryTouched: false,
    motivation: "",
    outcome: "",
    priority: "medium",
    timeframe: 13,
    startDate: today,
    deadline: addDaysISO(today, 91),
    questionsKey: null,
    questions: [],
    answers: {},
    extra: "",
  };
}

function computeSchedule(s: WizardState): { totalWeeks: number; deadline: string | null } {
  if (s.timeframe === "none") return { totalWeeks: NO_DEADLINE_WEEKS, deadline: null };
  if (s.timeframe === "date") {
    const days = Math.max(7, diffDays(s.deadline, s.startDate));
    return { totalWeeks: Math.max(1, Math.round(days / 7)), deadline: s.deadline };
  }
  return { totalWeeks: s.timeframe, deadline: addDaysISO(s.startDate, s.timeframe * 7) };
}

/** Respuestas en formato pregunta → respuesta para la IA y para guardar en el objetivo. */
function collectAnswers(s: WizardState): ContextAnswer[] {
  const out: ContextAnswer[] = [];
  for (const q of s.questions) {
    const a = s.answers[q.id];
    if (!a) continue;
    const parts = [...a.selected, a.other.trim()].filter(Boolean);
    if (parts.length) out.push({ question: q.question, answer: parts.join("; ") });
  }
  if (s.extra.trim()) out.push({ question: "Algo más que debamos saber", answer: s.extra.trim() });
  return out;
}

function QuestionCard({
  q,
  index,
  value,
  onChange,
}: {
  q: ClarifyingQuestion;
  index: number;
  value: AnswerState;
  onChange: (v: AnswerState) => void;
}) {
  const toggle = (opt: string) => {
    const on = value.selected.includes(opt);
    const selected = q.multiple ? (on ? value.selected.filter((x) => x !== opt) : [...value.selected, opt]) : on ? [] : [opt];
    onChange({ ...value, selected });
  };
  return (
    <fieldset className="rounded-xl border border-border bg-surface p-4 sm:p-5">
      <legend className="sr-only">{q.question}</legend>
      <p className="text-[15px] font-medium leading-snug">
        <span className="mr-1.5 text-fg-subtle tabular">{index + 1}.</span>
        {q.question}
      </p>
      {q.hint && <p className="mt-1 text-xs text-fg-muted">{q.hint}</p>}
      <div className="mt-3 flex flex-wrap gap-2" role={q.multiple ? "group" : "radiogroup"} aria-label={q.question}>
        {q.options.map((opt) => {
          const on = value.selected.includes(opt);
          return (
            <button
              key={opt}
              type="button"
              role={q.multiple ? "checkbox" : "radio"}
              aria-checked={on}
              onClick={() => toggle(opt)}
              className={cn(
                "inline-flex min-h-10 items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-[13px] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                on ? "border-accent bg-accent text-accent-fg" : "border-border bg-surface text-fg hover:border-border-strong",
              )}
            >
              {on && <Check className="size-3.5" strokeWidth={3} />}
              {opt}
            </button>
          );
        })}
      </div>
      {q.multiple && <p className="mt-2 text-[11px] text-fg-subtle">Puedes elegir varias.</p>}
      <Input
        className="mt-3"
        placeholder="Otra respuesta o un matiz (opcional)"
        aria-label={`Otra respuesta: ${q.question}`}
        value={value.other}
        maxLength={300}
        onChange={(e) => onChange({ ...value, other: e.target.value })}
      />
    </fieldset>
  );
}

export default function NewGoalPage() {
  const router = useRouter();
  const createGoal = useStore((s) => s.createGoal);
  const ai = useAiStatus();

  const [step, setStep] = useState(0);
  const [s, setS] = useState<WizardState>(() => {
    try {
      const raw = sessionStorage.getItem(DRAFT_KEY);
      if (raw) return { ...initial(), ...JSON.parse(raw) };
    } catch {
      /* borrador no válido: se ignora */
    }
    return initial();
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [loadingQuestions, setLoadingQuestions] = useState(false);
  const [questionsError, setQuestionsError] = useState<string | null>(null);
  const [plan, setPlan] = useState<PlanDraft | null>(null);
  const [generating, setGenerating] = useState(false);
  const [genError, setGenError] = useState<string | null>(null);
  const [confirmLeave, setConfirmLeave] = useState(false);
  const [confirmRegen, setConfirmRegen] = useState(false);
  const headingRef = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    sessionStorage.setItem(DRAFT_KEY, JSON.stringify(s));
  }, [s]);

  useEffect(() => {
    headingRef.current?.focus({ preventScroll: true });
    window.scrollTo({ top: 0, behavior: "smooth" });
  }, [step]);

  const set = <K extends keyof WizardState>(k: K, v: WizardState[K]) => {
    setS((prev) => ({ ...prev, [k]: v }));
    setErrors((e) => ({ ...e, [k]: "" }));
  };

  const schedule = useMemo(() => computeSchedule(s), [s]);
  const goalKey = JSON.stringify([s.title.trim(), s.description.trim(), s.motivation.trim(), s.outcome.trim(), schedule.totalWeeks]);

  const goalInput = useCallback(
    () => ({
      title: s.title.trim(),
      description: s.description.trim(),
      category: s.category,
      motivation: s.motivation.trim(),
      outcome: s.outcome.trim(),
      startDate: s.startDate,
      deadline: schedule.deadline,
      totalWeeks: schedule.totalWeeks,
    }),
    [s, schedule],
  );

  const loadQuestions = useCallback(async () => {
    setLoadingQuestions(true);
    setQuestionsError(null);
    try {
      const res = await fetchQuestions(goalInput());
      setS((prev) => ({
        ...prev,
        questionsKey: goalKey,
        questions: res.questions,
        answers: {},
        category: prev.categoryTouched ? prev.category : res.category,
      }));
    } catch (e) {
      setQuestionsError(e instanceof Error ? e.message : "No se pudieron generar las preguntas.");
    } finally {
      setLoadingQuestions(false);
    }
  }, [goalInput, goalKey]);

  const generate = useCallback(async () => {
    setGenerating(true);
    setGenError(null);
    try {
      setPlan(await generatePlan({ ...goalInput(), answers: collectAnswers(s) }));
    } catch (err) {
      setGenError(err instanceof Error ? err.message : "No se pudo generar el plan.");
    } finally {
      setGenerating(false);
    }
  }, [goalInput, s]);

  const validate = (i: number) => {
    const e: Record<string, string> = {};
    if (i === 0 && s.title.trim().length < 3) e.title = "Describe tu objetivo con al menos 3 caracteres.";
    if (i === 2 && s.timeframe === "date") {
      if (!s.deadline) e.deadline = "Elige una fecha límite.";
      else if (diffDays(s.deadline, s.startDate) < 7) e.deadline = "Deja al menos una semana entre el inicio y la fecha límite.";
    }
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const goTo = (target: number) => {
    setStep(target);
    if (!ai?.available) return;
    // Al llegar a las preguntas, se piden si el objetivo ha cambiado.
    if (target === QUESTIONS_STEP && s.questionsKey !== goalKey && !loadingQuestions) void loadQuestions();
    // Al llegar al plan, se genera la primera vez.
    if (target === PLAN_STEP && !plan && !generating) void generate();
  };

  const next = () => {
    if (!validate(step)) return;
    goTo(Math.min(STEPS.length - 1, step + 1));
  };
  const back = () => setStep((x) => Math.max(0, x - 1));

  const goalValues = (): GoalFormValues => ({
    title: s.title,
    description: s.description,
    category: s.category,
    startDate: s.startDate,
    deadline: schedule.deadline,
    priority: s.priority,
    motivation: s.motivation,
    outcome: s.outcome,
    context: collectAnswers(s),
  });

  const finish = (withPlan: boolean) => {
    if (withPlan && plan) {
      const err = planIsValid(cleanPlan(plan));
      if (err) {
        toast.error(err);
        return;
      }
    }
    const id = createGoal(goalValues(), withPlan && plan ? cleanPlan(plan) : null);
    sessionStorage.removeItem(DRAFT_KEY);
    toast.success(withPlan ? "Plan activado" : "Objetivo creado", {
      description: withPlan ? "Tus primeros hábitos ya están en la lista de hoy." : "Puedes crear su plan cuando quieras.",
    });
    router.push(`/goals/${id}`);
  };

  const startManual = () =>
    setPlan({
      summary: "",
      source: "manual",
      phases: [{ key: uid(), title: "Fase 1", description: "", durationWeeks: schedule.totalWeeks, milestones: [], habits: [], actions: [] }],
    });

  const dirty = s.title.trim().length > 0;
  const progressPct = ((step + (plan ? 1 : 0)) / STEPS.length) * 100;
  const answeredCount = collectAnswers(s).length;

  return (
    <div className="mx-auto max-w-3xl">
      <div className="mb-6 flex items-center justify-between gap-3">
        <div>
          <p className="text-[13px] font-medium text-fg-muted">Nuevo objetivo</p>
          <p className="text-xs text-fg-subtle tabular">
            Paso {step + 1} de {STEPS.length} · {STEPS[step].short}
          </p>
        </div>
        <Button variant="ghost" size="sm" onClick={() => (dirty ? setConfirmLeave(true) : router.push("/goals"))}>
          <X /> Salir
        </Button>
      </div>
      <div
        className="mb-8 h-1 overflow-hidden rounded-full bg-surface-3"
        role="progressbar"
        aria-label="Progreso del asistente"
        aria-valuenow={Math.round(progressPct)}
        aria-valuemin={0}
        aria-valuemax={100}
      >
        <div className="h-full rounded-full bg-accent transition-[width] duration-500" style={{ width: `${Math.max(4, progressPct)}%` }} />
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (step < STEPS.length - 1) next();
        }}
      >
        <div key={step} className="animate-fade-up">
          <h1 ref={headingRef} tabIndex={-1} className="text-2xl font-semibold tracking-tight outline-none sm:text-[28px]">
            {STEPS[step].title}
          </h1>

          {step === 0 && (
            <div className="mt-6 space-y-6">
              <Field label="Tu objetivo" htmlFor="g-title" error={errors.title} hint="Puede ser cualquier cosa. Lo convertiremos en pasos pequeños.">
                <Input
                  id="g-title"
                  autoFocus
                  className="h-12 text-base"
                  placeholder="p. ej. Estudiar la Biblia en un año"
                  value={s.title}
                  maxLength={120}
                  aria-invalid={!!errors.title}
                  onChange={(e) => set("title", e.target.value)}
                />
              </Field>
              {!s.title && (
                <div>
                  <p className="mb-2 text-xs font-medium text-fg-muted">Ideas para empezar</p>
                  <div className="flex flex-wrap gap-2">
                    {EXAMPLES.map((ex) => (
                      <button
                        key={ex.title}
                        type="button"
                        onClick={() => setS((p) => ({ ...p, title: ex.title, category: ex.category, categoryTouched: false }))}
                        className="rounded-full border border-border bg-surface px-3 py-1.5 text-[13px] text-fg-muted transition-colors hover:border-accent hover:text-fg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                      >
                        {ex.title}
                      </button>
                    ))}
                  </div>
                </div>
              )}
              <Field label="Descripción" htmlFor="g-desc" optional hint="Cualquier contexto ayuda a que el plan sea más tuyo.">
                <Textarea
                  id="g-desc"
                  rows={2}
                  maxLength={600}
                  placeholder="p. ej. Quiero leerla entera, no solo fragmentos sueltos"
                  value={s.description}
                  onChange={(e) => set("description", e.target.value)}
                />
              </Field>
              <Field label="Categoría" hint={ai?.available ? "Si no eliges, la IA propondrá una." : undefined}>
                <ChoiceCards<Category>
                  ariaLabel="Categoría"
                  columns={4}
                  value={s.categoryTouched ? s.category : null}
                  onChange={(c) => setS((p) => ({ ...p, category: c, categoryTouched: true }))}
                  options={CATEGORY_ORDER.map((c) => {
                    const Icon = CATEGORIES[c].icon;
                    return { value: c, label: CATEGORIES[c].label, icon: <Icon /> };
                  })}
                />
              </Field>
            </div>
          )}

          {step === 1 && (
            <div className="mt-6 space-y-6">
              <p className="text-sm text-fg-muted">
                Tener claro el porqué te sostiene los días en que no apetece. Y un resultado concreto te dice cuándo has llegado.
              </p>
              <Field label="Tu motivación personal" htmlFor="g-mot" optional hint="La verás en la página del objetivo cuando necesites recordarla.">
                <Textarea
                  id="g-mot"
                  autoFocus
                  rows={3}
                  maxLength={600}
                  placeholder="p. ej. Quiero conocer a fondo mi fe."
                  value={s.motivation}
                  onChange={(e) => set("motivation", e.target.value)}
                />
              </Field>
              <Field label="Resultado concreto que quieres conseguir" htmlFor="g-out" optional hint="Medible y verificable: un número, una prueba, un entregable.">
                <Input
                  id="g-out"
                  maxLength={200}
                  placeholder="p. ej. Haber leído la Biblia completa"
                  value={s.outcome}
                  onChange={(e) => set("outcome", e.target.value)}
                />
              </Field>
              <Field label="Prioridad">
                <Segmented<Priority>
                  ariaLabel="Prioridad"
                  value={s.priority}
                  onChange={(p) => set("priority", p)}
                  options={(["low", "medium", "high"] as Priority[]).map((p) => ({ value: p, label: PRIORITIES[p].label }))}
                  className="w-full sm:w-80"
                />
              </Field>
            </div>
          )}

          {step === 2 && (
            <div className="mt-6 space-y-6">
              <ChoiceCards<Timeframe>
                ariaLabel="Plazo"
                columns={3}
                value={s.timeframe}
                onChange={(t) => set("timeframe", t)}
                options={[
                  ...TIMEFRAME_OPTIONS.map((o) => ({
                    value: o.weeks as Timeframe,
                    label: o.label,
                    hint: `Hasta el ${longDate(addDaysISO(s.startDate, o.weeks * 7)).replace(/^\S+, /, "")}`,
                    icon: <CalendarRange />,
                  })),
                  { value: "date", label: "Fecha concreta", hint: "Elige tú la fecha límite", icon: <CalendarRange /> },
                  { value: "none", label: "Sin fecha límite", hint: `Plan inicial de ${NO_DEADLINE_WEEKS} semanas`, icon: <InfinityIcon /> },
                ]}
              />
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Fecha de inicio" htmlFor="g-start">
                  <Input id="g-start" type="date" value={s.startDate} onChange={(e) => e.target.value && set("startDate", e.target.value)} />
                </Field>
                {s.timeframe === "date" && (
                  <Field label="Fecha límite" htmlFor="g-deadline" error={errors.deadline}>
                    <Input
                      id="g-deadline"
                      type="date"
                      min={addDaysISO(s.startDate, 7)}
                      value={s.deadline}
                      aria-invalid={!!errors.deadline}
                      onChange={(e) => set("deadline", e.target.value)}
                    />
                  </Field>
                )}
              </div>
              <p className="flex items-center gap-2 text-sm text-fg-muted">
                <TrendingUp className="size-4 text-accent" />
                Duración del plan: <strong className="font-semibold text-fg tabular">{schedule.totalWeeks} semanas</strong>
              </p>
            </div>
          )}

          {step === QUESTIONS_STEP && (
            <div className="mt-6 space-y-4">
              {ai === null ? (
                <Card className="flex items-center gap-3 p-5 text-sm text-fg-muted">
                  <Loader2 className="size-4 animate-spin" /> Comprobando la IA…
                </Card>
              ) : !ai.available ? (
                <AiUnavailable />
              ) : loadingQuestions ? (
                <Card className="flex flex-col items-center gap-3 py-12 text-center" role="status" aria-live="polite">
                  <span className="flex size-12 items-center justify-center rounded-2xl bg-accent-soft text-accent-soft-fg">
                    <Loader2 className="size-5 animate-spin" />
                  </span>
                  <p className="text-sm font-medium">Pensando qué necesitamos saber de tu objetivo…</p>
                  <p className="text-xs text-fg-muted">Unos segundos.</p>
                </Card>
              ) : questionsError ? (
                <div role="alert" className="rounded-xl border border-danger/30 bg-danger-soft p-4 text-sm text-danger">
                  <p>{questionsError}</p>
                  <div className="mt-3 flex gap-2">
                    <Button size="sm" variant="outline" onClick={() => void loadQuestions()}>
                      <RefreshCw /> Reintentar
                    </Button>
                    <Button size="sm" variant="ghost" onClick={() => goTo(PLAN_STEP)}>
                      Continuar sin preguntas
                    </Button>
                  </div>
                </div>
              ) : (
                <>
                  <p className="text-sm text-fg-muted">
                    Son preguntas pensadas para «{s.title.trim()}». Responde lo que quieras; todo es opcional.
                  </p>
                  {s.questions.map((q, i) => (
                    <QuestionCard
                      key={q.id}
                      q={q}
                      index={i}
                      value={s.answers[q.id] ?? { selected: [], other: "" }}
                      onChange={(v) => setS((prev) => ({ ...prev, answers: { ...prev.answers, [q.id]: v } }))}
                    />
                  ))}
                  <Field label="¿Algo más que debamos saber?" htmlFor="g-extra" optional>
                    <Textarea
                      id="g-extra"
                      rows={2}
                      maxLength={600}
                      placeholder="Horarios, limitaciones, cosas que ya has probado…"
                      value={s.extra}
                      onChange={(e) => set("extra", e.target.value)}
                    />
                  </Field>
                </>
              )}
            </div>
          )}

          {step === PLAN_STEP && (
            <div className="mt-6">
              {generating ? (
                <Card>
                  <GeneratingState />
                </Card>
              ) : plan ? (
                <div className="space-y-5">
                  {plan.summary && (
                    <div className="rounded-xl border border-accent/25 bg-accent-soft/40 p-4">
                      <p className="text-sm leading-relaxed text-fg">{plan.summary}</p>
                      <div className="mt-2">
                        <SourceNote source={plan.source} />
                      </div>
                    </div>
                  )}
                  <PlanEditor plan={plan} onChange={setPlan} />
                </div>
              ) : (
                <div className="space-y-5">
                  {ai && !ai.available && <AiUnavailable />}
                  {genError && (
                    <div role="alert" className="rounded-xl border border-danger/30 bg-danger-soft p-4 text-sm text-danger">
                      {genError}
                    </div>
                  )}
                  <Card className="p-5">
                    <p className="text-xs font-medium uppercase tracking-wider text-fg-subtle">Resumen</p>
                    <p className="mt-2 text-lg font-semibold tracking-tight">{s.title}</p>
                    <p className="mt-1 text-sm text-fg-muted">
                      {CATEGORIES[s.category].label} · {schedule.totalWeeks} semanas
                      {answeredCount ? ` · ${answeredCount} ${answeredCount === 1 ? "respuesta" : "respuestas"} de contexto` : ""}
                    </p>
                  </Card>
                  <div className="flex flex-col gap-2 sm:flex-row">
                    {ai?.available && (
                      <Button size="lg" onClick={() => void generate()} className="sm:flex-1">
                        <Sparkles /> {genError ? "Reintentar" : "Desglosar objetivo"}
                      </Button>
                    )}
                    <Button size="lg" variant={ai?.available ? "outline" : "primary"} onClick={startManual} className={cn(!ai?.available && "sm:flex-1")}>
                      <PenLine /> Crear el plan a mano
                    </Button>
                    <Button size="lg" variant="ghost" onClick={() => finish(false)}>
                      Crear sin plan
                    </Button>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {!generating && (
          <div className="sticky bottom-[72px] z-10 -mx-4 mt-10 border-t border-border bg-bg/90 px-4 py-3 backdrop-blur-md sm:static sm:mx-0 sm:border-0 sm:bg-transparent sm:px-0 sm:py-0 sm:backdrop-blur-none lg:bottom-0">
            <div className="flex items-center justify-between gap-2">
              <Button variant="ghost" onClick={back} disabled={step === 0}>
                <ArrowLeft /> Atrás
              </Button>
              {step < STEPS.length - 1 ? (
                <Button type="submit" size="lg" disabled={step === QUESTIONS_STEP && loadingQuestions}>
                  {step === QUESTIONS_STEP && ai?.available && !questionsError ? (
                    <>
                      <Sparkles /> Crear mi plan
                    </>
                  ) : (
                    <>
                      Continuar <ArrowRight />
                    </>
                  )}
                </Button>
              ) : plan ? (
                <div className="flex gap-2">
                  {ai?.available && (
                    <Button variant="outline" size="lg" onClick={() => setConfirmRegen(true)}>
                      <RefreshCw /> <span className="hidden sm:inline">Regenerar</span>
                    </Button>
                  )}
                  <Button size="lg" onClick={() => finish(true)}>
                    <Check /> Activar plan
                  </Button>
                </div>
              ) : null}
            </div>
          </div>
        )}
      </form>

      <ConfirmDialog
        open={confirmLeave}
        onOpenChange={setConfirmLeave}
        title="¿Salir del asistente?"
        description="Guardamos tu borrador en esta pestaña por si quieres volver luego."
        confirmLabel="Salir"
        onConfirm={() => router.push("/goals")}
      />
      <ConfirmDialog
        open={confirmRegen}
        onOpenChange={setConfirmRegen}
        title="¿Regenerar el plan?"
        description="Se descartarán los cambios que hayas hecho en este plan. Si quieres otro enfoque, vuelve atrás y ajusta tus respuestas antes de regenerar."
        confirmLabel="Regenerar"
        onConfirm={() => {
          setPlan(null);
          void generate();
        }}
      />
      <p className="mt-6 text-center text-xs text-fg-subtle">
        <Link href="/goals" className="hover:text-fg-muted">
          Ver mis objetivos
        </Link>
      </p>
      <span className="sr-only" aria-live="polite">
        {step === QUESTIONS_STEP && !loadingQuestions && s.questions.length ? `${s.questions.length} preguntas` : ""}
      </span>
    </div>
  );
}

