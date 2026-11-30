"use client";

import { DIFFICULTIES, WEEKDAYS_LABEL, WEEKDAYS_SHORT, WEEK_ORDER } from "@/lib/constants";
import type { Difficulty, Frequency, FrequencyType } from "@/lib/types";
import { cn } from "@/lib/utils";
import { Field, Input, Textarea } from "@/components/ui/input";
import { Segmented } from "@/components/ui/segmented";

export interface HabitFieldValues {
  title: string;
  description: string;
  minutes: number;
  frequency: Frequency;
  difficulty: Difficulty;
}

export function validateHabit(v: HabitFieldValues) {
  const errors: Partial<Record<keyof HabitFieldValues, string>> = {};
  if (v.title.trim().length < 2) errors.title = "Escribe un nombre concreto para el hábito.";
  if (!Number.isFinite(v.minutes) || v.minutes < 0 || v.minutes > 480) errors.minutes = "Entre 0 y 480 minutos.";
  if (v.frequency.type === "custom" && v.frequency.days.length === 0) errors.frequency = "Elige al menos un día.";
  return errors;
}

export function FrequencyPicker({ value, onChange }: { value: Frequency; onChange: (f: Frequency) => void }) {
  return (
    <div className="space-y-2.5">
      <Segmented<FrequencyType>
        ariaLabel="Frecuencia"
        value={value.type}
        onChange={(type) =>
          onChange({ type, days: type === "custom" ? (value.days.length ? value.days : [1, 3, 5]) : [] })
        }
        options={[
          { value: "daily", label: "Cada día" },
          { value: "weekdays", label: "L a V" },
          { value: "custom", label: "Días concretos" },
        ]}
        className="w-full"
      />
      {value.type === "custom" && (
        <div className="flex gap-1.5" role="group" aria-label="Días de la semana">
          {WEEK_ORDER.map((d) => {
            const on = value.days.includes(d);
            return (
              <button
                key={d}
                type="button"
                aria-pressed={on}
                aria-label={WEEKDAYS_LABEL[d]}
                onClick={() =>
                  onChange({
                    type: "custom",
                    days: on ? value.days.filter((x) => x !== d) : [...value.days, d].sort(),
                  })
                }
                className={cn(
                  "flex size-9 flex-1 items-center justify-center rounded-lg border text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                  on ? "border-accent bg-accent text-accent-fg" : "border-border bg-surface text-fg-muted hover:border-border-strong",
                )}
              >
                {WEEKDAYS_SHORT[d]}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

export function HabitFields({
  value,
  onChange,
  errors = {},
  idPrefix = "habit",
}: {
  value: HabitFieldValues;
  onChange: (v: HabitFieldValues) => void;
  errors?: Partial<Record<keyof HabitFieldValues, string>>;
  idPrefix?: string;
}) {
  const set = <K extends keyof HabitFieldValues>(k: K, v: HabitFieldValues[K]) => onChange({ ...value, [k]: v });
  return (
    <div className="space-y-4">
      <Field label="Nombre" htmlFor={`${idPrefix}-title`} error={errors.title} hint="Específico y medible: «Leer 10 páginas», no «leer más».">
        <Input
          id={`${idPrefix}-title`}
          value={value.title}
          aria-invalid={!!errors.title}
          onChange={(e) => set("title", e.target.value)}
          placeholder="p. ej. Escuchar 10 min de inglés"
          maxLength={120}
        />
      </Field>
      <Field label="Descripción breve" htmlFor={`${idPrefix}-desc`} optional>
        <Textarea
          id={`${idPrefix}-desc`}
          value={value.description}
          onChange={(e) => set("description", e.target.value)}
          placeholder="Cómo hacerlo para que cueste poco empezar"
          rows={2}
          maxLength={300}
        />
      </Field>
      <div className="grid gap-4 sm:grid-cols-[140px_1fr]">
        <Field label="Minutos" htmlFor={`${idPrefix}-min`} error={errors.minutes} hint="0 = sin duración fija">
          <Input
            id={`${idPrefix}-min`}
            type="number"
            inputMode="numeric"
            min={0}
            max={480}
            value={Number.isFinite(value.minutes) ? value.minutes : ""}
            aria-invalid={!!errors.minutes}
            onChange={(e) => set("minutes", e.target.value === "" ? NaN : parseInt(e.target.value, 10))}
          />
        </Field>
        <Field label="Dificultad">
          <Segmented<Difficulty>
            ariaLabel="Dificultad"
            value={value.difficulty}
            onChange={(d) => set("difficulty", d)}
            options={([1, 2, 3] as Difficulty[]).map((d) => ({ value: d, label: DIFFICULTIES[d].label }))}
            className="w-full"
          />
        </Field>
      </div>
      <Field label="Frecuencia" error={errors.frequency}>
        <FrequencyPicker value={value.frequency} onChange={(f) => set("frequency", f)} />
      </Field>
    </div>
  );
}
