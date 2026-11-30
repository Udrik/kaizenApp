"use client";

import { BarChart3, Clock, Flame, Medal, Sprout, Target, TrendingDown, TrendingUp, Trophy } from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";
import { AreaSeries, BarSeries } from "@/components/charts/charts";
import { ActivityHeatmap } from "@/components/charts/heatmap";
import { PageHeader } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { ProgressBar } from "@/components/ui/progress";
import { Segmented } from "@/components/ui/segmented";
import { addDaysISO, fmt, weekStartISO, weekdayOf } from "@/lib/dates";
import { useStatsCtx, useToday } from "@/lib/hooks";
import { dayStats, globalStreak, goalProgress, habitAdherence, sumStats, weeklySeries } from "@/lib/stats";
import { cn, formatMinutes, formatNumber } from "@/lib/utils";

type Range = 30 | 90 | 365;

function Tile({ label, value, sub, icon: Icon }: { label: string; value: React.ReactNode; sub?: React.ReactNode; icon: typeof Flame }) {
  return (
    <Card className="p-4">
      <p className="flex items-center gap-1.5 text-xs font-medium text-fg-muted">
        <Icon className="size-3.5" /> {label}
      </p>
      <p className="mt-1.5 text-2xl font-semibold tracking-tight tabular">{value}</p>
      {sub && <div className="mt-0.5 text-xs text-fg-muted">{sub}</div>}
    </Card>
  );
}

function Delta({ value, suffix = " pts" }: { value: number | null; suffix?: string }) {
  if (value === null) return <span>Sin periodo anterior para comparar</span>;
  const up = value >= 0;
  return (
    <span className={cn("inline-flex items-center gap-1", up ? "text-accent" : "text-fg-muted")}>
      {up ? <TrendingUp className="size-3" /> : <TrendingDown className="size-3" />}
      {up ? "+" : ""}
      {value}
      {suffix} vs. periodo anterior
    </span>
  );
}

