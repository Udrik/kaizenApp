"use client";

import { Check, Clock, Flame } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { DIFFICULTIES } from "@/lib/constants";
import type { Goal, Habit } from "@/lib/types";
import { cn, formatMinutes } from "@/lib/utils";
import { frequencyLabel } from "@/lib/stats";

export function CheckCircle({
  checked,
  onToggle,
  label,
  size = "md",
}: {
  checked: boolean;
  onToggle: () => void;
  label: string;
  size?: "sm" | "md" | "lg";
}) {
  const [burst, setBurst] = useState(0);
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={checked}
      aria-label={label}
      onClick={(e) => {
        e.stopPropagation();
        if (!checked) setBurst((b) => b + 1);
        onToggle();
      }}
      className={cn(
        "relative flex shrink-0 items-center justify-center rounded-full border-[1.5px] transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-surface",
        size === "sm" && "size-5",
        size === "md" && "size-6",
        size === "lg" && "size-7",
        checked
          ? "border-accent bg-accent text-accent-fg"
          : "border-border-strong bg-surface text-transparent hover:border-accent hover:text-accent/40",
      )}
    >
      {checked && <span key={burst} className="absolute inset-0 rounded-full animate-ring-pulse" aria-hidden />}
      <Check
        key={checked ? `on-${burst}` : "off"}
        strokeWidth={3}
        className={cn(size === "sm" ? "size-3" : "size-3.5", checked && "animate-check-pop")}
      />
    </button>
  );
}

export function HabitRow({
  habit,
  goal,
  done,
  streak,
  onToggle,
  showFrequency,
  dense,
  actions,
}: {
  habit: Habit;
  goal?: Goal | null;
  done: boolean;
  streak?: number;
  onToggle: () => void;
  showFrequency?: boolean;
  dense?: boolean;
  actions?: React.ReactNode;
}) {
  return (
    <div
      className={cn(
        "group flex items-center gap-3 rounded-xl px-3 transition-colors",
        dense ? "py-2.5" : "py-3 sm:py-3.5",
        done ? "bg-transparent" : "hover:bg-surface-2",
      )}
    >
      <CheckCircle
        checked={done}
        onToggle={onToggle}
        label={`${done ? "Desmarcar" : "Completar"}: ${habit.title}`}
        size={dense ? "md" : "lg"}
      />
      <button
        type="button"
        tabIndex={-1}
        onClick={onToggle}
        className="min-w-0 flex-1 text-left"
        aria-hidden
      >
        <p
          className={cn(
            "truncate text-sm font-medium transition-colors duration-300",
            done ? "text-fg-subtle line-through decoration-fg-subtle/60" : "text-fg",
          )}
        >
          {habit.title}
        </p>
        <p className="mt-0.5 flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-xs text-fg-muted">
          {habit.minutes > 0 && (
            <span className="inline-flex items-center gap-1">
              <Clock className="size-3" />
              {formatMinutes(habit.minutes)}
            </span>
          )}
          {goal && <span className="truncate max-w-48">{goal.title}</span>}
          {showFrequency && <span>{frequencyLabel(habit.frequency)}</span>}
          {!dense && <span className="hidden sm:inline">{DIFFICULTIES[habit.difficulty].label}</span>}
        </p>
      </button>
      {streak !== undefined && streak > 1 && (
        <span
          className="inline-flex items-center gap-0.5 rounded-md px-1.5 py-0.5 text-xs font-medium text-fg-muted tabular"
          title={`Racha de ${streak}`}
        >
          <Flame className={cn("size-3.5", streak >= 7 ? "text-warning" : "text-fg-subtle")} />
          {streak}
        </span>
      )}
      {actions}
    </div>
  );
}

export function GoalLink({ goal, className }: { goal: Goal; className?: string }) {
  return (
    <Link href={`/goals/${goal.id}`} className={cn("hover:text-fg hover:underline", className)}>
      {goal.title}
    </Link>
  );
}
