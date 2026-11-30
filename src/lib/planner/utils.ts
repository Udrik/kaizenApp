import type { PlanDraft, PlanPhaseDraft } from "../types";

export function roundMinutes(m: number) {
  if (m <= 0) return 0;
  if (m <= 3) return Math.max(1, Math.round(m));
  if (m < 12) return Math.round(m);
  return Math.round(m / 5) * 5;
}

/** Minutos medios por día de una fase (sólo hábitos con duración). */
export function dailyLoad(phase: Pick<PlanPhaseDraft, "habits">): number {
  return phase.habits.reduce((acc, h) => {
    const perWeek = h.frequency.type === "daily" ? 7 : h.frequency.type === "weekdays" ? 5 : h.frequency.days.length;
    return acc + (h.minutes * perWeek) / 7;
  }, 0);
}

/** Ajusta la duración de los hábitos con tiempo (p. ej. ×0.75 para suavizar). */
export function scalePlan(plan: PlanDraft, factor: number): PlanDraft {
  return {
    ...plan,
    phases: plan.phases.map((p) => ({
      ...p,
      habits: p.habits.map((h) => {
        if (h.minutes <= 0) return h;
        const to = Math.max(1, roundMinutes(h.minutes * factor));
        return {
          ...h,
          minutes: to,
          title: h.title.replace(new RegExp(`\\b${h.minutes}\\s*min\\b`), `${to} min`),
        };
      }),
    })),
  };
}

/** Semanas enteras entre dos fechas ISO (mínimo 1). */
export function weeksBetween(from: string, to: string): number {
  const ms = new Date(`${to}T00:00:00`).getTime() - new Date(`${from}T00:00:00`).getTime();
  return Math.max(1, Math.round(ms / (7 * 24 * 3600 * 1000)));
}
