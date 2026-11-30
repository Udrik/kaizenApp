"use client";

import {
  ArrowDown,
  ArrowUp,
  CheckSquare,
  Clock,
  Feather,
  Flag,
  MoreHorizontal,
  Pencil,
  Plus,
  Repeat,
  Trash2,
  Zap,
} from "lucide-react";
import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogFooter } from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Tooltip } from "@/components/ui/tooltip";
import { DIFFICULTIES } from "@/lib/constants";
import { dailyLoad, scalePlan } from "@/lib/planner";
import { frequencyLabel } from "@/lib/stats";
import type { PlanDraft, PlanHabitDraft, PlanItemDraft, PlanPhaseDraft } from "@/lib/types";
import { cn, formatMinutes, uid } from "@/lib/utils";
import { HabitFields, validateHabit, type HabitFieldValues } from "@/components/habits/habit-fields";

/* Input en línea: parece texto hasta que se edita. */
const inlineBase =
  "w-full min-w-0 rounded-md border border-transparent bg-transparent px-1.5 py-1 -mx-1.5 text-sm text-fg outline-none transition-colors placeholder:text-fg-subtle hover:border-border focus:border-accent focus:bg-surface focus:ring-2 focus:ring-ring/30";

function InlineInput({
  value,
  onChange,
  placeholder,
  className,
  ariaLabel,
  autoFocus,
  multiline,
}: {
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  className?: string;
  ariaLabel: string;
  autoFocus?: boolean;
  multiline?: boolean;
}) {
  if (multiline) {
    return (
      <textarea
        value={value}
        rows={1}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        aria-label={ariaLabel}
        maxLength={300}
        className={cn(inlineBase, "field-sizing-content resize-none leading-snug", className)}
      />
    );
  }
  return (
    <input
      value={value}
      autoFocus={autoFocus}
      onChange={(e) => onChange(e.target.value)}
      placeholder={placeholder}
      aria-label={ariaLabel}
      maxLength={140}
      className={cn(inlineBase, className)}
    />
  );
}

function SectionLabel({ icon: Icon, children, count }: { icon: typeof Flag; children: string; count: number }) {
  return (
    <div className="mb-1 mt-3 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-fg-subtle first:mt-0">
      <Icon className="size-3.5" />
      {children}
      <span className="font-normal normal-case tracking-normal">· {count}</span>
    </div>
  );
}

function HabitDialog({
  habit,
  open,
  onOpenChange,
  onSave,
}: {
  habit: PlanHabitDraft | null;
  open: boolean;
  onOpenChange: (o: boolean) => void;
  onSave: (h: HabitFieldValues) => void;
}) {
  const [value, setValue] = useState<HabitFieldValues>(
    habit ?? { title: "", description: "", minutes: 10, frequency: { type: "daily", days: [] }, difficulty: 1 },
  );
  const [touched, setTouched] = useState(false);
  const errors = touched ? validateHabit(value) : {};
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent title={habit?.title ? "Editar hábito" : "Nuevo hábito"} description="Los hábitos pequeños se mantienen; los grandes se abandonan.">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            setTouched(true);
            if (Object.keys(validateHabit(value)).length) return;
            onSave(value);
            onOpenChange(false);
          }}
        >
          <HabitFields value={value} onChange={setValue} errors={errors} idPrefix="plan-habit" />
          <DialogFooter>
            <Button variant="outline" onClick={() => onOpenChange(false)}>
              Cancelar
            </Button>
            <Button type="submit">Guardar</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function ItemRow({
  icon: Icon,
  item,
  onChange,
  onRemove,
  kind,
  autoFocus,
}: {
  icon: typeof Flag;
  item: PlanItemDraft;
  onChange: (v: PlanItemDraft) => void;
  onRemove: () => void;
  kind: string;
  autoFocus?: boolean;
}) {
  return (
    <div className="group flex items-start gap-2.5 rounded-lg py-0.5 pl-1">
      <Icon className="mt-2 size-3.5 shrink-0 text-fg-subtle" />
      <div className="min-w-0 flex-1">
        <InlineInput
          value={item.title}
          onChange={(title) => onChange({ ...item, title })}
          ariaLabel={`Título del ${kind}`}
          placeholder={`Describe el ${kind}`}
          autoFocus={autoFocus}
        />
        {item.description !== undefined && item.description !== "" && (
          <p className="px-0 pb-1 text-xs text-fg-muted">{item.description}</p>
        )}
      </div>
      <Button
        variant="ghost"
        size="icon-sm"
        aria-label={`Eliminar ${kind}: ${item.title}`}
        onClick={onRemove}
        className="opacity-60 sm:opacity-0 sm:group-hover:opacity-100 focus-visible:opacity-100"
      >
        <Trash2 />
      </Button>
    </div>
  );
}

