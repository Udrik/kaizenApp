"use client";

import { CheckSquare, Clock, Flag, Lock, Repeat } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { ProgressBar } from "@/components/ui/progress";
import { frequencyLabel } from "@/lib/stats";
import { useStore, type DataSnapshot } from "@/lib/store";
import type { Action, Habit, ID, Milestone, Phase, PlanDraft } from "@/lib/types";
import { cn, formatMinutes, pct } from "@/lib/utils";
import { CheckCircle } from "@/components/habits/habit-item";

/** Convierte el plan guardado en un borrador editable (conserva ids). */
export function goalToDraft(goalId: ID, s: Pick<DataSnapshot, "phases" | "milestones" | "actions" | "habits" | "goals">): PlanDraft {
  const goal = s.goals.find((g) => g.id === goalId);
  const phases = s.phases.filter((p) => p.goalId === goalId).sort((a, b) => a.order - b.order);
  return {
    summary: "",
    source: goal?.planSource ?? "manual",
    phases: phases.map((p) => ({
      key: p.id,
      id: p.id,
      title: p.title,
      description: p.description,
      durationWeeks: p.durationWeeks,
      milestones: s.milestones
        .filter((m) => m.phaseId === p.id)
        .sort((a, b) => a.order - b.order)
        .map((m) => ({ key: m.id, id: m.id, title: m.title, description: m.description })),
      actions: s.actions
        .filter((a) => a.phaseId === p.id)
        .sort((a, b) => a.order - b.order)
        .map((a) => ({ key: a.id, id: a.id, title: a.title })),
      habits: s.habits
        .filter((h) => h.phaseId === p.id && !h.archivedAt)
        .sort((a, b) => a.order - b.order)
        .map((h) => ({
          key: h.id,
          id: h.id,
          title: h.title,
          description: h.description,
          minutes: h.minutes,
          frequency: h.frequency,
          difficulty: h.difficulty,
        })),
    })),
  };
}

export function phaseItemsProgress(phaseId: ID, milestones: Milestone[], actions: Action[]) {
  const items = [...milestones.filter((m) => m.phaseId === phaseId), ...actions.filter((a) => a.phaseId === phaseId)];
  const done = items.filter((i) => i.completedAt).length;
  return { done, total: items.length, pct: pct(done, items.length) };
}

function CheckItem({
  icon: Icon,
  title,
  description,
  done,
  disabled,
  onToggle,
}: {
  icon: typeof Flag;
  title: string;
  description?: string;
  done: boolean;
  disabled?: boolean;
  onToggle: () => void;
}) {
  return (
    <li className="flex items-start gap-3 py-1.5">
      {disabled ? (
        <Icon className="mt-0.5 size-4 shrink-0 text-fg-subtle" />
      ) : (
        <CheckCircle size="sm" checked={done} onToggle={onToggle} label={`${done ? "Desmarcar" : "Marcar"}: ${title}`} />
      )}
      <div className="min-w-0">
        <p className={cn("text-sm leading-snug", done ? "text-fg-subtle line-through" : "text-fg")}>{title}</p>
        {description && <p className="mt-0.5 text-xs text-fg-muted">{description}</p>}
      </div>
    </li>
  );
}

