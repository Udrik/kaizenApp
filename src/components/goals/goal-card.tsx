"use client";

import { CalendarClock, ChevronRight } from "lucide-react";
import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { ProgressBar } from "@/components/ui/progress";
import { CATEGORIES, PRIORITIES } from "@/lib/constants";
import { diffDays, shortDate } from "@/lib/dates";
import type { GoalProgress } from "@/lib/stats";
import type { Goal } from "@/lib/types";
import { cn } from "@/lib/utils";

export function CategoryIcon({ category, className }: { category: Goal["category"]; className?: string }) {
  const c = CATEGORIES[category];
  return (
    <span className={cn("flex size-9 shrink-0 items-center justify-center rounded-lg", c.tone, className)}>
      <c.icon className="size-[18px]" />
    </span>
  );
}

const STATUS: Record<Goal["status"], { label: string; variant: "accent" | "warning" | "neutral" | "outline" } | null> = {
  active: null,
  paused: { label: "En pausa", variant: "warning" },
  completed: { label: "Conseguido", variant: "accent" },
  archived: { label: "Archivado", variant: "outline" },
};

export function GoalCard({
  goal,
  progress,
  today,
  compact,
}: {
  goal: Goal;
  progress: GoalProgress;
  today: string;
  compact?: boolean;
}) {
  const status = STATUS[goal.status];
  const daysLeft = goal.deadline ? diffDays(goal.deadline, today) : null;
  return (
    <Link
      href={`/goals/${goal.id}`}
      className="group flex flex-col rounded-xl border border-border bg-surface p-4 shadow-xs transition-all hover:-translate-y-px hover:border-border-strong hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
    >
      <div className="flex items-start gap-3">
        <CategoryIcon category={goal.category} />
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <h3 className="truncate text-sm font-semibold text-fg">{goal.title}</h3>
            {status && <Badge variant={status.variant}>{status.label}</Badge>}
          </div>
          <p className="mt-0.5 truncate text-xs text-fg-muted">
            {progress.activePhase
              ? `Fase ${progress.activePhase.order + 1} de ${progress.phasesTotal} · ${progress.activePhase.title}`
              : progress.phasesTotal
                ? `${progress.phasesDone} de ${progress.phasesTotal} fases completadas`
                : "Sin plan todavía"}
          </p>
        </div>
        <ChevronRight className="mt-1 size-4 shrink-0 text-fg-subtle transition-transform group-hover:translate-x-0.5" />
      </div>
      <div className={cn("mt-4 space-y-2", compact && "mt-3")}>
        <div className="flex items-baseline justify-between text-xs">
          <span className="text-fg-muted">Progreso</span>
          <span className="font-semibold text-fg tabular">{progress.pct}%</span>
        </div>
        <ProgressBar value={progress.pct} size="sm" label={`Progreso de ${goal.title}`} />
      </div>
      {!compact && (
        <div className="mt-4 flex items-center justify-between gap-2 border-t border-border pt-3 text-xs text-fg-muted">
          <span className="inline-flex items-center gap-1.5">
            <span className={cn("size-1.5 rounded-full", PRIORITIES[goal.priority].dot)} />
            Prioridad {PRIORITIES[goal.priority].label.toLowerCase()}
          </span>
          {goal.deadline && (
            <span className="inline-flex items-center gap-1 tabular">
              <CalendarClock className="size-3.5" />
              {daysLeft !== null && daysLeft >= 0 && goal.status === "active"
                ? `${daysLeft} días · ${shortDate(goal.deadline)}`
                : shortDate(goal.deadline)}
            </span>
          )}
        </div>
      )}
    </Link>
  );
}
