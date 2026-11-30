"use client";

import {
  ArrowRight,
  CalendarCheck,
  Flag,
  Flame,
  ListChecks,
  Plus,
  Sparkles,
  Sprout,
  Target,
  TrendingDown,
  TrendingUp,
} from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";
import { ActivityFeed } from "@/components/activity-feed";
import { GoalCard } from "@/components/goals/goal-card";
import { HabitRow } from "@/components/habits/habit-item";
import { useToggleHabit } from "@/components/habits/use-toggle-habit";
import { PageHeader } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { ProgressRing } from "@/components/ui/progress";
import { Tooltip } from "@/components/ui/tooltip";
import { capitalize, greeting, longDate } from "@/lib/dates";
import { useStatsCtx, useToday } from "@/lib/hooks";
import {
  dayStat,
  globalStreak,
  goalProgress,
  habitStreak,
  habitsForDate,
  upcomingMilestones,
  weekTrend,
} from "@/lib/stats";
import { useStore } from "@/lib/store";
import { cn, formatMinutes, pct } from "@/lib/utils";

function Kpi({
  label,
  value,
  sub,
  icon,
  tooltip,
  children,
}: {
  label: string;
  value: React.ReactNode;
  sub?: React.ReactNode;
  icon?: React.ReactNode;
  tooltip?: string;
  children?: React.ReactNode;
}) {
  const body = (
    <Card className="flex items-center gap-4 p-4">
      {children}
      <div className="min-w-0">
        <p className="flex items-center gap-1.5 text-xs font-medium text-fg-muted">
          {icon}
          {label}
        </p>
        <p className="mt-1 text-2xl font-semibold tracking-tight text-fg tabular">{value}</p>
        {sub && <p className="mt-0.5 truncate text-xs text-fg-muted">{sub}</p>}
      </div>
    </Card>
  );
  return tooltip ? (
    <Tooltip content={tooltip}>
      <div tabIndex={0} className="rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
        {body}
      </div>
    </Tooltip>
  ) : (
    body
  );
}

function FirstRun({ name }: { name: string }) {
  const steps = [
    { icon: Target, title: "Define un objetivo", text: "Algo importante que quieras conseguir, aunque parezca grande." },
    { icon: Sparkles, title: "Desglósalo en un plan", text: "Fases, hitos y hábitos diarios pequeños y medibles." },
    { icon: CalendarCheck, title: "Avanza cada día", text: "Marca tus hábitos, revisa tu semana y ajusta el plan." },
  ];
  return (
    <div className="animate-fade-up">
      <PageHeader eyebrow={capitalize(longDate(new Date()))} title={`${greeting()}${name ? `, ${name}` : ""}`} />
      <Card className="overflow-hidden">
        <div className="grid gap-0 lg:grid-cols-[1.1fr_1fr]">
          <div className="p-6 sm:p-8">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-accent-soft px-2.5 py-1 text-xs font-medium text-accent-soft-fg">
              <Sprout className="size-3.5" /> Empieza aquí
            </span>
            <h2 className="mt-4 text-xl font-semibold tracking-tight sm:text-2xl">
              Los grandes resultados se construyen con pequeñas mejoras constantes.
            </h2>
            <p className="mt-2 text-sm text-fg-muted">
              Crea tu primer objetivo y KAIZEN lo convertirá en un plan de acciones pequeñas que puedes empezar hoy mismo.
            </p>
            <Button asChild size="lg" className="mt-6">
              <Link href="/goals/new">
                <Plus /> Crear mi primer objetivo
              </Link>
            </Button>
          </div>
          <ol className="space-y-1 border-t border-border bg-surface-2/60 p-6 sm:p-8 lg:border-l lg:border-t-0">
            {steps.map((s, i) => (
              <li key={s.title} className="flex gap-4 py-3">
                <span className="flex size-9 shrink-0 items-center justify-center rounded-lg border border-border bg-surface text-fg-muted">
                  <s.icon className="size-4" />
                </span>
                <div>
                  <p className="text-sm font-medium">
                    <span className="mr-1.5 text-fg-subtle tabular">{i + 1}.</span>
                    {s.title}
                  </p>
                  <p className="mt-0.5 text-[13px] text-fg-muted">{s.text}</p>
                </div>
              </li>
            ))}
          </ol>
        </div>
      </Card>
    </div>
  );
}

