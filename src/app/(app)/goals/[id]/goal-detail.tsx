"use client";

import {
  Archive,
  ArrowLeft,
  CalendarClock,
  CheckCircle2,
  Clock,
  Flag,
  Hourglass,
  Layers,
  MessageCircle,
  MoreHorizontal,
  Pause,
  Pencil,
  PenLine,
  Play,
  Quote,
  RefreshCw,
  RotateCcw,
  Sparkles,
  Target,
  Trash2,
  Trophy,
} from "lucide-react";
import Link from "next/link";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { ActivityFeed } from "@/components/activity-feed";
import { BarSeries } from "@/components/charts/charts";
import { CategoryIcon } from "@/components/goals/goal-card";
import { GoalFormDialog } from "@/components/goals/goal-form-dialog";
import { PhaseCompleteDialog } from "@/components/goals/phase-complete-dialog";
import { cleanPlan, PlanEditor, planIsValid } from "@/components/goals/plan-editor";
import { AiUnavailable, GeneratingState, SourceNote, useAiStatus } from "@/components/goals/plan-generation";
import { goalToDraft, PhaseItems, PlanView, phaseItemsProgress } from "@/components/goals/plan-view";
import { HabitRow } from "@/components/habits/habit-item";
import { useToggleHabit } from "@/components/habits/use-toggle-habit";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { ConfirmDialog } from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { EmptyState } from "@/components/ui/empty-state";
import { ProgressBar, ProgressRing } from "@/components/ui/progress";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Tooltip } from "@/components/ui/tooltip";
import { CATEGORIES, PRIORITIES } from "@/lib/constants";
import { addDaysISO, diffDays, fmt, longDate, shortDate, weekStartISO } from "@/lib/dates";
import { useStatsCtx, useToday } from "@/lib/hooks";
import { generatePlan } from "@/lib/planner";
import {
  adherenceLabel,
  goalAdherence,
  goalEta,
  goalProgress,
  habitAdherence,
  habitStreak,
  inactiveReason,
  isDone,
  isHabitLive,
  isScheduledOn,
  weekRange,
} from "@/lib/stats";
import { getSnapshot, useStore } from "@/lib/store";
import type { Goal, Phase, PlanDraft } from "@/lib/types";
import { cn, pct } from "@/lib/utils";

type Tab = "overview" | "plan" | "habits" | "activity";

function Stat({ label, value, sub, icon: Icon }: { label: string; value: React.ReactNode; sub?: React.ReactNode; icon: typeof Flag }) {
  return (
    <div className="min-w-0">
      <p className="flex items-center gap-1.5 text-xs text-fg-muted">
        <Icon className="size-3.5" /> {label}
      </p>
      <p className="mt-1 truncate text-base font-semibold tabular">{value}</p>
      {sub && <p className="truncate text-xs text-fg-muted">{sub}</p>}
    </div>
  );
}

/* ------------------------- Plan: crear / editar ------------------------- */

