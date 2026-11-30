"use client";

import {
  ArrowLeft,
  ArrowRight,
  CalendarRange,
  Check,
  Infinity as InfinityIcon,
  RefreshCw,
  Rocket,
  Sparkles,
  Sprout,
  TrendingUp,
  X,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { cleanPlan, PlanEditor, planIsValid } from "@/components/goals/plan-editor";
import { GeneratingState, PlannerChoice, SourceNote, useAiStatus } from "@/components/goals/plan-generation";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ConfirmDialog } from "@/components/ui/dialog";
import { Field, Input, Textarea } from "@/components/ui/input";
import { ChoiceCards, Segmented } from "@/components/ui/segmented";
import {
  CATEGORIES,
  CATEGORY_ORDER,
  DAILY_MINUTE_OPTIONS,
  LEVELS,
  PRIORITIES,
  TIMEFRAME_OPTIONS,
} from "@/lib/constants";
import { addDaysISO, diffDays, longDate, todayISO } from "@/lib/dates";
import { generatePlan, suggestCategory, type PlannerMode } from "@/lib/planner";
import { useStore, type GoalFormValues } from "@/lib/store";
import type { Category, Level, PlanDraft, PlanInput, Priority } from "@/lib/types";
import { cn } from "@/lib/utils";

type Timeframe = number | "date" | "none";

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
  dailyMinutes: number;
  level: Level | null;
}

const DRAFT_KEY = "kaizen:wizard";
const NO_DEADLINE_WEEKS = 12;

const EXAMPLES: { title: string; category: Category }[] = [
  { title: "Aprender inglés en 12 meses", category: "learning" },
  { title: "Ahorrar 10.000 €", category: "finance" },
  { title: "Leer 24 libros en un año", category: "personal" },
  { title: "Aprender a programar en Python", category: "learning" },
  { title: "Correr 10 km", category: "health" },
  { title: "Crear un negocio rentable", category: "projects" },
];

const STEPS = [
  { title: "¿Qué quieres conseguir?", short: "Objetivo" },
  { title: "¿Por qué quieres conseguirlo?", short: "Motivo" },
  { title: "¿En cuánto tiempo?", short: "Plazo" },
  { title: "¿Cuánto tiempo puedes dedicar al día?", short: "Tiempo" },
  { title: "¿Cuál es tu nivel actual?", short: "Nivel" },
  { title: "Tu plan", short: "Plan" },
];