export function PhaseItems({ phase, interactive }: { phase: Phase; interactive: boolean }) {
  const milestones = useStore((s) => s.milestones);
  const actions = useStore((s) => s.actions);
  const toggleMilestone = useStore((s) => s.toggleMilestone);
  const toggleAction = useStore((s) => s.toggleAction);
  const ms = milestones.filter((m) => m.phaseId === phase.id).sort((a, b) => a.order - b.order);
  const ac = actions.filter((a) => a.phaseId === phase.id).sort((a, b) => a.order - b.order);
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <div>
        <p className="mb-1 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-fg-subtle">
          <Flag className="size-3.5" /> Hitos
        </p>
        {ms.length === 0 ? (
          <p className="py-1.5 text-sm text-fg-subtle">Sin hitos</p>
        ) : (
          <ul>
            {ms.map((m) => (
              <CheckItem
                key={m.id}
                icon={Flag}
                title={m.title}
                description={m.description}
                done={!!m.completedAt}
                disabled={!interactive}
                onToggle={() => toggleMilestone(m.id)}
              />
            ))}
          </ul>
        )}
      </div>
      <div>
        <p className="mb-1 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-fg-subtle">
          <CheckSquare className="size-3.5" /> Acciones
        </p>
        {ac.length === 0 ? (
          <p className="py-1.5 text-sm text-fg-subtle">Sin acciones</p>
        ) : (
          <ul>
            {ac.map((a) => (
              <CheckItem
                key={a.id}
                icon={CheckSquare}
                title={a.title}
                done={!!a.completedAt}
                disabled={!interactive}
                onToggle={() => toggleAction(a.id)}
              />
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

function HabitChips({ habits }: { habits: Habit[] }) {
  if (habits.length === 0) return <p className="py-1.5 text-sm text-fg-subtle">Sin hábitos</p>;
  return (
    <ul className="space-y-1.5">
      {habits.map((h) => (
        <li key={h.id} className="flex items-start gap-2.5">
          <Repeat className="mt-0.5 size-4 shrink-0 text-accent" />
          <div className="min-w-0">
            <p className="text-sm text-fg">{h.title}</p>
            <p className="text-xs text-fg-muted">
              <Clock className="mr-1 inline size-3" />
              {formatMinutes(h.minutes)} · {frequencyLabel(h.frequency)}
              {h.carryOver && " · se mantiene"}
            </p>
          </div>
        </li>
      ))}
    </ul>
  );
}

/** Vista jerárquica del plan guardado: objetivo → fases → hitos, hábitos, acciones. */
export function PlanView({ goalId, actionsFor }: { goalId: ID; actionsFor?: (phase: Phase) => React.ReactNode }) {
  const phases = useStore((s) => s.phases);
  const habits = useStore((s) => s.habits);
  const milestones = useStore((s) => s.milestones);
  const actions = useStore((s) => s.actions);
  const list = phases.filter((p) => p.goalId === goalId).sort((a, b) => a.order - b.order);

  return (
    <ol className="space-y-5">
      {list.map((p, i) => {
        const prog = phaseItemsProgress(p.id, milestones, actions);
        const phaseHabits = habits.filter((h) => h.phaseId === p.id && !h.archivedAt).sort((a, b) => a.order - b.order);
        return (
          <li key={p.id} className="relative pl-10 sm:pl-12">
            {i < list.length - 1 && <span className="absolute left-[15px] top-9 bottom-[-20px] w-px bg-border sm:left-[19px]" aria-hidden />}
            <span
              className={cn(
                "absolute left-0 top-1 flex size-8 items-center justify-center rounded-full border text-[13px] font-semibold tabular sm:size-10",
                p.status === "completed"
                  ? "border-accent bg-accent text-accent-fg"
                  : p.status === "active"
                    ? "border-accent bg-accent-soft text-accent-soft-fg"
                    : "border-border bg-surface text-fg-muted",
              )}
            >
              {p.status === "pending" ? <Lock className="size-3.5" /> : i + 1}
            </span>
            <div className={cn("rounded-xl border bg-surface p-4 shadow-xs sm:p-5", p.status === "active" ? "border-accent/40" : "border-border")}>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-fg-subtle">
                      Fase {i + 1} · {p.durationWeeks} sem.
                    </span>
                    {p.status === "active" && <Badge variant="accent">En curso</Badge>}
                    {p.status === "completed" && <Badge variant="accent">Completada</Badge>}
                    {p.status === "pending" && <Badge variant="outline">Próximamente</Badge>}
                  </div>
                  <h3 className="mt-1 text-[15px] font-semibold">{p.title}</h3>
                  {p.description && <p className="mt-0.5 text-[13px] text-fg-muted">{p.description}</p>}
                </div>
                {actionsFor?.(p)}
              </div>
              {prog.total > 0 && (
                <div className="mt-3 flex items-center gap-3">
                  <ProgressBar value={prog.pct} size="sm" label={`Progreso de la fase ${i + 1}`} />
                  <span className="shrink-0 text-xs text-fg-muted tabular">
                    {prog.done}/{prog.total}
                  </span>
                </div>
              )}
              <div className="mt-4 grid gap-4 border-t border-border pt-4 lg:grid-cols-3">
                <div className="lg:col-span-2">
                  <PhaseItems phase={p} interactive={p.status !== "pending"} />
                </div>
                <div>
                  <p className="mb-1.5 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-fg-subtle">
                    <Repeat className="size-3.5" /> Hábitos
                  </p>
                  <HabitChips habits={phaseHabits} />
                </div>
              </div>
            </div>
          </li>
        );
      })}
    </ol>
  );
}
