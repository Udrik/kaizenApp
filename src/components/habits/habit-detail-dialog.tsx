"use client";

import { Clock, Flame, Repeat, Target, Trophy } from "lucide-react";
import Link from "next/link";
import { useMemo } from "react";
import { ActivityHeatmap } from "@/components/charts/heatmap";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { DIFFICULTIES } from "@/lib/constants";
import { addDaysISO, shortDate, tsToDate } from "@/lib/dates";
import { useStatsCtx, useToday } from "@/lib/hooks";
import { frequencyLabel, habitAdherence, habitDays, habitStreak } from "@/lib/stats";
import type { Habit } from "@/lib/types";
import { formatMinutes } from "@/lib/utils";

export function HabitDetailDialog({
  habit,
  open,
  onOpenChange,
}: {
  habit: Habit;
  open: boolean;
  onOpenChange: (o: boolean) => void;
}) {
  const ctx = useStatsCtx();
  const today = useToday();
  const goal = habit.goalId ? ctx.goals.get(habit.goalId) : null;
  const stats = useMemo(() => {
    const created = tsToDate(habit.createdAt);
    const from = addDaysISO(today, -7 * 16 + 1);
    const start = created > from ? created : from;
    return {
      days: habitDays(habit, ctx, start, today),
      streak: habitStreak(habit, ctx, today),
      d30: habitAdherence(habit, ctx, addDaysISO(today, -29), today),
      total: ctx.logsByHabit.get(habit.id)?.size ?? 0,
      created,
    };
  }, [habit, ctx, today]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent title={habit.title} description={habit.description || undefined} size="lg">
        <div className="flex flex-wrap gap-x-4 gap-y-1.5 text-xs text-fg-muted">
          <span className="inline-flex items-center gap-1"><Clock className="size-3.5" /> {formatMinutes(habit.minutes)}</span>
          <span className="inline-flex items-center gap-1"><Repeat className="size-3.5" /> {frequencyLabel(habit.frequency)}</span>
          <span>Dificultad {DIFFICULTIES[habit.difficulty].label.toLowerCase()}</span>
          {goal && (
            <Link href={`/goals/${goal.id}`} className="inline-flex items-center gap-1 hover:text-fg hover:underline" onClick={() => onOpenChange(false)}>
              <Target className="size-3.5" /> {goal.title}
            </Link>
          )}
        </div>
        <dl className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
          {[
            { label: "Racha actual", value: stats.streak.current, icon: Flame },
            { label: "Mejor racha", value: stats.streak.best, icon: Trophy },
            { label: "Últimos 30 días", value: stats.d30.scheduled ? `${Math.round(stats.d30.rate * 100)}%` : "—" },
            { label: "Veces completado", value: stats.total },
          ].map((s) => (
            <div key={s.label} className="rounded-lg border border-border p-3">
              <dt className="text-xs text-fg-muted">{s.label}</dt>
              <dd className="mt-1 text-lg font-semibold tabular">{s.value}</dd>
            </div>
          ))}
        </dl>
        <div className="mt-5">
          <p className="mb-2 text-sm font-medium">Historial de cumplimiento</p>
          <ActivityHeatmap days={stats.days} today={today} cell={13} />
          <p className="mt-2 text-xs text-fg-subtle">Creado el {shortDate(stats.created)}.</p>
        </div>
      </DialogContent>
    </Dialog>
  );
}
