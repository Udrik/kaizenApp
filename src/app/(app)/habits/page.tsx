"use client";

import {
  BarChart3,
  ChevronLeft,
  ChevronRight,
  Flame,
  ListChecks,
  MoreHorizontal,
  Pause,
  Pencil,
  Play,
  Plus,
  Sprout,
  Trash2,
} from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { HabitDetailDialog } from "@/components/habits/habit-detail-dialog";
import { HabitFormDialog } from "@/components/habits/habit-form-dialog";
import { HabitRow } from "@/components/habits/habit-item";
import { useToggleHabit } from "@/components/habits/use-toggle-habit";
import { PageHeader } from "@/components/layout/page-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { EmptyState } from "@/components/ui/empty-state";
import { ProgressBar, ProgressRing } from "@/components/ui/progress";
import { addDaysISO, capitalize, fmt, longDate } from "@/lib/dates";
import { useStatsCtx, useToday } from "@/lib/hooks";
import {
  adherenceLabel,
  dayStat,
  frequencyLabel,
  globalStreak,
  habitAdherence,
  habitStreak,
  habitsForDate,
  inactiveReason,
  isHabitLive,
  weekTrend,
} from "@/lib/stats";
import { useStore } from "@/lib/store";
import type { Habit } from "@/lib/types";
import { cn, formatMinutes, pct } from "@/lib/utils";

function DayStrip({ selected, onSelect, today }: { selected: string; onSelect: (d: string) => void; today: string }) {
  const ctx = useStatsCtx();
  const days = useMemo(() => Array.from({ length: 7 }, (_, i) => addDaysISO(today, i - 6)), [today]);
  return (
    <div className="flex items-center gap-1.5">
      <Button
        variant="ghost"
        size="icon-sm"
        aria-label="Día anterior"
        onClick={() => onSelect(addDaysISO(selected, -1))}
      >
        <ChevronLeft />
      </Button>
      <div className="grid flex-1 grid-cols-7 gap-1.5" role="tablist" aria-label="Elegir día">
        {days.map((d) => {
          const s = dayStat(ctx, d);
          const active = d === selected;
          return (
            <button
              key={d}
              type="button"
              role="tab"
              aria-selected={active}
              aria-label={`${fmt(d, "EEEE d")}: ${s.done} de ${s.scheduled}`}
              onClick={() => onSelect(d)}
              className={cn(
                "flex flex-col items-center gap-1 rounded-xl border py-2 transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                active ? "border-accent bg-accent-soft/50" : "border-transparent hover:bg-surface-2",
              )}
            >
              <span className={cn("text-[11px] font-medium uppercase", active ? "text-accent-soft-fg" : "text-fg-subtle")}>
                {fmt(d, "EEEEE")}
              </span>
              <ProgressRing value={s.scheduled ? pct(s.done, s.scheduled) : 0} size={32} stroke={3}>
                <span className={cn("text-[11px] font-semibold tabular", d === today ? "text-accent" : "text-fg")}>
                  {fmt(d, "d")}
                </span>
              </ProgressRing>
            </button>
          );
        })}
      </div>
      <Button
        variant="ghost"
        size="icon-sm"
        aria-label="Día siguiente"
        disabled={selected >= today}
        onClick={() => onSelect(addDaysISO(selected, 1))}
      >
        <ChevronRight />
      </Button>
    </div>
  );
}