function HabitDraftRow({
  habit,
  onEdit,
  onRemove,
  onChange,
}: {
  habit: PlanHabitDraft;
  onEdit: () => void;
  onRemove: () => void;
  onChange: (h: PlanHabitDraft) => void;
}) {
  return (
    <div className="group flex items-start gap-2.5 rounded-lg py-1 pl-1">
      <Repeat className="mt-2 size-3.5 shrink-0 text-accent" />
      <div className="min-w-0 flex-1">
        <InlineInput value={habit.title} onChange={(title) => onChange({ ...habit, title })} ariaLabel="Nombre del hábito" />
        <div className="mt-0.5 flex flex-wrap items-center gap-1.5">
          <Badge variant="neutral">
            <Clock /> {formatMinutes(habit.minutes)}
          </Badge>
          <Badge variant="neutral">{frequencyLabel(habit.frequency)}</Badge>
          <button
            type="button"
            onClick={() => onChange({ ...habit, difficulty: ((habit.difficulty % 3) + 1) as 1 | 2 | 3 })}
            className="rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            aria-label={`Dificultad ${DIFFICULTIES[habit.difficulty].label}. Pulsa para cambiar`}
            title="Cambiar dificultad"
          >
            <Badge variant={habit.difficulty === 3 ? "warning" : habit.difficulty === 1 ? "accent" : "outline"}>
              {DIFFICULTIES[habit.difficulty].label}
            </Badge>
          </button>
        </div>
        {habit.description && <p className="mt-1 text-xs text-fg-muted">{habit.description}</p>}
      </div>
      <div className="flex opacity-60 sm:opacity-0 sm:group-hover:opacity-100 sm:group-focus-within:opacity-100">
        <Button variant="ghost" size="icon-sm" aria-label={`Editar hábito: ${habit.title}`} onClick={onEdit}>
          <Pencil />
        </Button>
        <Button variant="ghost" size="icon-sm" aria-label={`Eliminar hábito: ${habit.title}`} onClick={onRemove}>
          <Trash2 />
        </Button>
      </div>
    </div>
  );
}

