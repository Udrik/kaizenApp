"use client";

import {
  ArrowDownRight,
  ArrowUpRight,
  Check,
  ChevronLeft,
  ChevronRight,
  Equal,
  Flag,
  NotebookPen,
  Save,
  Trash2,
} from "lucide-react";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { PageHeader } from "@/components/layout/page-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { ConfirmDialog } from "@/components/ui/dialog";
import { Field, Textarea } from "@/components/ui/input";
import { ProgressBar } from "@/components/ui/progress";
import { addDaysISO, fmt, tsToDate, weekStartISO, weekdayOf } from "@/lib/dates";
import { useStatsCtx, useToday } from "@/lib/hooks";
import { frequencyLabel, habitAdherence, weekRange, weekStat } from "@/lib/stats";
import { useStore } from "@/lib/store";
import type { Frequency, Habit } from "@/lib/types";
import { cn, formatMinutes, pct } from "@/lib/utils";

const RATINGS = [
  { v: 1, label: "Muy difícil" },
  { v: 2, label: "Difícil" },
  { v: 3, label: "Normal" },
  { v: 4, label: "Buena" },
  { v: 5, label: "Excelente" },
];

interface Suggestion {
  kind: "smaller" | "bigger" | "keep";
  text: string;
  patch?: { minutes?: number; frequency?: Frequency; title?: string };
  note?: string;
}

function retitle(title: string, from: number, to: number) {
  return title.replace(new RegExp(`\\b${from}\\s*min\\b`), `${to} min`);
}

/** Reglas Kaizen de ajuste: reducir lo que cuesta, subir poco a poco lo que ya es automático. */
function suggest(h: Habit, rate: number, scheduled: number): Suggestion {
  if (scheduled >= 2 && rate < 0.5) {
    if (h.minutes > 5) {
      const to = Math.max(2, Math.round(h.minutes * 0.6));
      return {
        kind: "smaller",
        text: `Hazlo más pequeño: ${formatMinutes(h.minutes)} → ${formatMinutes(to)}`,
        patch: { minutes: to, title: retitle(h.title, h.minutes, to) },
        note: `Ajuste Kaizen: «${h.title}» pasa a ${formatMinutes(to)}`,
      };
    }
    if (h.frequency.type === "daily") {
      return {
        kind: "smaller",
        text: "Reduce la frecuencia: de cada día a lunes-viernes",
        patch: { frequency: { type: "weekdays", days: [] } },
        note: `Ajuste Kaizen: «${h.title}» pasa a lunes-viernes`,
      };
    }
    if (h.frequency.type === "weekdays") {
      return {
        kind: "smaller",
        text: "Reduce la frecuencia: lunes, miércoles y viernes",
        patch: { frequency: { type: "custom", days: [1, 3, 5] } },
        note: `Ajuste Kaizen: «${h.title}» pasa a 3 días por semana`,
      };
    }
    return { kind: "keep", text: "Ya es pequeño: busca un momento fijo del día para hacerlo" };
  }
  if (scheduled >= 3 && rate >= 0.9 && h.minutes >= 3) {
    const to = h.minutes + Math.max(2, Math.round(h.minutes * 0.15));
    return {
      kind: "bigger",
      text: `Sube un poco: ${formatMinutes(h.minutes)} → ${formatMinutes(to)}`,
      patch: { minutes: to, title: retitle(h.title, h.minutes, to) },
      note: `Ajuste Kaizen: «${h.title}» sube a ${formatMinutes(to)}`,
    };
  }
  return { kind: "keep", text: "Mantén el ritmo" };
}