function HabitMenu({ habit, onEdit, onDetail }: { habit: Habit; onEdit: () => void; onDetail: () => void }) {
  const setPaused = useStore((s) => s.setHabitPaused);
  const deleteHabit = useStore((s) => s.deleteHabit);
  const restoreHabit = useStore((s) => s.restoreHabit);
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon-sm" aria-label={`Opciones de ${habit.title}`}>
          <MoreHorizontal />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent>
        <DropdownMenuItem onSelect={onDetail}>
          <BarChart3 /> Ver historial
        </DropdownMenuItem>
        <DropdownMenuItem onSelect={onEdit}>
          <Pencil /> Editar
        </DropdownMenuItem>
        <DropdownMenuItem
          onSelect={() => {
            setPaused(habit.id, !habit.pausedAt);
            toast(habit.pausedAt ? "Hábito reanudado" : "Hábito en pausa", {
              description: habit.pausedAt ? undefined : "No contará en tus estadísticas mientras esté en pausa.",
            });
          }}
        >
          {habit.pausedAt ? <Play /> : <Pause />} {habit.pausedAt ? "Reanudar" : "Pausar"}
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem
          destructive
          onSelect={() => {
            const logs = useStore.getState().logs.filter((l) => l.habitId === habit.id);
            deleteHabit(habit.id);
            toast("Hábito eliminado", {
              description: logs.length ? `Se han borrado ${logs.length} registros.` : undefined,
              action: { label: "Deshacer", onClick: () => restoreHabit(habit, logs) },
            });
          }}
        >
          <Trash2 /> Eliminar
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export default function HabitsPage() {
  const ctx = useStatsCtx();
  const today = useToday();
  const toggle = useToggleHabit();
  const [selected, setSelected] = useState(today);
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Habit | null>(null);
  const [detail, setDetail] = useState<Habit | null>(null);
  const [showInactive, setShowInactive] = useState(false);

  const date = selected > today ? today : selected;
  const isToday = date === today;

  const view = useMemo(() => {
    const items = habitsForDate(ctx, date).map((i) => ({ ...i, streak: habitStreak(i.habit, ctx, today).current }));
    const stat = dayStat(ctx, date);
    const streak = globalStreak(ctx, today);
    const trend = weekTrend(ctx, today);
    const all = ctx.data.habits.filter((h) => !h.archivedAt);
    const live = all.filter((h) => isHabitLive(h, ctx, today));
    const paused = all.filter((h) => h.pausedAt);
    const inactive = all.filter((h) => !h.pausedAt && !isHabitLive(h, ctx, today));
    const from30 = addDaysISO(today, -29);
    const adherence = new Map(all.map((h) => [h.id, habitAdherence(h, ctx, from30, today)]));
    const minutes = items.filter((i) => !i.done).reduce((a, i) => a + i.habit.minutes, 0);
    return { items, stat, streak, trend, live, paused, inactive, adherence, minutes };
  }, [ctx, date, today]);

  const pending = view.items.filter((i) => !i.done);
  const done = view.items.filter((i) => i.done);
  const dayPct = pct(view.stat.done, view.stat.scheduled);

  const openNew = () => {
    setEditing(null);
    setFormOpen(true);
  };

  if (ctx.data.habits.length === 0) {
    return (
      <div>
        <PageHeader title="Hábitos" description="Las pequeñas acciones que repites son las que te transforman." />
        <EmptyState
          icon={ListChecks}
          title="Todavía no tienes hábitos"
          description="Los hábitos se crean al activar el plan de un objetivo. También puedes añadir un hábito suelto."
          action={
            <div className="flex flex-col gap-2 sm:flex-row">
              <Button asChild>
                <Link href="/goals/new">
                  <Sprout /> Crear un objetivo
                </Link>
              </Button>
              <Button variant="outline" onClick={openNew}>
                <Plus /> Hábito suelto
              </Button>
            </div>
          }
        />
        {formOpen && <HabitFormDialog open={formOpen} onOpenChange={setFormOpen} />}
      </div>
    );
  }

  return (
    <div>
      <PageHeader
        eyebrow={isToday ? capitalize(longDate(today)) : "Registrando un día anterior"}
        title={isToday ? "Hábitos de hoy" : capitalize(longDate(date))}
        description={
          view.stat.scheduled === 0
            ? "No hay hábitos programados para este día."
            : pending.length
              ? `${pending.length} pendientes · unos ${formatMinutes(view.minutes)}`
              : "Todo completado."
        }
        actions={
          <Button onClick={openNew}>
            <Plus /> Nuevo hábito
          </Button>
        }
      />

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <Card className="p-4 sm:p-5">
            <DayStrip selected={date} onSelect={(d) => setSelected(d > today ? today : d)} today={today} />
            <div className="mt-4 flex items-center gap-3">
              <ProgressBar value={dayPct} label="Progreso del día" />
              <span className="w-24 shrink-0 text-right text-sm font-semibold tabular">
                {view.stat.done}/{view.stat.scheduled} · {dayPct}%
              </span>
            </div>
          </Card>

          <Card>
            <CardContent className="px-2 py-2 sm:px-3">
              {view.items.length === 0 ? (
                <EmptyState compact icon={ListChecks} title="Nada programado" description="Día libre de hábitos. Descansar también es parte del proceso." />
              ) : (
                <>
                  {pending.map((i) => (
                    <HabitRow
                      key={i.habit.id}
                      habit={i.habit}
                      goal={i.goal}
                      done={false}
                      streak={i.streak}
                      onToggle={() => toggle(i.habit.id, date)}
                      actions={<HabitMenu habit={i.habit} onEdit={() => { setEditing(i.habit); setFormOpen(true); }} onDetail={() => setDetail(i.habit)} />}
                    />
                  ))}
                  {pending.length === 0 && (
                    <div className="m-2 flex items-center gap-3 rounded-xl border border-accent/30 bg-accent-soft/40 p-4 animate-fade-up">
                      <span className="flex size-9 items-center justify-center rounded-full bg-accent text-accent-fg">
                        <Sprout className="size-4" />
                      </span>
                      <p className="text-sm">
                        <span className="font-medium">{isToday ? "Día completado." : "Día completo."}</span>{" "}
                        <span className="text-fg-muted">Constancia antes que intensidad.</span>
                      </p>
                    </div>
                  )}
                  {done.length > 0 && (
                    <>
                      <p className="px-3 pb-1 pt-4 text-xs font-medium text-fg-subtle">Completados · {done.length}</p>
                      {done.map((i) => (
                        <HabitRow
                          key={i.habit.id}
                          habit={i.habit}
                          goal={i.goal}
                          done
                          streak={i.streak}
                          onToggle={() => toggle(i.habit.id, date)}
                          actions={<HabitMenu habit={i.habit} onEdit={() => { setEditing(i.habit); setFormOpen(true); }} onDetail={() => setDetail(i.habit)} />}
                        />
                      ))}
                    </>
                  )}
                </>
              )}
            </CardContent>
          </Card>
        </div>

        <div className="space-y-6">
          <Card className="p-5">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <p className="flex items-center gap-1.5 text-xs text-fg-muted">
                  <Flame className={cn("size-3.5", view.streak.current >= 7 ? "text-warning" : "text-fg-subtle")} /> Racha
                </p>
                <p className="mt-1 text-2xl font-semibold tabular">{view.streak.current}</p>
                <p className="text-xs text-fg-muted">mejor: {view.streak.best}</p>
              </div>
              <div>
                <p className="text-xs text-fg-muted">Semana</p>
                <p className="mt-1 text-2xl font-semibold tabular">{Math.round(view.trend.current.rate * 100)}%</p>
                <p className="text-xs text-fg-muted tabular">
                  {view.trend.current.done} de {view.trend.current.scheduled}
                </p>
              </div>
            </div>
            {view.streak.current === 0 && view.streak.best > 0 && (
              <p className="mt-4 rounded-lg bg-surface-2 px-3 py-2 text-xs text-fg-muted">
                Tu mejor racha fue de {view.streak.best} días y sigue contando como experiencia. Hoy es un buen día para empezar otra.
              </p>
            )}
          </Card>

          <Card>
            <CardHeader>
              <div>
                <CardTitle>Todos mis hábitos</CardTitle>
                <CardDescription>Constancia de los últimos 30 días</CardDescription>
              </div>
            </CardHeader>
            <CardContent className="pt-3">
              <ul className="space-y-1">
                {view.live.map((h) => {
                  const a = view.adherence.get(h.id)!;
                  return (
                    <li key={h.id}>
                      <button
                        type="button"
                        onClick={() => setDetail(h)}
                        className="-mx-2 flex w-[calc(100%+1rem)] items-center gap-3 rounded-lg px-2 py-2 text-left transition-colors hover:bg-surface-2"
                      >
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-[13px] font-medium">{h.title}</p>
                          <p className="truncate text-xs text-fg-muted">{frequencyLabel(h.frequency)}</p>
                        </div>
                        <div className="w-16 shrink-0">
                          <ProgressBar value={a.rate * 100} size="sm" label={`Constancia de ${h.title}`} />
                        </div>
                        <span className="w-9 shrink-0 text-right text-xs text-fg-muted tabular">
                          {adherenceLabel(a)}
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
              {(view.paused.length > 0 || view.inactive.length > 0) && (
                <div className="mt-4 border-t border-border pt-3">
                  <button
                    type="button"
                    aria-expanded={showInactive}
                    onClick={() => setShowInactive((v) => !v)}
                    className="flex w-full items-center justify-between rounded-md py-1 text-xs font-medium text-fg-subtle hover:text-fg"
                  >
                    No activos ahora · {view.paused.length + view.inactive.length}
                    <ChevronRight className={cn("size-3.5 transition-transform", showInactive && "rotate-90")} />
                  </button>
                  <ul hidden={!showInactive} className="animate-fade-in">
                    {[...view.paused, ...view.inactive].map((h) => (
                      <li key={h.id} className="flex items-center justify-between gap-2 py-1.5">
                        <button type="button" onClick={() => setDetail(h)} className="truncate text-left text-[13px] text-fg-muted hover:text-fg">
                          {h.title}
                        </button>
                        <div className="flex shrink-0 items-center gap-1">
                          <Badge variant="outline">{inactiveReason(h, ctx)}</Badge>
                          <HabitMenu habit={h} onEdit={() => { setEditing(h); setFormOpen(true); }} onDetail={() => setDetail(h)} />
                        </div>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>

      {formOpen && (
        <HabitFormDialog key={editing?.id ?? "new"} habit={editing} open={formOpen} onOpenChange={setFormOpen} />
      )}
      {detail && <HabitDetailDialog key={detail.id} habit={detail} open={!!detail} onOpenChange={(o) => !o && setDetail(null)} />}
    </div>
  );
}