function PhaseBlock({
  phase,
  index,
  total,
  status,
  onChange,
  onMove,
  onRemove,
}: {
  phase: PlanPhaseDraft;
  index: number;
  total: number;
  status?: "pending" | "active" | "completed";
  onChange: (p: PlanPhaseDraft) => void;
  onMove: (dir: -1 | 1) => void;
  onRemove: () => void;
}) {
  const [editing, setEditing] = useState<PlanHabitDraft | null>(null);
  const [habitOpen, setHabitOpen] = useState(false);
  const [focusKey, setFocusKey] = useState<string | null>(null);
  const load = Math.round(dailyLoad(phase));

  const updateList = <K extends "milestones" | "actions">(k: K, list: PlanItemDraft[]) => onChange({ ...phase, [k]: list });
  const addItem = (k: "milestones" | "actions") => {
    const key = uid();
    setFocusKey(key);
    updateList(k, [...phase[k], { key, title: "" }]);
  };

  return (
    <li className="relative pl-10 sm:pl-12">
      {/* conector vertical del árbol */}
      {index < total - 1 && <span className="absolute left-[15px] top-9 bottom-0 w-px bg-border sm:left-[19px]" aria-hidden />}
      <span
        className={cn(
          "absolute left-0 top-1 flex size-8 items-center justify-center rounded-full border text-[13px] font-semibold tabular sm:size-10",
          status === "completed"
            ? "border-accent bg-accent text-accent-fg"
            : status === "active"
              ? "border-accent bg-accent-soft text-accent-soft-fg"
              : "border-border bg-surface text-fg-muted",
        )}
      >
        {index + 1}
      </span>

      <div className="rounded-xl border border-border bg-surface p-4 shadow-xs sm:p-5">
        <div className="flex items-start gap-2">
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-fg-subtle">Fase {index + 1}</span>
              {status === "active" && <Badge variant="accent">En curso</Badge>}
              {status === "completed" && <Badge variant="accent">Completada</Badge>}
            </div>
            <InlineInput
              value={phase.title}
              onChange={(title) => onChange({ ...phase, title })}
              ariaLabel={`Título de la fase ${index + 1}`}
              className="mt-0.5 text-[15px] font-semibold"
            />
            <InlineInput
              value={phase.description}
              onChange={(description) => onChange({ ...phase, description })}
              ariaLabel={`Descripción de la fase ${index + 1}`}
              placeholder="Añade una descripción"
              multiline
              className="text-[13px] text-fg-muted"
            />
          </div>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon-sm" aria-label={`Opciones de la fase ${index + 1}`}>
                <MoreHorizontal />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent>
              <DropdownMenuItem disabled={index === 0} onSelect={() => onMove(-1)}>
                <ArrowUp /> Subir fase
              </DropdownMenuItem>
              <DropdownMenuItem disabled={index === total - 1} onSelect={() => onMove(1)}>
                <ArrowDown /> Bajar fase
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem destructive disabled={total <= 1} onSelect={onRemove}>
                <Trash2 /> Eliminar fase
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>

        <div className="mt-2 flex flex-wrap items-center gap-3 text-xs text-fg-muted">
          <label className="inline-flex items-center gap-1.5">
            Duración
            <input
              type="number"
              min={1}
              max={104}
              value={phase.durationWeeks}
              onChange={(e) => onChange({ ...phase, durationWeeks: Math.max(1, parseInt(e.target.value || "1", 10)) })}
              className="h-7 w-14 rounded-md border border-border bg-surface px-2 text-center text-xs text-fg tabular focus:border-accent focus:outline-none"
              aria-label={`Semanas de la fase ${index + 1}`}
            />
            semanas
          </label>
          <span aria-hidden className="text-border-strong">·</span>
          <Tooltip content="Media diaria de los hábitos de esta fase según su frecuencia semanal.">
            <span tabIndex={0} className="inline-flex items-center gap-1 rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
              <Clock className="size-3.5" /> ≈ {formatMinutes(load)} al día
            </span>
          </Tooltip>
        </div>

        <div className="mt-4 border-t border-border pt-3">
          <SectionLabel icon={Flag} count={phase.milestones.length}>Hitos</SectionLabel>
          {phase.milestones.map((m, i) => (
            <ItemRow
              key={m.key}
              icon={Flag}
              kind="hito"
              item={m}
              autoFocus={m.key === focusKey}
              onChange={(v) => updateList("milestones", phase.milestones.map((x, j) => (j === i ? v : x)))}
              onRemove={() => updateList("milestones", phase.milestones.filter((_, j) => j !== i))}
            />
          ))}
          <Button variant="ghost" size="sm" className="mt-0.5 h-7 px-2 text-xs" onClick={() => addItem("milestones")}>
            <Plus /> Añadir hito
          </Button>

          <SectionLabel icon={Repeat} count={phase.habits.length}>Hábitos</SectionLabel>
          {phase.habits.map((h, i) => (
            <HabitDraftRow
              key={h.key}
              habit={h}
              onChange={(v) => onChange({ ...phase, habits: phase.habits.map((x, j) => (j === i ? v : x)) })}
              onEdit={() => {
                setEditing(h);
                setHabitOpen(true);
              }}
              onRemove={() => onChange({ ...phase, habits: phase.habits.filter((_, j) => j !== i) })}
            />
          ))}
          <Button
            variant="ghost"
            size="sm"
            className="mt-0.5 h-7 px-2 text-xs"
            onClick={() => {
              setEditing(null);
              setHabitOpen(true);
            }}
          >
            <Plus /> Añadir hábito
          </Button>

          <SectionLabel icon={CheckSquare} count={phase.actions.length}>Acciones</SectionLabel>
          {phase.actions.map((a, i) => (
            <ItemRow
              key={a.key}
              icon={CheckSquare}
              kind="acción"
              item={a}
              autoFocus={a.key === focusKey}
              onChange={(v) => updateList("actions", phase.actions.map((x, j) => (j === i ? v : x)))}
              onRemove={() => updateList("actions", phase.actions.filter((_, j) => j !== i))}
            />
          ))}
          <Button variant="ghost" size="sm" className="mt-0.5 h-7 px-2 text-xs" onClick={() => addItem("actions")}>
            <Plus /> Añadir acción
          </Button>
        </div>
      </div>

      {habitOpen && (
        <HabitDialog
          key={editing?.key ?? "new"}
          habit={editing}
          open={habitOpen}
          onOpenChange={setHabitOpen}
          onSave={(v) => {
            if (editing) {
              onChange({ ...phase, habits: phase.habits.map((x) => (x.key === editing.key ? { ...x, ...v } : x)) });
            } else {
              onChange({ ...phase, habits: [...phase.habits, { key: uid(), ...v }] });
            }
          }}
        />
      )}
    </li>
  );
}

