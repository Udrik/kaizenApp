"use client";

import {
  CheckCircle2,
  Flag,
  Layers,
  NotebookPen,
  Pause,
  Play,
  Sparkles,
  SlidersHorizontal,
  Target,
  Trophy,
  type LucideIcon,
} from "lucide-react";
import { relativeTime } from "@/lib/dates";
import type { ActivityEvent, ActivityKind } from "@/lib/types";
import { cn } from "@/lib/utils";

const ICONS: Record<ActivityKind, { icon: LucideIcon; tone: string; verb?: string }> = {
  goal_created: { icon: Target, tone: "text-fg-muted" },
  plan_activated: { icon: Sparkles, tone: "text-accent" },
  plan_updated: { icon: Layers, tone: "text-fg-muted" },
  goal_completed: { icon: Trophy, tone: "text-warning" },
  goal_paused: { icon: Pause, tone: "text-fg-muted" },
  goal_resumed: { icon: Play, tone: "text-accent" },
  phase_completed: { icon: Layers, tone: "text-accent" },
  milestone_completed: { icon: Flag, tone: "text-accent" },
  action_completed: { icon: CheckCircle2, tone: "text-fg-muted" },
  habit_completed: { icon: CheckCircle2, tone: "text-accent", verb: "Hábito completado" },
  habit_adjusted: { icon: SlidersHorizontal, tone: "text-fg-muted" },
  review_saved: { icon: NotebookPen, tone: "text-accent" },
};

export function ActivityFeed({ events, limit = 8 }: { events: ActivityEvent[]; limit?: number }) {
  return (
    <ol className="relative space-y-0.5">
      {events.slice(0, limit).map((e, i) => {
        const meta = ICONS[e.kind];
        const Icon = meta.icon;
        return (
          <li key={e.id} className="relative flex gap-3 py-2">
            {i < Math.min(limit, events.length) - 1 && (
              <span className="absolute left-[11px] top-8 bottom-[-6px] w-px bg-border" aria-hidden />
            )}
            <span className="relative z-10 flex size-6 shrink-0 items-center justify-center rounded-full border border-border bg-surface">
              <Icon className={cn("size-3.5", meta.tone)} />
            </span>
            <div className="min-w-0 flex-1 pt-0.5">
              <p className="text-[13px] leading-snug text-fg">
                {meta.verb ? (
                  <>
                    <span className="text-fg-muted">{meta.verb}: </span>
                    {e.title}
                  </>
                ) : (
                  e.title
                )}
              </p>
              <p className="mt-0.5 text-xs text-fg-subtle">{relativeTime(e.createdAt)}</p>
            </div>
          </li>
        );
      })}
    </ol>
  );
}