function initial(defaultMinutes: number): WizardState {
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
    dailyMinutes: defaultMinutes,
    level: null,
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

export default function NewGoalPage() {
  const router = useRouter();
  const createGoal = useStore((s) => s.createGoal);
  const defaultMinutes = useStore((s) => s.prefs.defaultDailyMinutes);
  const ai = useAiStatus();

  const [step, setStep] = useState(0);
  const [s, setS] = useState<WizardState>(() => {
    if (typeof window !== "undefined") {
      try {
        const raw = sessionStorage.getItem(DRAFT_KEY);
        if (raw) return { ...initial(defaultMinutes), ...JSON.parse(raw) };
      } catch {
        /* borrador corrupto: se ignora */
      }
    }
    return initial(defaultMinutes);
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [modeChoice, setMode] = useState<PlannerMode | null>(null);
  const mode: PlannerMode = modeChoice ?? (ai?.available ? "ai" : "template");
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

  const validate = (i: number) => {
    const e: Record<string, string> = {};
    if (i === 0 && s.title.trim().length < 3) e.title = "Describe tu objetivo con al menos 3 caracteres.";
    if (i === 2 && s.timeframe === "date") {
      if (!s.deadline) e.deadline = "Elige una fecha límite.";
      else if (diffDays(s.deadline, s.startDate) < 7) e.deadline = "Deja al menos una semana entre el inicio y la fecha límite.";
    }
    if (i === 4 && !s.level) e.level = "Elige el punto de partida que mejor te describa.";
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const next = () => {
    if (!validate(step)) return;
    setStep((x) => Math.min(STEPS.length - 1, x + 1));
  };
  const back = () => setStep((x) => Math.max(0, x - 1));

  const planInput = (): PlanInput => ({
    title: s.title.trim(),
    description: s.description.trim(),
    category: s.category,
    motivation: s.motivation.trim(),
    outcome: s.outcome.trim(),
    startDate: s.startDate,
    deadline: schedule.deadline,
    totalWeeks: schedule.totalWeeks,
    dailyMinutes: s.dailyMinutes,
    level: s.level ?? "beginner",
  });

  const generate = async (m: PlannerMode = mode) => {
    setGenerating(true);
    setGenError(null);
    try {
      setPlan(await generatePlan(planInput(), m));
    } catch (err) {
      setGenError(err instanceof Error ? err.message : "No se pudo generar el plan.");
    } finally {
      setGenerating(false);
    }
  };

  const goalValues = (): GoalFormValues => ({
    title: s.title,
    description: s.description,
    category: s.category,
    startDate: s.startDate,
    deadline: schedule.deadline,
    priority: s.priority,
    motivation: s.motivation,
    outcome: s.outcome,
    dailyMinutes: s.dailyMinutes,
    level: s.level ?? "beginner",
  });

  const activate = () => {
    if (!plan) return;
    const err = planIsValid(cleanPlan(plan));
    if (err) {
      toast.error(err);
      return;
    }
    const id = createGoal(goalValues(), cleanPlan(plan));
    sessionStorage.removeItem(DRAFT_KEY);
    toast.success("Plan activado", { description: "Tus primeros hábitos ya están en la lista de hoy." });
    router.push(`/goals/${id}`);
  };

  const createWithoutPlan = () => {
    const id = createGoal(goalValues(), null);
    sessionStorage.removeItem(DRAFT_KEY);
    toast.success("Objetivo creado", { description: "Puedes desglosarlo en un plan cuando quieras." });
    router.push(`/goals/${id}`);
  };

  const dirty = s.title.trim().length > 0;
  const progressPct = ((step + (plan ? 1 : 0)) / STEPS.length) * 100;

  return (
    <div className="mx-auto max-w-3xl">
      {/* Cabecera del asistente */}
      <div className="mb-6 flex items-center justify-between gap-3">
        <div>
          <p className="text-[13px] font-medium text-fg-muted">Nuevo objetivo</p>
          <p className="text-xs text-fg-subtle tabular">
            Paso {step + 1} de {STEPS.length} · {STEPS[step].short}
          </p>
        </div>
        <Button
          variant="ghost"
          size="sm"
          onClick={() => (dirty ? setConfirmLeave(true) : router.push("/goals"))}
        >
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
              <Field label="Tu objetivo" htmlFor="g-title" error={errors.title} hint="Algo ambicioso. Lo convertiremos en pasos pequeños.">
                <Input
                  id="g-title"
                  autoFocus
                  className="h-12 text-base"
                  placeholder="p. ej. Aprender inglés en 12 meses"
                  value={s.title}
                  maxLength={120}
                  aria-invalid={!!errors.title}
                  onChange={(e) => {
                    const title = e.target.value;
                    setS((prev) => {
                      const suggestion = prev.categoryTouched ? null : suggestCategory(title);
                      return { ...prev, title, category: suggestion ?? prev.category };
                    });
                    setErrors((er) => ({ ...er, title: "" }));
                  }}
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
              <Field label="Categoría">
                <ChoiceCards<Category>
                  ariaLabel="Categoría"
                  columns={4}
                  value={s.category}
                  onChange={(c) => setS((p) => ({ ...p, category: c, categoryTouched: true }))}
                  options={CATEGORY_ORDER.map((c) => {
                    const Icon = CATEGORIES[c].icon;
                    return { value: c, label: CATEGORIES[c].label, icon: <Icon /> };
                  })}
                />
              </Field>
              <Field label="Descripción" htmlFor="g-desc" optional>
                <Textarea
                  id="g-desc"
                  rows={2}
                  maxLength={600}
                  placeholder="Contexto que ayude a ajustar el plan"
                  value={s.description}
                  onChange={(e) => set("description", e.target.value)}
                />
              </Field>
            </div>
          )}

          {step === 1 && (
            <div className="mt-6 space-y-6">
              <p className="text-sm text-fg-muted">
                Tener claro el porqué es lo que te sostiene los días en que no apetece. Y un resultado concreto te dice cuándo has llegado.
              </p>
              <Field label="Tu motivación personal" htmlFor="g-mot" optional hint="Lo leerás en la página del objetivo cuando necesites recordarlo.">
                <Textarea
                  id="g-mot"
                  autoFocus
                  rows={3}
                  maxLength={600}
                  placeholder="p. ej. Quiero optar a puestos internacionales y viajar sin depender de nadie."
                  value={s.motivation}
                  onChange={(e) => set("motivation", e.target.value)}
                />
              </Field>
              <Field label="Resultado concreto que quieres conseguir" htmlFor="g-out" optional hint="Medible y verificable: un número, una prueba, un entregable.">
                <Input
                  id="g-out"
                  maxLength={200}
                  placeholder="p. ej. Aprobar el B2 First"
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
                    hint: `Hasta el ${longDate(addDaysISO(s.startDate, o.weeks * 7)).replace(/^\w+, /, "")}`,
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

          {step === 3 && (
            <div className="mt-6 space-y-6">
              <p className="text-sm text-fg-muted">
                Sé realista. En Kaizen, 15 minutos cada día valen más que dos horas un domingo. El plan empezará por debajo de este tiempo.
              </p>
              <div className="grid grid-cols-3 gap-2.5 sm:grid-cols-7" role="radiogroup" aria-label="Minutos al día">
                {DAILY_MINUTE_OPTIONS.map((m) => {
                  const active = s.dailyMinutes === m;
                  return (
                    <button
                      key={m}
                      type="button"
                      role="radio"
                      aria-checked={active}
                      onClick={() => set("dailyMinutes", m)}
                      className={cn(
                        "flex flex-col items-center rounded-xl border py-4 transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                        active ? "border-accent bg-accent-soft/60 shadow-[0_0_0_1px_var(--accent)]" : "border-border bg-surface hover:border-border-strong",
                      )}
                    >
                      <span className="text-xl font-semibold tabular">{m}</span>
                      <span className="text-xs text-fg-muted">min</span>
                    </button>
                  );
                })}
              </div>
              <Field label="Otro valor (minutos)" htmlFor="g-min" className="max-w-40">
                <Input
                  id="g-min"
                  type="number"
                  min={5}
                  max={480}
                  value={s.dailyMinutes}
                  onChange={(e) => set("dailyMinutes", Math.min(480, Math.max(5, parseInt(e.target.value || "5", 10))))}
                />
              </Field>
            </div>
          )}

          {step === 4 && (
            <div className="mt-6 space-y-3">
              <ChoiceCards<Level>
                ariaLabel="Nivel actual"
                columns={3}
                value={s.level}
                onChange={(l) => set("level", l)}
                options={(["beginner", "intermediate", "advanced"] as Level[]).map((l) => ({
                  value: l,
                  label: LEVELS[l].label,
                  hint: LEVELS[l].hint,
                  icon: l === "beginner" ? <Sprout /> : l === "intermediate" ? <TrendingUp /> : <Rocket />,
                }))}
              />
              {errors.level && (
                <p role="alert" className="text-xs text-danger">
                  {errors.level}
                </p>
              )}
            </div>
          )}

          {step === 5 && (
            <div className="mt-6">
              {generating ? (
                <Card>
                  <GeneratingState mode={mode} />
                </Card>
              ) : !plan ? (
                <div className="space-y-6">
                  <Card className="p-5">
                    <p className="text-xs font-medium uppercase tracking-wider text-fg-subtle">Resumen</p>
                    <p className="mt-2 text-lg font-semibold tracking-tight">{s.title}</p>
                    <dl className="mt-3 grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
                      <div>
                        <dt className="text-xs text-fg-muted">Categoría</dt>
                        <dd className="mt-0.5 font-medium">{CATEGORIES[s.category].label}</dd>
                      </div>
                      <div>
                        <dt className="text-xs text-fg-muted">Duración</dt>
                        <dd className="mt-0.5 font-medium tabular">{schedule.totalWeeks} semanas</dd>
                      </div>
                      <div>
                        <dt className="text-xs text-fg-muted">Al día</dt>
                        <dd className="mt-0.5 font-medium tabular">{s.dailyMinutes} min</dd>
                      </div>
                      <div>
                        <dt className="text-xs text-fg-muted">Nivel</dt>
                        <dd className="mt-0.5 font-medium">{LEVELS[s.level ?? "beginner"].label}</dd>
                      </div>
                    </dl>
                  </Card>
                  <div>
                    <p className="mb-2.5 text-sm font-medium">¿Cómo quieres generar el plan?</p>
                    <PlannerChoice value={mode} onChange={setMode} ai={ai} />
                  </div>
                  {genError && (
                    <div role="alert" className="rounded-lg border border-danger/30 bg-danger-soft px-4 py-3 text-sm text-danger">
                      {genError}{" "}
                      {mode === "ai" && (
                        <button type="button" className="font-medium underline" onClick={() => { setMode("template"); void generate("template"); }}>
                          Usar plantillas
                        </button>
                      )}
                    </div>
                  )}
                  <div className="flex flex-col gap-2 sm:flex-row">
                    <Button size="lg" onClick={() => generate()} className="sm:flex-1">
                      <Sparkles /> Desglosar objetivo
                    </Button>
                    <Button size="lg" variant="ghost" onClick={createWithoutPlan}>
                      Crear sin plan
                    </Button>
                  </div>
                </div>
              ) : (
                <div className="space-y-5">
                  <div className="rounded-xl border border-accent/25 bg-accent-soft/40 p-4">
                    <p className="text-sm leading-relaxed text-fg">{plan.summary}</p>
                    <div className="mt-2">
                      <SourceNote source={plan.source} />
                    </div>
                  </div>
                  <PlanEditor plan={plan} onChange={setPlan} dailyMinutes={s.dailyMinutes} />
                </div>
              )}
            </div>
          )}
        </div>

        {/* Navegación */}
        {!generating && (
          <div className="sticky bottom-[72px] z-10 -mx-4 mt-10 border-t border-border bg-bg/90 px-4 py-3 backdrop-blur-md sm:static sm:mx-0 sm:border-0 sm:bg-transparent sm:px-0 sm:py-0 sm:backdrop-blur-none lg:bottom-0">
            <div className="flex items-center justify-between gap-2">
              <Button variant="ghost" onClick={back} disabled={step === 0}>
                <ArrowLeft /> Atrás
              </Button>
              {step < STEPS.length - 1 ? (
                <Button type="submit" size="lg">
                  Continuar <ArrowRight />
                </Button>
              ) : plan ? (
                <div className="flex gap-2">
                  <Button variant="outline" size="lg" onClick={() => setConfirmRegen(true)}>
                    <RefreshCw /> <span className="hidden sm:inline">Regenerar</span>
                  </Button>
                  <Button size="lg" onClick={activate}>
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
        description="Se descartarán los cambios que hayas hecho en este plan. Si quieres un enfoque distinto, vuelve atrás y ajusta el tiempo o el nivel antes de regenerar."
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
    </div>
  );
}
