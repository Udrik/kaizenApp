"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogFooter } from "@/components/ui/dialog";
import { Field, Select } from "@/components/ui/input";
import { useStore } from "@/lib/store";
import type { Habit } from "@/lib/types";
import { HabitFields, validateHabit, type HabitFieldValues } from "./habit-fields";

/** Crear o editar un hábito real (persistido). */
export function HabitFormDialog({
  habit,
  open,
  onOpenChange,
  defaultGoalId = null,
}: {
  habit?: Habit | null;
  open: boolean;
  onOpenChange: (o: boolean) => void;
  defaultGoalId?: string | null;
}) {
  const goals = useStore((s) => s.goals);
  const phases = useStore((s) => s.phases);
  const createHabit = useStore((s) => s.createHabit);
  const updateHabit = useStore((s) => s.updateHabit);
  const [value, setValue] = useState<HabitFieldValues>(
    habit
      ? { title: habit.title, description: habit.description, minutes: habit.minutes, frequency: habit.frequency, difficulty: habit.difficulty }
      : { title: "", description: "", minutes: 10, frequency: { type: "daily", days: [] }, difficulty: 1 },
  );
  const [goalId, setGoalId] = useState<string | null>(habit?.goalId ?? defaultGoalId);
  const [touched, setTouched] = useState(false);
  const errors = touched ? validateHabit(value) : {};
  const activeGoals = goals.filter((g) => g.status === "active" || g.id === habit?.goalId);

  const submit = () => {
    setTouched(true);
    if (Object.keys(validateHabit(value)).length) return;
    if (habit) {
      // Al cambiar de objetivo, el hábito deja de pertenecer a una fase concreta.
      const phaseId = goalId === habit.goalId ? habit.phaseId : null;
      updateHabit(habit.id, { ...value, goalId, phaseId });
      toast.success("Hábito actualizado");
    } else {
      // Un hábito nuevo se asocia a la fase en curso del objetivo, si la hay.
      const active = goalId ? phases.find((p) => p.goalId === goalId && p.status === "active") : null;
      createHabit({ ...value, goalId, phaseId: active?.id ?? null, carryOver: true });
      toast.success("Hábito creado", { description: "Ya aparece en tu lista." });
    }
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent title={habit ? "Editar hábito" : "Nuevo hábito"} description="Pequeño, concreto y fácil de empezar.">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            submit();
          }}
        >
          <div className="space-y-4">
            <HabitFields value={value} onChange={setValue} errors={errors} />
            <Field label="Objetivo" htmlFor="habit-goal" optional>
              <Select id="habit-goal" value={goalId ?? ""} onChange={(e) => setGoalId(e.target.value || null)}>
                <option value="">Sin objetivo (hábito suelto)</option>
                {activeGoals.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.title}
                  </option>
                ))}
              </Select>
            </Field>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => onOpenChange(false)}>
              Cancelar
            </Button>
            <Button type="submit">{habit ? "Guardar" : "Crear hábito"}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