export function planIsValid(plan: PlanDraft): string | null {
  if (plan.phases.length === 0) return "El plan necesita al menos una fase.";
  for (const [i, p] of plan.phases.entries()) {
    if (!p.title.trim()) return `La fase ${i + 1} necesita un título.`;
    if ([...p.milestones, ...p.actions].some((x) => !x.title.trim())) return `Hay elementos sin título en la fase ${i + 1}.`;
    if (p.habits.some((h) => !h.title.trim())) return `Hay hábitos sin nombre en la fase ${i + 1}.`;
  }
  return null;
}

/** Limpia elementos vacíos antes de guardar. */
export function cleanPlan(plan: PlanDraft): PlanDraft {
  return {
    ...plan,
    phases: plan.phases.map((p) => ({
      ...p,
      milestones: p.milestones.filter((m) => m.title.trim()),
      actions: p.actions.filter((a) => a.title.trim()),
      habits: p.habits.filter((h) => h.title.trim()),
    })),
  };
}

export function PlanEditor({
  plan,
  onChange,
  phaseStatus,
  dailyMinutes,
}: {
  plan: PlanDraft;
  onChange: (p: PlanDraft) => void;
  phaseStatus?: Record<string, "pending" | "active" | "completed">;
  dailyMinutes?: number;
}) {
  const totalWeeks = plan.phases.reduce((a, p) => a + p.durationWeeks, 0);
  const counts = plan.phases.reduce(
    (a, p) => ({ m: a.m + p.milestones.length, h: a.h + p.habits.length, a: a.a + p.actions.length }),
    { m: 0, h: 0, a: 0 },
  );
  const firstLoad = plan.phases[0] ? Math.round(dailyLoad(plan.phases[0])) : 0;
  const setPhase = (i: number, p: PlanPhaseDraft) => onChange({ ...plan, phases: plan.phases.map((x, j) => (j === i ? p : x)) });

  return (
    <div>
      <div className="mb-5 flex flex-col gap-3 rounded-xl border border-border bg-surface-2/60 p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap gap-x-5 gap-y-1 text-[13px] text-fg-muted">
          <span>
            <strong className="font-semibold text-fg tabular">{plan.phases.length}</strong> fases
          </span>
          <span>
            <strong className="font-semibold text-fg tabular">{totalWeeks}</strong> semanas
          </span>
          <span>
            <strong className="font-semibold text-fg tabular">{counts.m}</strong> hitos
          </span>
          <span>
            <strong className="font-semibold text-fg tabular">{counts.h}</strong> hábitos
          </span>
          <span>
            <strong className="font-semibold text-fg tabular">{counts.a}</strong> acciones
          </span>
          {dailyMinutes ? (
            <span className={cn(firstLoad > dailyMinutes && "text-warning-fg")}>
              Fase 1: <strong className="font-semibold tabular">≈ {firstLoad}</strong> de {dailyMinutes} min/día
            </span>
          ) : null}
        </div>
        <div className="flex gap-2">
          <Tooltip content="Reduce un 25 % la duración de todos los hábitos">
            <Button variant="outline" size="sm" onClick={() => onChange(scalePlan(plan, 0.75))}>
              <Feather /> Más suave
            </Button>
          </Tooltip>
          <Tooltip content="Aumenta un 25 % la duración de todos los hábitos">
            <Button variant="outline" size="sm" onClick={() => onChange(scalePlan(plan, 1.25))}>
              <Zap /> Más exigente
            </Button>
          </Tooltip>
        </div>
      </div>

      <ol className="space-y-5">
        {plan.phases.map((p, i) => (
          <PhaseBlock
            key={p.key}
            phase={p}
            index={i}
            total={plan.phases.length}
            status={p.id ? phaseStatus?.[p.id] : undefined}
            onChange={(np) => setPhase(i, np)}
            onMove={(dir) => {
              const phases = [...plan.phases];
              const j = i + dir;
              [phases[i], phases[j]] = [phases[j], phases[i]];
              onChange({ ...plan, phases });
            }}
            onRemove={() => onChange({ ...plan, phases: plan.phases.filter((_, j) => j !== i) })}
          />
        ))}
      </ol>
      <div className="mt-4 pl-10 sm:pl-12">
        <Button
          variant="outline"
          className="w-full border-dashed"
          onClick={() =>
            onChange({
              ...plan,
              phases: [
                ...plan.phases,
                { key: uid(), title: `Fase ${plan.phases.length + 1}`, description: "", durationWeeks: 4, milestones: [], habits: [], actions: [] },
              ],
            })
          }
        >
          <Plus /> Añadir fase
        </Button>
      </div>
    </div>
  );
}
