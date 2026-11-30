"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogFooter } from "@/components/ui/dialog";
import { Field, Input, Select, Textarea } from "@/components/ui/input";
import { Segmented } from "@/components/ui/segmented";
import { CATEGORIES, CATEGORY_ORDER, LEVELS, PRIORITIES } from "@/lib/constants";
import { useStore, type GoalFormValues } from "@/lib/store";
import type { Goal, Level, Priority } from "@/lib/types";

export function GoalFormDialog({
  goal,
  open,
  onOpenChange,
}: {
  goal: Goal;
  open: boolean;
  onOpenChange: (o: boolean) => void;
}) {
  const updateGoal = useStore((s) => s.updateGoal);
  const [v, setV] = useState<GoalFormValues>({
    title: goal.title,
    description: goal.description,
    category: goal.category,
    startDate: goal.startDate,
    deadline: goal.deadline,
    priority: goal.priority,
    motivation: goal.motivation,
    outcome: goal.outcome,
    dailyMinutes: goal.dailyMinutes,
    level: goal.level,
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const set = <K extends keyof GoalFormValues>(k: K, val: GoalFormValues[K]) => {
    setV((p) => ({ ...p, [k]: val }));
    setErrors((e) => ({ ...e, [k]: "" }));
  };

  const submit = () => {
    const e: Record<string, string> = {};
    if (v.title.trim().length < 3) e.title = "Al menos 3 caracteres.";
    if (!v.startDate) e.startDate = "Indica la fecha de inicio.";
    if (v.deadline && v.deadline <= v.startDate) e.deadline = "Debe ser posterior a la fecha de inicio.";
    if (!Number.isFinite(v.dailyMinutes) || v.dailyMinutes < 5) e.dailyMinutes = "Mínimo 5 minutos.";
    setErrors(e);
    if (Object.keys(e).length) return;
    updateGoal(goal.id, { ...v, title: v.title.trim(), description: v.description.trim() });
    toast.success("Objetivo actualizado");
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent title="Editar objetivo" size="lg">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            submit();
          }}
          className="space-y-4"
        >
          <Field label="Nombre del objetivo" htmlFor="eg-title" error={errors.title}>
            <Input id="eg-title" value={v.title} maxLength={120} aria-invalid={!!errors.title} onChange={(e) => set("title", e.target.value)} />
          </Field>
          <Field label="Descripción" htmlFor="eg-desc" optional>
            <Textarea id="eg-desc" rows={2} value={v.description} onChange={(e) => set("description", e.target.value)} />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Categoría" htmlFor="eg-cat">
              <Select id="eg-cat" value={v.category} onChange={(e) => set("category", e.target.value as Goal["category"])}>
                {CATEGORY_ORDER.map((c) => (
                  <option key={c} value={c}>
                    {CATEGORIES[c].label}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Prioridad">
              <Segmented<Priority>
                ariaLabel="Prioridad"
                value={v.priority}
                onChange={(p) => set("priority", p)}
                className="w-full"
                options={(["low", "medium", "high"] as Priority[]).map((p) => ({ value: p, label: PRIORITIES[p].label }))}
              />
            </Field>
            <Field label="Fecha de inicio" htmlFor="eg-start" error={errors.startDate}>
              <Input id="eg-start" type="date" value={v.startDate} onChange={(e) => set("startDate", e.target.value)} />
            </Field>
            <Field label="Fecha límite" htmlFor="eg-dl" optional error={errors.deadline}>
              <Input
                id="eg-dl"
                type="date"
                value={v.deadline ?? ""}
                aria-invalid={!!errors.deadline}
                onChange={(e) => set("deadline", e.target.value || null)}
              />
            </Field>
            <Field label="Minutos al día" htmlFor="eg-min" error={errors.dailyMinutes}>
              <Input
                id="eg-min"
                type="number"
                min={5}
                max={480}
                value={Number.isFinite(v.dailyMinutes) ? v.dailyMinutes : ""}
                onChange={(e) => set("dailyMinutes", parseInt(e.target.value, 10))}
              />
            </Field>
            <Field label="Nivel actual" htmlFor="eg-level">
              <Select id="eg-level" value={v.level} onChange={(e) => set("level", e.target.value as Level)}>
                {(Object.keys(LEVELS) as Level[]).map((l) => (
                  <option key={l} value={l}>
                    {LEVELS[l].label}
                  </option>
                ))}
              </Select>
            </Field>
          </div>
          <Field label="Motivación personal" htmlFor="eg-mot" optional>
            <Textarea id="eg-mot" rows={2} value={v.motivation} onChange={(e) => set("motivation", e.target.value)} />
          </Field>
          <Field label="Resultado concreto" htmlFor="eg-out" optional>
            <Input id="eg-out" value={v.outcome} onChange={(e) => set("outcome", e.target.value)} />
          </Field>
          <DialogFooter>
            <Button variant="outline" onClick={() => onOpenChange(false)}>
              Cancelar
            </Button>
            <Button type="submit">Guardar cambios</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