function PlanTab({ goal }: { goal: Goal }) {
  const phases = useStore((s) => s.phases);
  const applyPlan = useStore((s) => s.applyPlan);
  const ai = useAiStatus();
  const hasPlan = phases.some((p) => p.goalId === goal.id);
  const [draft, setDraft] = useState<PlanDraft | null>(null);
  const [isRegeneration, setIsRegeneration] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [genError, setGenError] = useState<string | null>(null);
  const [confirmRegen, setConfirmRegen] = useState(false);
  const [completing, setCompleting] = useState<Phase | null>(null);
  const reopenPhase = useStore((s) => s.reopenPhase);
  const habits = useStore((s) => s.habits);

  const phaseStatus = useMemo(
    () => Object.fromEntries(phases.filter((p) => p.goalId === goal.id).map((p) => [p.id, p.status])),
    [phases, goal.id],
  );

  const generate = async () => {
    setGenerating(true);
    setGenError(null);
    try {
      const today = new Date().toISOString().slice(0, 10);
      const start = goal.startDate > today ? goal.startDate : today;
      const totalWeeks = goal.deadline ? Math.max(3, Math.round(diffDays(goal.deadline, start) / 7)) : 12;
      const plan = await generatePlan({
          title: goal.title,
          description: goal.description,
          category: goal.category,
          motivation: goal.motivation,
          outcome: goal.outcome,
          startDate: start,
          deadline: goal.deadline,
          totalWeeks,
          answers: goal.context ?? [],
        });
      setDraft(plan);
    } catch (e) {
      setGenError(e instanceof Error ? e.message : "No se pudo generar el plan.");
    } finally {
      setGenerating(false);
    }
  };

  const save = () => {
    if (!draft) return;
    const clean = cleanPlan(draft);
    const err = planIsValid(clean);
    if (err) {
      toast.error(err);
      return;
    }
    applyPlan(goal.id, clean);
    toast.success(hasPlan ? "Plan actualizado" : "Plan activado", {
      description: hasPlan ? undefined : "Los hábitos de la primera fase ya están en tu lista de hoy.",
    });
    setDraft(null);
    setIsRegeneration(false);
  };

  if (generating)
    return (
      <Card>
        <GeneratingState />
      </Card>
    );

  if (draft) {
    return (
      <div className="space-y-5">
        {draft.summary && (
          <div className="rounded-xl border border-accent/25 bg-accent-soft/40 p-4">
            <p className="text-sm leading-relaxed">{draft.summary}</p>
            <div className="mt-2">
              <SourceNote source={draft.source} />
            </div>
          </div>
        )}
        {isRegeneration && (
          <p className="rounded-lg bg-warning-soft px-3 py-2 text-xs text-warning-fg">
            Al guardar, este plan sustituirá al actual. Los hábitos con historial se archivan para conservar tus estadísticas.
          </p>
        )}
        <PlanEditor plan={draft} onChange={setDraft} phaseStatus={phaseStatus} />
        <div className="sticky bottom-[72px] z-10 -mx-4 flex justify-end gap-2 border-t border-border bg-bg/90 px-4 py-3 backdrop-blur-md sm:static sm:mx-0 sm:border-0 sm:bg-transparent sm:p-0 lg:bottom-0">
          <Button
            variant="outline"
            onClick={() => {
              setDraft(null);
              setIsRegeneration(false);
            }}
          >
            Cancelar
          </Button>
          <Button onClick={save}>{hasPlan ? "Guardar cambios" : "Activar plan"}</Button>
        </div>
      </div>
    );
  }

  if (!hasPlan) {
    return (
      <Card className="p-5 sm:p-6">
        <div className="mx-auto max-w-xl text-center">
          <span className="mx-auto flex size-11 items-center justify-center rounded-xl bg-accent-soft text-accent-soft-fg">
            <Sparkles className="size-5" />
          </span>
          <h3 className="mt-3 text-base font-semibold">Este objetivo todavía no tiene plan</h3>
          <p className="mt-1 text-sm text-fg-muted">
            Desglósalo en fases, hitos y hábitos diarios. Podrás revisarlo y editarlo antes de activarlo.
          </p>
        </div>
        <div className="mx-auto mt-6 max-w-xl space-y-4">
          {ai && !ai.available && <AiUnavailable />}
          {genError && (
            <p role="alert" className="rounded-lg bg-danger-soft px-3 py-2 text-sm text-danger">
              {genError}
            </p>
          )}
          <div className="flex flex-col gap-2 sm:flex-row">
            {ai?.available && (
              <Button size="lg" className="sm:flex-1" onClick={() => generate()}>
                <Sparkles /> Desglosar objetivo
              </Button>
            )}
            <Button
              size="lg"
              variant={ai?.available ? "outline" : "primary"}
              className={ai?.available ? undefined : "sm:flex-1"}
              onClick={() =>
                setDraft({
                  summary: "",
                  source: "manual",
                  phases: [{ key: crypto.randomUUID(), title: "Fase 1", description: "", durationWeeks: 4, milestones: [], habits: [], actions: [] }],
                })
              }
            >
              <PenLine /> Crear a mano
            </Button>
          </div>
        </div>
      </Card>
    );
  }

  const goalPhases = phases.filter((p) => p.goalId === goal.id).sort((a, b) => a.order - b.order);
  return (
    <div>
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <SourceNote source={goal.planSource ?? "manual"} />
        <div className="flex gap-2">
          {ai?.available && (
            <Button variant="outline" size="sm" onClick={() => setConfirmRegen(true)}>
              <RefreshCw /> Regenerar
            </Button>
          )}
          <Button size="sm" onClick={() => setDraft(goalToDraft(goal.id, getSnapshot()))}>
            <Pencil /> Editar plan
          </Button>
        </div>
      </div>
      {genError && (
        <p role="alert" className="mb-4 rounded-lg bg-danger-soft px-3 py-2 text-sm text-danger">
          {genError}
        </p>
      )}
      <PlanView
        goalId={goal.id}
        actionsFor={(p) =>
          p.status === "active" ? (
            <Button size="sm" variant="soft" onClick={() => setCompleting(p)}>
              <CheckCircle2 /> Completar fase
            </Button>
          ) : p.status === "completed" ? (
            <Button size="sm" variant="ghost" onClick={() => reopenPhase(p.id)}>
              <RotateCcw /> Reabrir
            </Button>
          ) : null
        }
      />
      {completing && (
        <PhaseCompleteDialog
          key={completing.id}
          phase={completing}
          habits={habits.filter((h) => h.phaseId === completing.id && !h.archivedAt)}
          nextPhase={goalPhases.find((p) => p.order > completing.order && p.status !== "completed") ?? null}
          open={!!completing}
          onOpenChange={(o) => !o && setCompleting(null)}
        />
      )}
      <ConfirmDialog
        open={confirmRegen}
        onOpenChange={setConfirmRegen}
        title="¿Regenerar el plan?"
        description="La IA generará un plan nuevo con los datos y respuestas de este objetivo. Podrás revisarlo antes de que sustituya al actual."
        confirmLabel="Generar propuesta"
        onConfirm={() => {
          setIsRegeneration(true);
          void generate();
        }}
      />
    </div>
  );
}