export default function StatsPage() {
  const ctx = useStatsCtx();
  const today = useToday();
  const [range, setRange] = useState<Range>(30);

  const s = useMemo(() => {
    const from = addDaysISO(today, -(range - 1));
    const days = dayStats(ctx, from, today);
    const total = sumStats(days);
    const prevDays = dayStats(ctx, addDaysISO(from, -range), addDaysISO(from, -1));
    const prev = sumStats(prevDays);
    const delta = prev.scheduled ? Math.round((total.rate - prev.rate) * 100) : null;
    const activeDays = days.filter((d) => d.done > 0).length;
    const streak = globalStreak(ctx, today);

    // Minutos invertidos (registros del periodo × duración del hábito)
    const habitById = new Map(ctx.data.habits.map((h) => [h.id, h]));
    const minutes = ctx.data.logs
      .filter((l) => l.date >= from && l.date <= today)
      .reduce((a, l) => a + (habitById.get(l.habitId)?.minutes ?? 0), 0);

    // Semanal
    const nWeeks = range === 30 ? 6 : range === 90 ? 13 : 52;
    const weeks = weeklySeries(ctx, nWeeks, today).map((w) => ({
      label: fmt(w.weekStart, "d MMM"),
      fullLabel: `Semana del ${fmt(w.weekStart, "d 'de' MMMM")}`,
      value: Math.round(w.rate * 100),
      detail: `${w.done} de ${w.scheduled} hábitos`,
      scheduled: w.scheduled,
    }));
    const bestWeek = [...weeklySeries(ctx, 52, today)]
      .filter((w) => w.scheduled >= 3 && w.weekStart !== weekStartISO(today))
      .sort((a, b) => b.rate - a.rate || b.done - a.done)[0];

    // Tendencia: media móvil de 7 días
    const trendFrom = addDaysISO(from, -6);
    const extended = dayStats(ctx, trendFrom, today);
    const trend = extended.slice(6).map((d, i) => {
      const win = extended.slice(i, i + 7);
      const w = sumStats(win);
      return {
        label: fmt(d.date, "d MMM"),
        fullLabel: `7 días hasta el ${fmt(d.date, "d 'de' MMMM")}`,
        value: Math.round(w.rate * 100),
        detail: `${w.done} de ${w.scheduled} hábitos`,
      };
    });

    // Por día de la semana
    const byWeekday = [1, 2, 3, 4, 5, 6, 0].map((wd) => {
      const ds = days.filter((d) => weekdayOf(d.date) === wd);
      const t = sumStats(ds);
      return {
        label: ["Dom", "Lun", "Mar", "Mié", "Jue", "Vie", "Sáb"][wd],
        fullLabel: ["Domingos", "Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábados"][wd],
        value: Math.round(t.rate * 100),
        detail: `${t.done} de ${t.scheduled} hábitos`,
      };
    });

    // Hábitos más y menos constantes
    const habitRank = ctx.data.habits
      .map((h) => ({ habit: h, a: habitAdherence(h, ctx, from, today) }))
      .filter((x) => x.a.scheduled >= 3)
      .sort((a, b) => b.a.rate - a.a.rate);

    const goals = ctx.data.goals
      .filter((g) => g.status !== "archived")
      .map((g) => ({ goal: g, p: goalProgress(g.id, ctx.data) }))
      .sort((a, b) => b.p.pct - a.p.pct);

    const heatDays = dayStats(ctx, addDaysISO(weekStartISO(today), -7 * 25), today);
    return { days, total, delta, activeDays, streak, minutes, weeks, bestWeek, trend, byWeekday, habitRank, goals, heatDays };
  }, [ctx, today, range]);

  if (ctx.data.logs.length === 0) {
    return (
      <div>
        <PageHeader title="Estadísticas" description="Tus datos reales de constancia y progreso." />
        <EmptyState
          icon={BarChart3}
          title="Aún no hay datos"
          description="Completa tus primeros hábitos y aquí verás tu evolución, tus récords y tus patrones."
          action={
            <Button asChild>
              <Link href="/habits">Ir a hábitos de hoy</Link>
            </Button>
          }
        />
      </div>
    );
  }

  const top = s.habitRank.slice(0, 4);
  const struggling = s.habitRank.filter((x) => x.a.rate < 0.6).slice(-3).reverse();

  return (
    <div>
      <PageHeader
        title="Estadísticas"
        description="Calculadas a partir de tus registros reales."
        actions={
          <Segmented<Range>
            ariaLabel="Periodo"
            value={range}
            onChange={setRange}
            options={[
              { value: 30, label: "30 días" },
              { value: 90, label: "90 días" },
              { value: 365, label: "1 año" },
            ]}
          />
        }
      />

      <section aria-label="Indicadores" className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">
        <Tile icon={BarChart3} label="Cumplimiento" value={`${Math.round(s.total.rate * 100)}%`} sub={<Delta value={s.delta} />} />
        <Tile icon={Sprout} label="Hábitos completados" value={formatNumber(s.total.done)} sub={`de ${formatNumber(s.total.scheduled)} programados`} />
        <Tile icon={Flame} label="Días activos" value={`${s.activeDays}`} sub={`de ${s.days.length} días`} />
        <Tile icon={Clock} label="Tiempo invertido" value={formatMinutes(s.minutes)} sub="según la duración de cada hábito" />
      </section>

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <div>
              <CardTitle>Cumplimiento semanal</CardTitle>
              <CardDescription>Hábitos completados sobre programados, por semana</CardDescription>
            </div>
          </CardHeader>
          <CardContent>
            <BarSeries data={s.weeks} ariaLabel="Cumplimiento semanal" />
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <div>
              <CardTitle>Tendencia</CardTitle>
              <CardDescription>Media móvil de 7 días</CardDescription>
            </div>
          </CardHeader>
          <CardContent>
            <AreaSeries data={s.trend} ariaLabel="Tendencia de cumplimiento, media móvil de 7 días" />
          </CardContent>
        </Card>
      </div>

      <Card className="mt-6">
        <CardHeader>
          <div>
            <CardTitle>Actividad de los últimos 6 meses</CardTitle>
            <CardDescription>Cada casilla es un día; más intensidad, más hábitos completados</CardDescription>
          </div>
        </CardHeader>
        <CardContent>
          <ActivityHeatmap days={s.heatDays} today={today} />
        </CardContent>
      </Card>

      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        <Card>
          <CardHeader>
            <CardTitle>Récords personales</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4 pt-3">
            <div className="flex items-center gap-3">
              <span className="flex size-9 items-center justify-center rounded-lg bg-warning-soft text-warning-fg">
                <Flame className="size-4" />
              </span>
              <div>
                <p className="text-sm font-semibold tabular">{s.streak.best} días</p>
                <p className="text-xs text-fg-muted">Mejor racha · actual: {s.streak.current}</p>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <span className="flex size-9 items-center justify-center rounded-lg bg-accent-soft text-accent-soft-fg">
                <Trophy className="size-4" />
              </span>
              <div>
                <p className="text-sm font-semibold tabular">
                  {s.bestWeek ? `${Math.round(s.bestWeek.rate * 100)}%` : "—"}
                </p>
                <p className="text-xs text-fg-muted">
                  {s.bestWeek ? `Mejor semana · del ${fmt(s.bestWeek.weekStart, "d 'de' MMMM")}` : "Mejor semana · aún sin semanas cerradas"}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <span className="flex size-9 items-center justify-center rounded-lg bg-surface-3 text-fg-muted">
                <Medal className="size-4" />
              </span>
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold">{top[0]?.habit.title ?? "—"}</p>
                <p className="text-xs text-fg-muted">
                  Hábito más constante{top[0] ? ` · ${Math.round(top[0].a.rate * 100)}%` : ""}
                </p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <div>
              <CardTitle>Por día de la semana</CardTitle>
              <CardDescription>¿Qué días te cuesta más?</CardDescription>
            </div>
          </CardHeader>
          <CardContent>
            <BarSeries data={s.byWeekday} height={180} ariaLabel="Cumplimiento por día de la semana" />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <div>
              <CardTitle>Hábitos</CardTitle>
              <CardDescription>Constancia en el periodo</CardDescription>
            </div>
          </CardHeader>
          <CardContent className="space-y-3 pt-3">
            {top.length === 0 ? (
              <p className="text-sm text-fg-muted">Necesitamos unos días más de datos.</p>
            ) : (
              top.map(({ habit, a }) => (
                <div key={habit.id}>
                  <div className="mb-1 flex justify-between gap-2 text-[13px]">
                    <span className="truncate">{habit.title}</span>
                    <span className="shrink-0 text-fg-muted tabular">{Math.round(a.rate * 100)}%</span>
                  </div>
                  <ProgressBar value={a.rate * 100} size="sm" label={habit.title} />
                </div>
              ))
            )}
            {struggling.length > 0 && (
              <p className="rounded-lg bg-surface-2 px-3 py-2 text-xs text-fg-muted">
                Cuesta más: <span className="text-fg">{struggling.map((x) => x.habit.title).join(", ")}</span>. Prueba a hacerlos más
                pequeños en tu{" "}
                <Link href="/review" className="text-accent underline-offset-2 hover:underline">
                  revisión semanal
                </Link>
                .
              </p>
            )}
          </CardContent>
        </Card>
      </div>

      <Card className="mt-6">
        <CardHeader>
          <div>
            <CardTitle>Progreso por objetivo</CardTitle>
            <CardDescription>Hitos, acciones y fases completadas</CardDescription>
          </div>
        </CardHeader>
        <CardContent className="pt-3">
          {s.goals.length === 0 ? (
            <p className="text-sm text-fg-muted">Sin objetivos.</p>
          ) : (
            <ul className="divide-y divide-border">
              {s.goals.map(({ goal, p }) => (
                <li key={goal.id}>
                  <Link href={`/goals/${goal.id}`} className="-mx-2 flex items-center gap-4 rounded-lg px-2 py-3 hover:bg-surface-2">
                    <Target className="size-4 shrink-0 text-fg-subtle" />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium">{goal.title}</p>
                      <p className="text-xs text-fg-muted tabular">
                        {p.done}/{p.total} elementos · {p.phasesDone}/{p.phasesTotal} fases
                      </p>
                    </div>
                    <div className="hidden w-40 sm:block">
                      <ProgressBar value={p.pct} size="sm" label={`Progreso de ${goal.title}`} />
                    </div>
                    <span className="w-10 text-right text-sm font-semibold tabular">{p.pct}%</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
