"use client";

import { addMonths, endOfMonth, startOfMonth } from "date-fns";
import { CalendarDays, ChevronLeft, ChevronRight, Flag } from "lucide-react";
import { useMemo, useState } from "react";
import { HEAT_CLASSES, heatLevel, HeatLegend } from "@/components/charts/heatmap";
import { HabitRow } from "@/components/habits/habit-item";
import { useToggleHabit } from "@/components/habits/use-toggle-habit";
import { PageHeader } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { addDaysISO, capitalize, fmt, fromISO, longDate, toISODate, tsToDate, weekStartISO } from "@/lib/dates";
import { useStatsCtx, useToday } from "@/lib/hooks";
import { dayStat, habitsForDate, sumStats } from "@/lib/stats";
import { useStore } from "@/lib/store";
import { cn, pct } from "@/lib/utils";

const WEEKDAY_HEAD = ["Lun", "Mar", "Mié", "Jue", "Vie", "Sáb", "Dom"];

export default function CalendarPage() {
  const ctx = useStatsCtx();
  const today = useToday();
  const events = useStore((s) => s.events);
  const toggle = useToggleHabit();
  const [month, setMonth] = useState(() => toISODate(startOfMonth(fromISO(today))));
  const [selected, setSelected] = useState(today);

  const grid = useMemo(() => {
    const first = month;
    const last = toISODate(endOfMonth(fromISO(month)));
    const start = weekStartISO(first);
    const cells: { date: string; inMonth: boolean }[] = [];
    let d = start;
    while (d <= last || cells.length % 7 !== 0) {
      cells.push({ date: d, inMonth: d >= first && d <= last });
      d = addDaysISO(d, 1);
    }
    const stats = new Map(cells.map((c) => [c.date, dayStat(ctx, c.date)]));
    const monthDays = cells.filter((c) => c.inMonth && c.date <= today).map((c) => stats.get(c.date)!);
    const total = sumStats(monthDays);
    const activeDays = monthDays.filter((s) => s.done > 0).length;
    const perfectDays = monthDays.filter((s) => s.scheduled > 0 && s.done >= s.scheduled).length;
    return { cells, stats, total, activeDays, perfectDays, elapsed: monthDays.length };
  }, [ctx, month, today]);

  const dayItems = useMemo(() => habitsForDate(ctx, selected), [ctx, selected]);
  const dayEvents = useMemo(
    () => events.filter((e) => e.kind !== "habit_completed" && tsToDate(e.createdAt) === selected),
    [events, selected],
  );
  const selStat = grid.stats.get(selected) ?? dayStat(ctx, selected);
  const isCurrentMonth = month === toISODate(startOfMonth(fromISO(today)));
  const future = selected > today;

  return (
    <div>
      <PageHeader title="Calendario" description="Tu constancia, día a día. Pulsa un día para ver o corregir su registro." />
      <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
        <Card>
          <CardHeader className="items-center">
            <div className="flex items-center gap-1">
              <Button variant="ghost" size="icon-sm" aria-label="Mes anterior" onClick={() => setMonth(toISODate(addMonths(fromISO(month), -1)))}>
                <ChevronLeft />
              </Button>
              <h2 className="min-w-36 text-center text-[15px] font-semibold capitalize" aria-live="polite">
                {fmt(month, "MMMM yyyy")}
              </h2>
              <Button
                variant="ghost"
                size="icon-sm"
                aria-label="Mes siguiente"
                disabled={isCurrentMonth}
                onClick={() => setMonth(toISODate(addMonths(fromISO(month), 1)))}
              >
                <ChevronRight />
              </Button>
            </div>
            {!isCurrentMonth && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  setMonth(toISODate(startOfMonth(fromISO(today))));
                  setSelected(today);
                }}
              >
                Hoy
              </Button>
            )}
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-7 gap-1 sm:gap-1.5" role="grid" aria-label={`Calendario de ${fmt(month, "MMMM yyyy")}`}>
              {WEEKDAY_HEAD.map((w) => (
                <div key={w} role="columnheader" className="pb-1 text-center text-[11px] font-medium text-fg-subtle">
                  {w}
                </div>
              ))}
              {grid.cells.map(({ date, inMonth }) => {
                const s = grid.stats.get(date)!;
                const isFuture = date > today;
                const level = heatLevel(s);
                const active = date === selected;
                return (
                  <button
                    key={date}
                    type="button"
                    role="gridcell"
                    aria-selected={active}
                    aria-label={`${fmt(date, "EEEE d 'de' MMMM")}: ${s.scheduled ? `${s.done} de ${s.scheduled} hábitos` : "sin hábitos"}`}
                    onClick={() => setSelected(date)}
                    className={cn(
                      "relative flex aspect-square flex-col items-center justify-center rounded-lg border text-sm transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:aspect-[1.15] sm:items-start sm:justify-between sm:p-2",
                      !inMonth && "opacity-35",
                      active ? "border-accent shadow-[0_0_0_1px_var(--accent)]" : "border-border hover:border-border-strong",
                      isFuture ? "bg-surface" : s.done > 0 ? HEAT_CLASSES[level] : "bg-surface",
                    )}
                  >
                    <span
                      className={cn(
                        "text-[13px] font-medium tabular",
                        date === today && "flex size-6 items-center justify-center rounded-full bg-fg text-bg",
                        level >= 3 && date !== today && "text-accent-fg",
                        isFuture && "text-fg-subtle",
                      )}
                    >
                      {fmt(date, "d")}
                    </span>
                    {!isFuture && s.scheduled > 0 && (
                      <span className={cn("hidden text-[11px] tabular sm:block", level >= 3 ? "text-accent-fg/90" : "text-fg-muted")}>
                        {s.done}/{s.scheduled}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
            <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4">
              <dl className="flex flex-wrap gap-x-6 gap-y-2 text-sm">
                <div>
                  <dt className="text-xs text-fg-muted">Cumplimiento del mes</dt>
                  <dd className="font-semibold tabular">{grid.total.scheduled ? `${Math.round(grid.total.rate * 100)}%` : "—"}</dd>
                </div>
                <div>
                  <dt className="text-xs text-fg-muted">Días activos</dt>
                  <dd className="font-semibold tabular">
                    {grid.activeDays} de {grid.elapsed}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-fg-muted">Días completos</dt>
                  <dd className="font-semibold tabular">{grid.perfectDays}</dd>
                </div>
              </dl>
              <HeatLegend />
            </div>
          </CardContent>
        </Card>

        <Card className="h-fit lg:sticky lg:top-8">
          <CardHeader>
            <div>
              <CardTitle>{capitalize(longDate(selected))}</CardTitle>
              <CardDescription>
                {future
                  ? "Día futuro"
                  : selStat.scheduled
                    ? `${selStat.done} de ${selStat.scheduled} hábitos · ${pct(selStat.done, selStat.scheduled)}%`
                    : "Sin hábitos programados"}
              </CardDescription>
            </div>
          </CardHeader>
          <CardContent className="px-2 pt-2 sm:px-3">
            {future ? (
              <p className="px-2 py-4 text-sm text-fg-muted">Podrás registrar este día cuando llegue.</p>
            ) : dayItems.length === 0 ? (
              <EmptyState compact icon={CalendarDays} title="Sin hábitos" description="Este día no había hábitos programados." />
            ) : (
              dayItems.map((i) => (
                <HabitRow key={i.habit.id} habit={i.habit} goal={i.goal} done={i.done} dense onToggle={() => toggle(i.habit.id, selected)} />
              ))
            )}
            {dayEvents.length > 0 && (
              <div className="mx-2 mt-3 border-t border-border pt-3">
                <p className="mb-1.5 text-xs font-medium text-fg-subtle">Logros del día</p>
                <ul className="space-y-1.5">
                  {dayEvents.map((e) => (
                    <li key={e.id} className="flex items-start gap-2 text-[13px]">
                      <Flag className="mt-0.5 size-3.5 shrink-0 text-accent" />
                      {e.title}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