export default function ReviewPage() {
  const ctx = useStatsCtx();
  const today = useToday();
  const reviews = useStore((s) => s.reviews);
  const events = useStore((s) => s.events);
  const saveReview = useStore((s) => s.saveReview);
  const deleteReview = useStore((s) => s.deleteReview);
  const updateHabit = useStore((s) => s.updateHabit);

  const currentWeek = weekStartISO(today);
  const [week, setWeek] = useState(() => {
    // Lunes o martes sin revisar la semana anterior → proponer la anterior.
    const prev = addDaysISO(currentWeek, -7);
    const wd = weekdayOf(today);
    return (wd === 1 || wd === 2) && !useStore.getState().reviews.some((r) => r.weekStart === prev) ? prev : currentWeek;
  });
  const existing = reviews.find((r) => r.weekStart === week);
  const formFrom = (r: typeof existing) =>
    r
      ? { wins: r.wins, difficulties: r.difficulties, improvements: r.improvements, nextChanges: r.nextChanges, rating: r.rating }
      : { wins: "", difficulties: "", improvements: "", nextChanges: "", rating: 3 };
  const [form, setForm] = useState(() => formFrom(existing));
  const [applied, setApplied] = useState<string[]>([]);
  const [confirmDelete, setConfirmDelete] = useState(false);
  // Al cambiar de semana (o crear/borrar su revisión) se recarga el formulario.
  const formKey = `${week}:${existing?.id ?? "new"}`;
  const [loadedKey, setLoadedKey] = useState(formKey);
  if (loadedKey !== formKey) {
    setLoadedKey(formKey);
    setForm(formFrom(existing));
    setApplied([]);
  }

  const data = useMemo(() => {
    const { from, to, end } = weekRange(week, today);
    const stat = weekStat(ctx, week, today);
    const prev = weekStat(ctx, addDaysISO(week, -7), today);
    const delta = prev.scheduled ? Math.round((stat.rate - prev.rate) * 100) : null;
    const habits = ctx.data.habits
      .map((h) => {
        const a = habitAdherence(h, ctx, from, to);
        return { habit: h, ...a, goal: h.goalId ? ctx.goals.get(h.goalId) : null };
      })
      .filter((x) => x.scheduled > 0)
      .sort((a, b) => a.rate - b.rate);
    const achievements = events.filter((e) => {
      const d = tsToDate(e.createdAt);
      return d >= from && d <= end && ["milestone_completed", "phase_completed", "action_completed", "goal_completed"].includes(e.kind);
    });
    return { from, to, end, stat, prev, delta, habits, achievements };
  }, [ctx, week, today, events]);

  const isCurrent = week === currentWeek;
  const canSave = Object.values(form).some((v) => typeof v === "string" && v.trim().length > 0);

  const save = () => {
    saveReview({
      weekStart: week,
      ...form,
      completionRate: data.stat.rate,
      completed: data.stat.done,
      scheduled: data.stat.scheduled,
    });
    toast.success(existing ? "Revisión actualizada" : "Revisión guardada", {
      description: "Mejora continua: una pequeña mejora cada semana.",
    });
  };

  return (
    <div>
      <PageHeader
        title="Revisión semanal"
        description="Unos minutos para mirar atrás, aprender y decidir el siguiente pequeño cambio."
        actions={
          <div className="flex items-center gap-1 rounded-lg border border-border bg-surface p-0.5">
            <Button variant="ghost" size="icon-sm" aria-label="Semana anterior" onClick={() => setWeek(addDaysISO(week, -7))}>
              <ChevronLeft />
            </Button>
            <span className="min-w-44 text-center text-[13px] font-medium tabular" aria-live="polite">
              {fmt(data.from, "d MMM")} – {fmt(data.end, "d MMM yyyy")}
            </span>
            <Button variant="ghost" size="icon-sm" aria-label="Semana siguiente" disabled={isCurrent} onClick={() => setWeek(addDaysISO(week, 7))}>
              <ChevronRight />
            </Button>
          </div>
        }
      />

      <div className="grid gap-6 lg:grid-cols-[1fr_380px]">
        <div className="space-y-6">
          {/* 1. Qué ha pasado */}
          <Card>
            <CardHeader>
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wider text-fg-subtle">1 · Tu semana en datos</p>
                <CardTitle className="mt-1">{isCurrent ? "Esta semana (en curso)" : "Resumen de la semana"}</CardTitle>
              </div>
              {existing && <Badge variant="accent"><Check /> Revisada</Badge>}
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
                <div>
                  <p className="text-xs text-fg-muted">Cumplimiento</p>
                  <p className="mt-1 text-2xl font-semibold tabular">{data.stat.scheduled ? `${Math.round(data.stat.rate * 100)}%` : "—"}</p>
                </div>
                <div>
                  <p className="text-xs text-fg-muted">Hábitos</p>
                  <p className="mt-1 text-2xl font-semibold tabular">
                    {data.stat.done}
                    <span className="text-base font-normal text-fg-muted">/{data.stat.scheduled}</span>
                  </p>
                </div>
                <div>
                  <p className="text-xs text-fg-muted">vs. semana anterior</p>
                  <p
                    className={cn(
                      "mt-1 flex items-center gap-1 text-2xl font-semibold tabular",
                      data.delta === null ? "text-fg-muted" : data.delta > 0 ? "text-accent" : data.delta < 0 ? "text-fg-muted" : "",
                    )}
                  >
                    {data.delta === null ? "—" : (
                      <>
                        {data.delta > 0 ? <ArrowUpRight className="size-5" /> : data.delta < 0 ? <ArrowDownRight className="size-5" /> : <Equal className="size-5" />}
                        {data.delta > 0 ? "+" : ""}
                        {data.delta}
                      </>
                    )}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-fg-muted">Logros</p>
                  <p className="mt-1 text-2xl font-semibold tabular">{data.achievements.length}</p>
                </div>
              </div>
              {data.achievements.length > 0 && (
                <ul className="mt-5 space-y-1.5 border-t border-border pt-4">
                  {data.achievements.map((e) => (
                    <li key={e.id} className="flex items-start gap-2 text-[13px]">
                      <Flag className="mt-0.5 size-3.5 shrink-0 text-accent" /> {e.title}
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>

          {/* 2. Ajustes */}
          <Card>
            <CardHeader>
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wider text-fg-subtle">2 · Ajusta tus hábitos</p>
                <CardTitle className="mt-1">Pequeños cambios para la próxima semana</CardTitle>
                <CardDescription>
                  Sugerencias basadas en tu cumplimiento: reducir lo que cuesta y subir poco a poco lo que ya es automático. Tú decides.
                </CardDescription>
              </div>
            </CardHeader>
            <CardContent className="pt-3">
              {data.habits.length === 0 ? (
                <p className="py-4 text-sm text-fg-muted">No hubo hábitos programados esta semana.</p>
              ) : (
                <ul className="divide-y divide-border">
                  {data.habits.map(({ habit, done, scheduled, rate, goal }) => {
                    const sug = suggest(habit, rate, scheduled);
                    const isApplied = applied.includes(habit.id);
                    return (
                      <li key={habit.id} className="flex flex-col gap-2 py-3 sm:flex-row sm:items-center sm:gap-4">
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-medium">{habit.title}</p>
                          <p className="truncate text-xs text-fg-muted">
                            {goal ? `${goal.title} · ` : ""}
                            {frequencyLabel(habit.frequency)}
                          </p>
                          <div className="mt-1.5 flex items-center gap-2">
                            <ProgressBar value={rate * 100} size="sm" className="max-w-40" label={`Cumplimiento de ${habit.title}`} />
                            <span className="text-xs text-fg-muted tabular">
                              {done}/{scheduled} · {pct(done, scheduled)}%
                            </span>
                          </div>
                        </div>
                        <div className="flex items-center gap-2 sm:w-64 sm:justify-end">
                          <span
                            className={cn(
                              "flex-1 text-xs sm:text-right",
                              sug.kind === "smaller" ? "text-warning-fg" : sug.kind === "bigger" ? "text-accent" : "text-fg-muted",
                            )}
                          >
                            {sug.text}
                          </span>
                          {sug.patch && !habit.archivedAt && (
                            <Button
                              size="sm"
                              variant={isApplied ? "ghost" : "outline"}
                              disabled={isApplied}
                              onClick={() => {
                                updateHabit(habit.id, sug.patch!, sug.note);
                                setApplied((a) => [...a, habit.id]);
                                toast.success("Ajuste aplicado", { description: sug.note });
                              }}
                            >
                              {isApplied ? <><Check /> Aplicado</> : "Aplicar"}
                            </Button>
                          )}
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </CardContent>
          </Card>
        </div>

        {/* 3. Reflexión */}
        <div className="space-y-6">
          <Card className="lg:sticky lg:top-8">
            <CardHeader>
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wider text-fg-subtle">3 · Reflexiona</p>
                <CardTitle className="mt-1">¿Qué has aprendido?</CardTitle>
              </div>
            </CardHeader>
            <CardContent>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (canSave) save();
                }}
                className="space-y-4"
              >
                <Field label="¿Qué has conseguido?" htmlFor="r-wins">
                  <Textarea id="r-wins" rows={2} placeholder="Aunque sea pequeño: también cuenta." value={form.wins} onChange={(e) => setForm({ ...form, wins: e.target.value })} />
                </Field>
                <Field label="¿Qué dificultades has encontrado?" htmlFor="r-diff">
                  <Textarea id="r-diff" rows={2} placeholder="Momentos, excusas, imprevistos…" value={form.difficulties} onChange={(e) => setForm({ ...form, difficulties: e.target.value })} />
                </Field>
                <Field label="¿Qué puedes mejorar?" htmlFor="r-imp">
                  <Textarea id="r-imp" rows={2} placeholder="Sin juzgarte: ¿qué harías distinto?" value={form.improvements} onChange={(e) => setForm({ ...form, improvements: e.target.value })} />
                </Field>
                <Field label="Un pequeño cambio para la próxima semana" htmlFor="r-next" hint="Uno solo, concreto. Kaizen es mejorar un 1 %.">
                  <Textarea id="r-next" rows={2} placeholder="p. ej. Leer justo después de cenar, no antes de dormir" value={form.nextChanges} onChange={(e) => setForm({ ...form, nextChanges: e.target.value })} />
                </Field>
                <fieldset>
                  <legend className="text-[13px] font-medium">¿Cómo ha ido la semana?</legend>
                  <div className="mt-2 grid grid-cols-5 gap-1.5" role="radiogroup" aria-label="Valoración">
                    {RATINGS.map((r) => (
                      <button
                        key={r.v}
                        type="button"
                        role="radio"
                        aria-checked={form.rating === r.v}
                        aria-label={r.label}
                        title={r.label}
                        onClick={() => setForm({ ...form, rating: r.v })}
                        className={cn(
                          "flex h-10 items-center justify-center rounded-lg border text-sm font-semibold tabular transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                          form.rating === r.v ? "border-accent bg-accent text-accent-fg" : "border-border hover:border-border-strong",
                        )}
                      >
                        {r.v}
                      </button>
                    ))}
                  </div>
                  <p className="mt-1.5 text-xs text-fg-muted">{RATINGS[form.rating - 1].label}</p>
                </fieldset>
                <div className="flex gap-2 pt-1">
                  <Button type="submit" className="flex-1" disabled={!canSave}>
                    <Save /> {existing ? "Actualizar revisión" : "Guardar revisión"}
                  </Button>
                  {existing && (
                    <Button variant="outline" size="icon" aria-label="Eliminar revisión" onClick={() => setConfirmDelete(true)}>
                      <Trash2 />
                    </Button>
                  )}
                </div>
              </form>
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Historial */}
      <section className="mt-8" aria-labelledby="past-reviews">
        <h2 id="past-reviews" className="mb-3 text-[15px] font-semibold tracking-tight">
          Revisiones anteriores
        </h2>
        {reviews.length === 0 ? (
          <Card className="flex items-center gap-3 p-5 text-sm text-fg-muted">
            <NotebookPen className="size-4 shrink-0" />
            Tu primera revisión aparecerá aquí. Revisar cada semana es lo que hace que el sistema evolucione contigo.
          </Card>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {reviews.map((r) => (
              <button
                key={r.id}
                type="button"
                onClick={() => {
                  setWeek(r.weekStart);
                  window.scrollTo({ top: 0, behavior: "smooth" });
                }}
                className={cn(
                  "rounded-xl border bg-surface p-4 text-left shadow-xs transition-colors hover:border-border-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                  r.weekStart === week ? "border-accent" : "border-border",
                )}
              >
                <div className="flex items-center justify-between">
                  <p className="text-[13px] font-medium">Semana del {fmt(r.weekStart, "d 'de' MMMM")}</p>
                  <span className="text-xs text-fg-muted tabular">{Math.round(r.completionRate * 100)}%</span>
                </div>
                <p className="mt-0.5 text-xs text-fg-muted">Valoración: {RATINGS[r.rating - 1]?.label}</p>
                {(r.nextChanges || r.wins) && (
                  <p className="mt-2 line-clamp-2 text-[13px] text-fg">
                    {r.nextChanges ? <><span className="text-fg-muted">Cambio: </span>{r.nextChanges}</> : r.wins}
                  </p>
                )}
              </button>
            ))}
          </div>
        )}
      </section>

      <ConfirmDialog
        open={confirmDelete}
        onOpenChange={setConfirmDelete}
        destructive
        title="¿Eliminar esta revisión?"
        description="Se borrará lo que escribiste para esta semana."
        confirmLabel="Eliminar"
        onConfirm={() => {
          if (existing) deleteReview(existing.id);
          toast("Revisión eliminada");
        }}
      />
    </div>
  );
}