export default function DashboardPage() {
  const ctx = useStatsCtx();
  const today = useToday();
  const name = useStore((s) => s.prefs.name);
  const events = useStore((s) => s.events);
  const goals = useStore((s) => s.goals);
  const toggle = useToggleHabit();
  const [showDone, setShowDone] = useState(false);

  const data = useMemo(() => {
    const items = habitsForDate(ctx, today).map((i) => ({ ...i, streak: habitStreak(i.habit, ctx, today).current }));
    const stat = dayStat(ctx, today);
    const streak = globalStreak(ctx, today);
    const trend = weekTrend(ctx, today);
    const active = ctx.data.goals.filter((g) => g.status === "active");
    const progress = new Map(active.map((g) => [g.id, goalProgress(g.id, ctx.data)]));
    const avg = active.length ? Math.round(active.reduce((a, g) => a + progress.get(g.id)!.pct, 0) / active.length) : 0;
    return { items, stat, streak, trend, active, progress, avg, upcoming: upcomingMilestones(ctx.data, 4) };
  }, [ctx, today]);

  if (goals.length === 0 && ctx.data.habits.length === 0) return <FirstRun name={name} />;

  const pending = data.items.filter((i) => !i.done);
  const done = data.items.filter((i) => i.done);
  const minutesLeft = pending.reduce((a, i) => a + i.habit.minutes, 0);
  const dayPct = pct(data.stat.done, data.stat.scheduled);
  const next = pending[0];

  const subtitle =
    data.stat.scheduled === 0
      ? "Hoy no tienes hábitos programados. Buen momento para revisar tus objetivos."
      : pending.length === 0
        ? "Has completado todo lo de hoy. Mañana, otro pequeño paso."
        : `Te ${pending.length === 1 ? "queda 1 hábito" : `quedan ${pending.length} hábitos`} para hoy · unos ${formatMinutes(minutesLeft)}.`;

  return (
    <div>
      <PageHeader
        eyebrow={capitalize(longDate(today))}
        title={`${greeting()}${name ? `, ${name}` : ""}`}
        description={subtitle}
        actions={
          <Button asChild variant="outline" className="hidden sm:inline-flex">
            <Link href="/goals/new">
              <Plus /> Nuevo objetivo
            </Link>
          </Button>
        }
      />

      {/* KPIs */}
      <section aria-label="Resumen" className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">
        <Kpi
          label="Hoy"
          value={`${dayPct}%`}
          sub={`${data.stat.done} de ${data.stat.scheduled} hábitos`}
        >
          <ProgressRing value={dayPct} size={48} stroke={5} label={`Hoy ${dayPct} %`} className="hidden sm:inline-flex" />
        </Kpi>
        <Kpi
          label="Racha"
          icon={<Flame className={cn("size-3.5", data.streak.current >= 7 ? "text-warning" : "text-fg-subtle")} />}
          value={`${data.streak.current} ${data.streak.current === 1 ? "día" : "días"}`}
          sub={data.streak.best > data.streak.current ? `Mejor racha: ${data.streak.best}` : "Tu mejor racha"}
          tooltip="Un día suma a tu racha si completas al menos un hábito. Los días sin hábitos programados no la rompen."
        />
        <Kpi
          label="Esta semana"
          value={`${Math.round(data.trend.current.rate * 100)}%`}
          sub={
            data.trend.deltaPts === null ? (
              `${data.trend.current.done} de ${data.trend.current.scheduled} hábitos`
            ) : (
              <span className={cn("inline-flex items-center gap-1", data.trend.deltaPts >= 0 ? "text-accent" : "text-fg-muted")}>
                {data.trend.deltaPts >= 0 ? <TrendingUp className="size-3" /> : <TrendingDown className="size-3" />}
                {data.trend.deltaPts >= 0 ? "+" : ""}
                {data.trend.deltaPts} pts vs. semana pasada
              </span>
            )
          }
          tooltip="Hábitos completados sobre programados de lunes a hoy, comparado con el mismo tramo de la semana anterior."
        />
        <Kpi
          label="Objetivos activos"
          value={data.active.length}
          sub={data.active.length ? `Progreso medio ${data.avg}%` : "Ninguno activo"}
        />
      </section>

      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        {/* Hoy */}
        <Card className="min-w-0 self-start lg:col-span-2">
          <CardHeader>
            <div>
              <CardTitle>Para hoy</CardTitle>
              <CardDescription>
                {data.stat.scheduled ? `${data.stat.done} de ${data.stat.scheduled} completados` : "Nada programado"}
              </CardDescription>
            </div>
            <Button asChild variant="ghost" size="sm">
              <Link href="/habits">
                Ver hábitos <ArrowRight />
              </Link>
            </Button>
          </CardHeader>
          <CardContent className="px-2 pb-3 sm:px-3">
            {next && (
              <div className="mx-2 mb-2 flex items-center gap-2 rounded-lg bg-accent-soft/60 px-3 py-2 text-xs text-accent-soft-fg sm:mx-1">
                <Sparkles className="size-3.5 shrink-0" />
                <span className="truncate">
                  <span className="font-medium">Siguiente paso:</span> {next.habit.title}
                  {next.goal ? ` · ${next.goal.title}` : ""}
                </span>
              </div>
            )}
            {data.items.length === 0 ? (
              <EmptyState
                compact
                icon={ListChecks}
                title="Sin hábitos para hoy"
                description="Activa un plan en uno de tus objetivos o crea un hábito suelto."
                action={
                  <Button asChild variant="outline" size="sm">
                    <Link href="/habits">Gestionar hábitos</Link>
                  </Button>
                }
              />
            ) : (
              <>
                <div className="divide-y divide-border/60">
                  {pending.map((i) => (
                    <HabitRow
                      key={i.habit.id}
                      habit={i.habit}
                      goal={i.goal}
                      done={false}
                      streak={i.streak}
                      onToggle={() => toggle(i.habit.id, today)}
                    />
                  ))}
                </div>
                {pending.length === 0 && (
                  <div className="mx-2 flex items-center gap-3 rounded-xl border border-accent/30 bg-accent-soft/40 p-4 animate-fade-up">
                    <span className="flex size-9 items-center justify-center rounded-full bg-accent text-accent-fg">
                      <Sprout className="size-4" />
                    </span>
                    <div>
                      <p className="text-sm font-medium">Día completado</p>
                      <p className="text-xs text-fg-muted">Cada día que cumples refuerza el hábito. Descansa, mañana seguimos.</p>
                    </div>
                  </div>
                )}
                {done.length > 0 && (
                  <div className="mt-2 px-1">
                    <button
                      type="button"
                      onClick={() => setShowDone((v) => !v)}
                      aria-expanded={showDone}
                      className="rounded-md px-2 py-1.5 text-xs font-medium text-fg-muted hover:text-fg"
                    >
                      {showDone ? "Ocultar" : "Mostrar"} completados ({done.length})
                    </button>
                    {showDone && (
                      <div className="animate-fade-in">
                        {done.map((i) => (
                          <HabitRow
                            key={i.habit.id}
                            habit={i.habit}
                            goal={i.goal}
                            done
                            dense
                            streak={i.streak}
                            onToggle={() => toggle(i.habit.id, today)}
                          />
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </>
            )}
          </CardContent>
        </Card>

        <div className="min-w-0 space-y-6">
          <Card>
            <CardHeader>
              <div>
                <CardTitle>Próximos hitos</CardTitle>
                <CardDescription>Lo siguiente que vas a desbloquear</CardDescription>
              </div>
            </CardHeader>
            <CardContent className="pt-3">
              {data.upcoming.length === 0 ? (
                <p className="py-4 text-center text-sm text-fg-muted">No hay hitos pendientes en tus fases activas.</p>
              ) : (
                <ul className="space-y-1">
                  {data.upcoming.map(({ milestone, goal, phase }) => (
                    <li key={milestone.id}>
                      <Link
                        href={`/goals/${goal.id}?tab=plan`}
                        className="flex gap-3 rounded-lg p-2 -mx-2 transition-colors hover:bg-surface-2"
                      >
                        <Flag className={cn("mt-0.5 size-4 shrink-0", phase.status === "active" ? "text-accent" : "text-fg-subtle")} />
                        <div className="min-w-0">
                          <p className="text-[13px] font-medium leading-snug">{milestone.title}</p>
                          <p className="mt-0.5 truncate text-xs text-fg-muted">
                            {goal.title} · Fase {phase.order + 1}
                          </p>
                        </div>
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Actividad reciente</CardTitle>
            </CardHeader>
            <CardContent className="pt-2">
              {events.length === 0 ? (
                <p className="py-4 text-center text-sm text-fg-muted">Aquí verás tus avances.</p>
              ) : (
                <ActivityFeed events={events} limit={6} />
              )}
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Objetivos */}
      <section className="mt-8" aria-labelledby="goals-title">
        <div className="mb-3 flex items-center justify-between">
          <h2 id="goals-title" className="text-[15px] font-semibold tracking-tight">
            Objetivos activos
          </h2>
          <Button asChild variant="ghost" size="sm">
            <Link href="/goals">
              Ver todos <ArrowRight />
            </Link>
          </Button>
        </div>
        {data.active.length === 0 ? (
          <EmptyState
            icon={Target}
            title="No tienes objetivos activos"
            description="Crea uno nuevo o reanuda alguno que tengas en pausa."
            action={
              <Button asChild>
                <Link href="/goals/new">
                  <Plus /> Nuevo objetivo
                </Link>
              </Button>
            }
          />
        ) : (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 lg:gap-4">
            {data.active.map((g) => (
              <GoalCard key={g.id} goal={g} progress={data.progress.get(g.id)!} today={today} />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