/* ------------------------------- Página ------------------------------- */

export function GoalDetail() {
  const params = useParams<{ id: string }>();
  const search = useSearchParams();
  const router = useRouter();
  const id = params.id;
  const goal = useStore((s) => s.goals.find((g) => g.id === id));
  const events = useStore((s) => s.events);
  const setGoalStatus = useStore((s) => s.setGoalStatus);
  const deleteGoal = useStore((s) => s.deleteGoal);
  const ctx = useStatsCtx();
  const today = useToday();
  const toggle = useToggleHabit();
  const [tab, setTab] = useState<Tab>((search.get("tab") as Tab) || "overview");
  const [editOpen, setEditOpen] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [completing, setCompleting] = useState<Phase | null>(null);

  const data = useMemo(() => {
    if (!goal) return null;
    const progress = goalProgress(goal.id, ctx.data);
    const eta = goalEta(goal, progress, today);
    const adherence = goalAdherence(goal.id, ctx, 30, today);
    const habits = ctx.data.habits.filter((h) => h.goalId === goal.id && !h.archivedAt);
    const archived = ctx.data.habits.filter((h) => h.goalId === goal.id && h.archivedAt).length;
    // evolución semanal (hasta 12 semanas desde el inicio)
    const goalHabits = ctx.data.habits.filter((h) => h.goalId === goal.id);
    const firstWeek = weekStartISO(goal.startDate > today ? today : goal.startDate);
    const weeks: { label: string; fullLabel: string; value: number; detail: string; scheduled: number }[] = [];
    let ws = weekStartISO(today);
    for (let i = 0; i < 12 && ws >= firstWeek; i++) {
      const { from, to } = weekRange(ws, today);
      let sched = 0;
      let done = 0;
      for (const h of goalHabits) {
        const a = habitAdherence(h, ctx, from, to);
        sched += a.scheduled;
        done += a.done;
      }
      weeks.unshift({
        label: fmt(ws, "d MMM"),
        fullLabel: `Semana del ${fmt(ws, "d 'de' MMMM")}`,
        value: pct(done, sched),
        detail: `${done} de ${sched} hábitos`,
        scheduled: sched,
      });
      ws = addDaysISO(ws, -7);
    }
    return { progress, eta, adherence, habits, archived, weeks };
  }, [goal, ctx, today]);

  if (!goal || !data) {
    return (
      <EmptyState
        icon={Target}
        title="Objetivo no encontrado"
        description="Puede que lo hayas eliminado o que el enlace no sea correcto."
        action={
          <Button asChild>
            <Link href="/goals">Ver mis objetivos</Link>
          </Button>
        }
      />
    );
  }

  const { progress, eta, adherence } = data;
  const goalEvents = events.filter((e) => e.goalId === goal.id);
  const activePhase = progress.activePhase;
  const nextPhase = activePhase ? (progress.phases.find((p) => p.order > activePhase.order && p.status !== "completed") ?? null) : null;
  const phaseProg = activePhase ? phaseItemsProgress(activePhase.id, ctx.data.milestones, ctx.data.actions) : null;
  const daysLeft = goal.deadline ? diffDays(goal.deadline, today) : null;

  const liveHabits = data.habits.filter((h) => isHabitLive(h, ctx, today));
  const upcomingHabits = data.habits.filter((h) => !isHabitLive(h, ctx, today));

  return (
    <div>
      <Link href="/goals" className="mb-4 inline-flex items-center gap-1.5 text-[13px] text-fg-muted hover:text-fg">
        <ArrowLeft className="size-4" /> Mis objetivos
      </Link>

      {/* Cabecera */}
      <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex min-w-0 items-start gap-3.5 animate-fade-up">
          <CategoryIcon category={goal.category} className="size-11 [&_svg]:size-5" />
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-xl font-semibold tracking-tight sm:text-2xl">{goal.title}</h1>
              {goal.status === "paused" && <Badge variant="warning">En pausa</Badge>}
              {goal.status === "completed" && <Badge variant="accent">Conseguido</Badge>}
              {goal.status === "archived" && <Badge variant="outline">Archivado</Badge>}
            </div>
            <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px] text-fg-muted">
              <span>{CATEGORIES[goal.category].label}</span>
              <span className="inline-flex items-center gap-1.5">
                <span className={cn("size-1.5 rounded-full", PRIORITIES[goal.priority].dot)} />
                Prioridad {PRIORITIES[goal.priority].label.toLowerCase()}
              </span>
              <span>Desde el {shortDate(goal.startDate)}</span>
            </p>
            {goal.description && <p className="mt-2 max-w-2xl text-sm text-fg-muted">{goal.description}</p>}
          </div>
        </div>
        <div className="flex shrink-0 gap-2">
          <Button variant="outline" onClick={() => setEditOpen(true)}>
            <Pencil /> Editar
          </Button>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="outline" size="icon" aria-label="Más acciones">
                <MoreHorizontal />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent>
              {goal.status === "active" && (
                <DropdownMenuItem onSelect={() => { setGoalStatus(goal.id, "paused"); toast("Objetivo en pausa", { description: "Sus hábitos no aparecerán hasta que lo reanudes." }); }}>
                  <Pause /> Pausar
                </DropdownMenuItem>
              )}
              {goal.status !== "active" && (
                <DropdownMenuItem onSelect={() => { setGoalStatus(goal.id, "active"); toast.success("Objetivo reactivado"); }}>
                  <Play /> {goal.status === "paused" ? "Reanudar" : "Reactivar"}
                </DropdownMenuItem>
              )}
              {goal.status !== "completed" && (
                <DropdownMenuItem onSelect={() => { setGoalStatus(goal.id, "completed"); toast.success("¡Objetivo conseguido!", { description: "Pequeños pasos, grandes resultados." }); }}>
                  <Trophy /> Marcar como conseguido
                </DropdownMenuItem>
              )}
              {goal.status !== "archived" && (
                <DropdownMenuItem onSelect={() => { setGoalStatus(goal.id, "archived"); toast("Objetivo archivado"); }}>
                  <Archive /> Archivar
                </DropdownMenuItem>
              )}
              <DropdownMenuSeparator />
              <DropdownMenuItem destructive onSelect={() => setConfirmDelete(true)}>
                <Trash2 /> Eliminar
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>

      {/* Resumen de progreso */}
      <Card className="p-5">
        <div className="flex flex-col gap-6 md:flex-row md:items-center">
          <div className="flex items-center gap-4">
            <ProgressRing value={progress.pct} size={84} stroke={7} label={`Progreso total ${progress.pct} %`}>
              <span className="text-lg font-semibold tabular">{progress.pct}%</span>
            </ProgressRing>
            <div className="md:hidden">
              <p className="text-sm font-medium">Progreso total</p>
              <p className="text-xs text-fg-muted">Hitos, acciones y fases completadas</p>
            </div>
          </div>
          <div className="grid flex-1 grid-cols-2 gap-x-6 gap-y-4 md:grid-cols-4 md:border-l md:border-border md:pl-6">
            <Stat icon={Layers} label="Fases" value={`${progress.phasesDone} de ${progress.phasesTotal}`} sub={activePhase ? `En curso: ${activePhase.title}` : progress.phasesTotal ? "Todas completadas" : "Sin plan"} />
            <Stat icon={Flag} label="Hitos y acciones" value={`${progress.done} de ${progress.total}`} sub="completados" />
            <Stat
              icon={CheckCircle2}
              label="Constancia 30 días"
              value={adherence.scheduled ? `${Math.round(adherence.rate * 100)}%` : "—"}
              sub={adherence.scheduled ? `${adherence.done} de ${adherence.scheduled} hábitos` : "Aún sin datos"}
            />
            <Tooltip content="Extrapola tu ritmo real de hitos y acciones completados desde el inicio. Sólo se muestra con datos suficientes.">
              <div tabIndex={0} className="rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                <Stat
                  icon={Hourglass}
                  label="Fecha estimada"
                  value={eta.date ? shortDate(eta.date) : "—"}
                  sub={
                    eta.date
                      ? eta.vsDeadline === null
                        ? "a tu ritmo actual"
                        : eta.vsDeadline <= 0
                          ? `${Math.abs(eta.vsDeadline)} días antes del límite`
                          : `${eta.vsDeadline} días después del límite`
                      : eta.reason
                  }
                />
              </div>
            </Tooltip>
          </div>
        </div>
        {goal.deadline && (
          <p className="mt-4 flex items-center gap-1.5 border-t border-border pt-3 text-xs text-fg-muted">
            <CalendarClock className="size-3.5" />
            Fecha límite: {longDate(goal.deadline)}
            {daysLeft !== null && goal.status === "active" && (daysLeft >= 0 ? ` · quedan ${daysLeft} días` : ` · superada hace ${-daysLeft} días`)}
          </p>
        )}
      </Card>

      <Tabs value={tab} onValueChange={(v) => setTab(v as Tab)} className="mt-6">
        <TabsList>
          <TabsTrigger value="overview">Resumen</TabsTrigger>
          <TabsTrigger value="plan">Plan</TabsTrigger>
          <TabsTrigger value="habits">Hábitos · {data.habits.length}</TabsTrigger>
          <TabsTrigger value="activity">Actividad</TabsTrigger>
        </TabsList>

        <TabsContent value="overview">
          <div className="grid gap-6 lg:grid-cols-3">
            <div className="space-y-6 lg:col-span-2">
              {activePhase ? (
                <Card>
                  <CardHeader>
                    <div className="min-w-0">
                      <p className="text-[11px] font-semibold uppercase tracking-wider text-accent">
                        Fase {activePhase.order + 1} de {progress.phasesTotal} · en curso
                      </p>
                      <CardTitle className="mt-1">{activePhase.title}</CardTitle>
                      {activePhase.description && <CardDescription>{activePhase.description}</CardDescription>}
                    </div>
                    <Button size="sm" variant="soft" onClick={() => setCompleting(activePhase)}>
                      <CheckCircle2 /> <span className="hidden sm:inline">Completar fase</span>
                    </Button>
                  </CardHeader>
                  <CardContent>
                    {phaseProg && phaseProg.total > 0 && (
                      <div className="mb-4 flex items-center gap-3">
                        <ProgressBar value={phaseProg.pct} size="sm" label="Progreso de la fase" />
                        <span className="shrink-0 text-xs text-fg-muted tabular">
                          {phaseProg.done}/{phaseProg.total}
                        </span>
                      </div>
                    )}
                    <PhaseItems phase={activePhase} interactive />
                    {phaseProg && phaseProg.total > 0 && phaseProg.done === phaseProg.total && (
                      <div className="mt-4 flex items-center justify-between gap-3 rounded-lg bg-accent-soft/60 px-3 py-2.5 text-sm text-accent-soft-fg animate-fade-up">
                        <span>Has completado todo lo de esta fase.</span>
                        <Button size="sm" onClick={() => setCompleting(activePhase)}>
                          Pasar a la siguiente
                        </Button>
                      </div>
                    )}
                  </CardContent>
                </Card>
              ) : progress.phasesTotal === 0 ? (
                <EmptyState
                  icon={Sparkles}
                  title="Sin plan todavía"
                  description="Desglosa este objetivo en fases, hitos y hábitos pequeños."
                  action={<Button onClick={() => setTab("plan")}><Sparkles /> Desglosar objetivo</Button>}
                />
              ) : (
                <Card className="p-5">
                  <p className="text-sm font-medium">Todas las fases están completadas.</p>
                  <p className="mt-1 text-sm text-fg-muted">
                    {goal.status === "completed" ? "Objetivo conseguido. Enhorabuena." : "Si has alcanzado tu resultado, márcalo como conseguido."}
                  </p>
                  {goal.status !== "completed" && (
                    <Button className="mt-4" onClick={() => setGoalStatus(goal.id, "completed")}>
                      <Trophy /> Marcar como conseguido
                    </Button>
                  )}
                </Card>
              )}

              <Card>
                <CardHeader>
                  <div>
                    <CardTitle>Evolución</CardTitle>
                    <CardDescription>Cumplimiento semanal de los hábitos de este objetivo</CardDescription>
                  </div>
                </CardHeader>
                <CardContent>
                  {data.weeks.every((w) => w.scheduled === 0) ? (
                    <p className="py-10 text-center text-sm text-fg-muted">Verás tu evolución en cuanto empieces a registrar hábitos.</p>
                  ) : (
                    <BarSeries data={data.weeks} ariaLabel="Cumplimiento semanal del objetivo" />
                  )}
                </CardContent>
              </Card>
            </div>

            <div className="space-y-6">
              {goal.motivation && (
                <Card className="p-5">
                  <Quote className="size-4 text-accent" />
                  <p className="mt-2 text-sm leading-relaxed">{goal.motivation}</p>
                  <p className="mt-2 text-xs text-fg-muted">Tu motivación</p>
                </Card>
              )}
              {goal.outcome && (
                <Card className="p-5">
                  <p className="flex items-center gap-1.5 text-xs font-medium text-fg-muted">
                    <Target className="size-3.5" /> Resultado buscado
                  </p>
                  <p className="mt-1.5 text-sm font-medium">{goal.outcome}</p>
                </Card>
              )}
              {goal.context?.length > 0 && (
                <Card className="p-5">
                  <p className="flex items-center gap-1.5 text-xs font-medium text-fg-muted">
                    <MessageCircle className="size-3.5" /> Lo que nos contaste
                  </p>
                  <dl className="mt-2 space-y-2.5">
                    {goal.context.map((c) => (
                      <div key={c.question}>
                        <dt className="text-xs text-fg-muted">{c.question}</dt>
                        <dd className="text-sm">{c.answer}</dd>
                      </div>
                    ))}
                  </dl>
                </Card>
              )}
              <Card>
                <CardHeader>
                  <CardTitle>Hoy en este objetivo</CardTitle>
                </CardHeader>
                <CardContent className="px-2 pt-2 sm:px-3">
                  {liveHabits.filter((h) => isScheduledOn(h, today, ctx)).length === 0 ? (
                    <p className="px-2 py-4 text-sm text-fg-muted">Nada programado para hoy.</p>
                  ) : (
                    liveHabits
                      .filter((h) => isScheduledOn(h, today, ctx))
                      .map((h) => (
                        <HabitRow key={h.id} habit={h} done={isDone(ctx, h.id, today)} dense onToggle={() => toggle(h.id, today)} />
                      ))
                  )}
                </CardContent>
              </Card>
            </div>
          </div>
        </TabsContent>

        <TabsContent value="plan">
          <PlanTab goal={goal} />
        </TabsContent>

        <TabsContent value="habits">
          {data.habits.length === 0 ? (
            <EmptyState
              icon={Clock}
              title="Este objetivo no tiene hábitos"
              description="Añádelos desde el plan para que aparezcan en tu lista diaria."
              action={<Button onClick={() => setTab("plan")}>Ir al plan</Button>}
            />
          ) : (
            <div className="space-y-6">
              <Card>
                <CardHeader>
                  <div>
                    <CardTitle>Activos</CardTitle>
                    <CardDescription>Constancia de los últimos 30 días</CardDescription>
                  </div>
                </CardHeader>
                <CardContent className="px-2 pt-2 sm:px-3">
                  {liveHabits.length === 0 ? (
                    <p className="px-2 py-3 text-sm text-fg-muted">Ningún hábito activo ahora mismo.</p>
                  ) : (
                    liveHabits.map((h) => {
                      const a = habitAdherence(h, ctx, addDaysISO(today, -29), today);
                      const scheduledToday = isScheduledOn(h, today, ctx);
                      return (
                        <HabitRow
                          key={h.id}
                          habit={h}
                          done={isDone(ctx, h.id, today)}
                          streak={habitStreak(h, ctx, today).current}
                          showFrequency
                          onToggle={() => toggle(h.id, today)}
                          actions={
                            <span className="hidden w-24 shrink-0 text-right text-xs text-fg-muted tabular sm:block">
                              {adherenceLabel(a) === "—" ? "Sin datos aún" : `${adherenceLabel(a)} · 30 d`}
                              {!scheduledToday && <span className="block text-fg-subtle">hoy no toca</span>}
                            </span>
                          }
                        />
                      );
                    })
                  )}
                </CardContent>
              </Card>
              {upcomingHabits.length > 0 && (
                <Card>
                  <CardHeader>
                    <div>
                      <CardTitle>No activos ahora</CardTitle>
                      <CardDescription>De fases futuras, terminadas o en pausa</CardDescription>
                    </div>
                  </CardHeader>
                  <CardContent className="pt-2">
                    <ul className="divide-y divide-border">
                      {upcomingHabits.map((h) => {
                        return (
                          <li key={h.id} className="flex items-center justify-between gap-3 py-2.5">
                            <span className="text-sm text-fg-muted">{h.title}</span>
                            <Badge variant="outline">
                              {inactiveReason(h, ctx)}
                            </Badge>
                          </li>
                        );
                      })}
                    </ul>
                  </CardContent>
                </Card>
              )}
              {data.archived > 0 && (
                <p className="text-xs text-fg-subtle">
                  {data.archived} {data.archived === 1 ? "hábito archivado conserva" : "hábitos archivados conservan"} su historial en las estadísticas.
                </p>
              )}
            </div>
          )}
        </TabsContent>

        <TabsContent value="activity">
          <Card>
            <CardContent className="pt-5">
              {goalEvents.length === 0 ? (
                <p className="py-6 text-center text-sm text-fg-muted">Sin actividad todavía.</p>
              ) : (
                <ActivityFeed events={goalEvents} limit={40} />
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {editOpen && <GoalFormDialog goal={goal} open={editOpen} onOpenChange={setEditOpen} />}
      {completing && (
        <PhaseCompleteDialog
          key={completing.id}
          phase={completing}
          habits={ctx.data.habits.filter((h) => h.phaseId === completing.id && !h.archivedAt)}
          nextPhase={nextPhase}
          open={!!completing}
          onOpenChange={(o) => !o && setCompleting(null)}
        />
      )}
      <ConfirmDialog
        open={confirmDelete}
        onOpenChange={setConfirmDelete}
        destructive
        title="¿Eliminar este objetivo?"
        description="Se borrarán sus fases, hitos, hábitos y todo su historial. Esta acción no se puede deshacer. Si sólo quieres apartarlo, archívalo."
        confirmLabel="Eliminar"
        onConfirm={() => {
          deleteGoal(goal.id);
          toast("Objetivo eliminado");
          router.push("/goals");
        }}
      />
    </div>
  );
}
