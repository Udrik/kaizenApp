/**
 * Cálculos derivados. Funciones puras sobre el estado: nada aquí se almacena,
 * así las estadísticas siempre reflejan los datos reales.
 */
import {
  addDaysISO,
  diffDays,
  rangeISO,
  todayISO,
  tsToDate as rawTsToDate,
  weekStartISO,
  weekdayOf,
} from "./dates";
import type {
  Action,
  Frequency,
  Goal,
  Habit,
  HabitLog,
  ID,
  ISODate,
  Milestone,
  Phase,
} from "./types";

const tsCache = new Map<string, ISODate>();
/** tsToDate con caché: se llama miles de veces al calcular rachas. */
function tsToDate(ts: string): ISODate {
  let v = tsCache.get(ts);
  if (!v) {
    v = rawTsToDate(ts);
    if (tsCache.size > 5000) tsCache.clear();
    tsCache.set(ts, v);
  }
  return v;
}

export interface StatsData {
  goals: Goal[];
  phases: Phase[];
  habits: Habit[];
  logs: HabitLog[];
  milestones: Milestone[];
  actions: Action[];
}

export interface Ctx {
  data: StatsData;
  goals: Map<ID, Goal>;
  phases: Map<ID, Phase>;
  /** fecha -> ids de hábitos completados ese día */
  logsByDate: Map<ISODate, Set<ID>>;
  /** hábito -> fechas completadas */
  logsByHabit: Map<ID, Set<ISODate>>;
}

export function buildCtx(data: StatsData): Ctx {
  const logsByDate = new Map<ISODate, Set<ID>>();
  const logsByHabit = new Map<ID, Set<ISODate>>();
  for (const l of data.logs) {
    if (!logsByDate.has(l.date)) logsByDate.set(l.date, new Set());
    logsByDate.get(l.date)!.add(l.habitId);
    if (!logsByHabit.has(l.habitId)) logsByHabit.set(l.habitId, new Set());
    logsByHabit.get(l.habitId)!.add(l.date);
  }
  return {
    data,
    goals: new Map(data.goals.map((g) => [g.id, g])),
    phases: new Map(data.phases.map((p) => [p.id, p])),
    logsByDate,
    logsByHabit,
  };
}

export function frequencyMatches(f: Frequency, weekday: number): boolean {
  if (f.type === "daily") return true;
  if (f.type === "weekdays") return weekday >= 1 && weekday <= 5;
  return f.days.includes(weekday);
}

export function frequencyPerWeek(f: Frequency): number {
  if (f.type === "daily") return 7;
  if (f.type === "weekdays") return 5;
  return f.days.length;
}

export function frequencyLabel(f: Frequency): string {
  if (f.type === "daily") return "Cada día";
  if (f.type === "weekdays") return "Lunes a viernes";
  const names = ["dom", "lun", "mar", "mié", "jue", "vie", "sáb"];
  const ordered = [1, 2, 3, 4, 5, 6, 0].filter((d) => f.days.includes(d));
  if (ordered.length === 0) return "Sin días";
  if (ordered.length === 7) return "Cada día";
  return ordered.map((d) => names[d]).join(" · ");
}

/** ¿Estaba el hábito en vigor (sin tener en cuenta la frecuencia) en esa fecha? */
export function isHabitInForce(h: Habit, date: ISODate, ctx: Ctx): boolean {
  if (tsToDate(h.createdAt) > date) return false;
  if (h.archivedAt && tsToDate(h.archivedAt) <= date) return false;
  if (h.pausedAt && tsToDate(h.pausedAt) <= date) return false;
  if (h.goalId) {
    const g = ctx.goals.get(h.goalId);
    if (!g) return false;
    if (g.startDate > date) return false;
    if (g.status === "archived") return false;
    if (g.pausedAt && tsToDate(g.pausedAt) <= date) return false;
    if (g.completedAt && tsToDate(g.completedAt) <= date) return false;
  }
  if (h.phaseId) {
    const p = ctx.phases.get(h.phaseId);
    if (!p || !p.startedAt) return false;
    if (tsToDate(p.startedAt) > date) return false;
    if (p.completedAt && tsToDate(p.completedAt) <= date && !h.carryOver) return false;
  }
  return true;
}

export function isScheduledOn(h: Habit, date: ISODate, ctx: Ctx): boolean {
  return frequencyMatches(h.frequency, weekdayOf(date)) && isHabitInForce(h, date, ctx);
}

/** Hábito vivo hoy (para listas y gestión), independientemente del día de la semana. */
export function isHabitLive(h: Habit, ctx: Ctx, today = todayISO()): boolean {
  return isHabitInForce(h, today, ctx);
}

export function isDone(ctx: Ctx, habitId: ID, date: ISODate): boolean {
  return ctx.logsByHabit.get(habitId)?.has(date) ?? false;
}

export interface DayStat {
  date: ISODate;
  scheduled: number;
  done: number;
  rate: number;
}

export function dayStat(ctx: Ctx, date: ISODate): DayStat {
  const doneIds = ctx.logsByDate.get(date) ?? new Set<ID>();
  let scheduled = 0;
  let done = 0;
  for (const h of ctx.data.habits) {
    const sched = isScheduledOn(h, date, ctx);
    const completed = doneIds.has(h.id);
    // Un hábito completado cuenta aunque ese día no tocara: sumamos al total
    // para que el porcentaje nunca supere el 100 %.
    if (sched || completed) scheduled++;
    if (completed) done++;
  }
  return { date, scheduled, done, rate: scheduled ? done / scheduled : 0 };
}

export function dayStats(ctx: Ctx, from: ISODate, to: ISODate): DayStat[] {
  if (from > to) return [];
  return rangeISO(from, to).map((d) => dayStat(ctx, d));
}

export function sumStats(days: DayStat[]) {
  const scheduled = days.reduce((a, d) => a + d.scheduled, 0);
  const done = days.reduce((a, d) => a + d.done, 0);
  return { scheduled, done, rate: scheduled ? done / scheduled : 0 };
}

export function firstActivityDate(ctx: Ctx): ISODate | null {
  let min: ISODate | null = null;
  for (const h of ctx.data.habits) {
    const d = tsToDate(h.createdAt);
    if (!min || d < min) min = d;
  }
  for (const l of ctx.data.logs) if (!min || l.date < min) min = l.date;
  return min;
}

/**
 * Racha global: días consecutivos con al menos un hábito completado.
 * Los días sin hábitos programados no rompen la racha (descanso legítimo).
 * Hoy no rompe la racha mientras no termine.
 */
export function globalStreak(ctx: Ctx, today = todayISO()) {
  const start = firstActivityDate(ctx);
  if (!start) return { current: 0, best: 0, activeToday: false };
  const days = dayStats(ctx, start, today);
  let best = 0;
  let run = 0;
  for (const d of days) {
    if (d.done > 0) {
      run++;
      best = Math.max(best, run);
    } else if (d.scheduled > 0 && d.date !== today) {
      run = 0;
    }
  }
  return { current: run, best, activeToday: (days.at(-1)?.done ?? 0) > 0 };
}

/** Racha de un hábito: veces seguidas que se completó cuando tocaba. */
export function habitStreak(h: Habit, ctx: Ctx, today = todayISO()) {
  const start = tsToDate(h.createdAt);
  const done = ctx.logsByHabit.get(h.id) ?? new Set();
  let best = 0;
  let run = 0;
  for (const d of rangeISO(start > today ? today : start, today)) {
    const isDoneDay = done.has(d);
    if (isDoneDay) {
      run++;
      best = Math.max(best, run);
    } else if (isScheduledOn(h, d, ctx) && d !== today) {
      run = 0;
    }
  }
  return { current: run, best };
}

export function habitAdherence(h: Habit, ctx: Ctx, from: ISODate, to: ISODate) {
  const done = ctx.logsByHabit.get(h.id) ?? new Set();
  let scheduled = 0;
  let completed = 0;
  for (const d of rangeISO(from, to)) {
    const s = isScheduledOn(h, d, ctx);
    const c = done.has(d);
    if (s || c) scheduled++;
    if (c) completed++;
  }
  return { scheduled, done: completed, rate: scheduled ? completed / scheduled : 0 };
}

export function weekRange(weekStart: ISODate, today = todayISO()) {
  const end = addDaysISO(weekStart, 6);
  return { from: weekStart, to: end < today ? end : today, end };
}

export function weekStat(ctx: Ctx, weekStart: ISODate, today = todayISO()) {
  const { from, to } = weekRange(weekStart, today);
  return sumStats(dayStats(ctx, from, to));
}

/** Últimas `n` semanas (incluida la actual), de la más antigua a la más reciente. */
export function weeklySeries(ctx: Ctx, n: number, today = todayISO()) {
  const current = weekStartISO(today);
  const out: { weekStart: ISODate; scheduled: number; done: number; rate: number }[] = [];
  for (let i = n - 1; i >= 0; i--) {
    const ws = addDaysISO(current, -7 * i);
    out.push({ weekStart: ws, ...weekStat(ctx, ws, today) });
  }
  return out;
}

/* ------------------------------------------------------------------
   Objetivos
------------------------------------------------------------------- */

export interface GoalProgress {
  done: number;
  total: number;
  pct: number;
  phasesDone: number;
  phasesTotal: number;
  activePhase: Phase | null;
  phases: Phase[];
}

export function goalProgress(goalId: ID, data: Pick<StatsData, "phases" | "milestones" | "actions">): GoalProgress {
  const phases = data.phases.filter((p) => p.goalId === goalId).sort((a, b) => a.order - b.order);
  const items = [
    ...data.milestones.filter((m) => m.goalId === goalId),
    ...data.actions.filter((a) => a.goalId === goalId),
  ];
  const done = items.filter((i) => i.completedAt).length;
  const phasesDone = phases.filter((p) => p.status === "completed").length;
  // El progreso combina hitos/acciones completados y fases cerradas.
  const total = items.length;
  const itemPct = total ? done / total : 0;
  const phasePct = phases.length ? phasesDone / phases.length : 0;
  const pct = phases.length ? Math.round((itemPct * 0.7 + phasePct * 0.3) * 100) : Math.round(itemPct * 100);
  return {
    done,
    total,
    pct,
    phasesDone,
    phasesTotal: phases.length,
    activePhase: phases.find((p) => p.status === "active") ?? null,
    phases,
  };
}

export interface GoalEta {
  date: ISODate | null;
  /** días de diferencia respecto a la fecha límite (positivo = después) */
  vsDeadline: number | null;
  reason: string | null;
}

/**
 * Estimación honesta: sólo se calcula con al menos 7 días de recorrido
 * y 2 elementos completados; extrapola el ritmo real observado.
 */
export function goalEta(goal: Goal, progress: GoalProgress, today = todayISO()): GoalEta {
  if (goal.status === "completed") return { date: null, vsDeadline: null, reason: "Objetivo conseguido" };
  if (progress.total === 0) return { date: null, vsDeadline: null, reason: "Añade hitos o acciones para estimar" };
  const elapsed = diffDays(today, goal.startDate);
  if (elapsed < 7 || progress.done < 2) {
    return { date: null, vsDeadline: null, reason: "Faltan datos para estimarla" };
  }
  const remaining = progress.total - progress.done;
  if (remaining <= 0) return { date: today, vsDeadline: null, reason: null };
  const perDay = progress.done / elapsed;
  const date = addDaysISO(today, Math.ceil(remaining / perDay));
  return {
    date,
    vsDeadline: goal.deadline ? diffDays(date, goal.deadline) : null,
    reason: null,
  };
}

export function goalAdherence(goalId: ID, ctx: Ctx, days = 30, today = todayISO()) {
  const from = addDaysISO(today, -(days - 1));
  let scheduled = 0;
  let done = 0;
  for (const h of ctx.data.habits.filter((x) => x.goalId === goalId)) {
    const a = habitAdherence(h, ctx, from, today);
    scheduled += a.scheduled;
    done += a.done;
  }
  return { scheduled, done, rate: scheduled ? done / scheduled : 0 };
}

/** Próximos hitos pendientes de las fases activas de objetivos activos. */
export function upcomingMilestones(data: StatsData, limit = 4) {
  const goals = new Map(data.goals.map((g) => [g.id, g]));
  const phases = new Map(data.phases.map((p) => [p.id, p]));
  return data.milestones
    .filter((m) => {
      const g = goals.get(m.goalId);
      const p = phases.get(m.phaseId);
      return !m.completedAt && g?.status === "active" && p && p.status !== "completed";
    })
    .sort((a, b) => {
      const pa = phases.get(a.phaseId)!;
      const pb = phases.get(b.phaseId)!;
      const activeA = pa.status === "active" ? 0 : 1;
      const activeB = pb.status === "active" ? 0 : 1;
      return activeA - activeB || pa.order - pb.order || a.order - b.order;
    })
    .slice(0, limit)
    .map((m) => ({ milestone: m, goal: goals.get(m.goalId)!, phase: phases.get(m.phaseId)! }));
}

/** Tendencia: diferencia en puntos porcentuales entre la semana actual y la anterior. */
export function weekTrend(ctx: Ctx, today = todayISO()) {
  const ws = weekStartISO(today);
  const current = weekStat(ctx, ws, today);
  // Comparación justa: sólo días ya cerrados (hasta ayer) frente a los mismos
  // días de la semana anterior. El lunes todavía no hay nada que comparar.
  const closedDays = diffDays(today, ws);
  if (closedDays === 0) return { current, prev: null, deltaPts: null };
  const yesterday = addDaysISO(today, -1);
  const closed = sumStats(dayStats(ctx, ws, yesterday));
  const prevStart = addDaysISO(ws, -7);
  const prev = sumStats(dayStats(ctx, prevStart, addDaysISO(prevStart, closedDays - 1)));
  return {
    current,
    prev,
    deltaPts: prev.scheduled && closed.scheduled ? Math.round((closed.rate - prev.rate) * 100) : null,
  };
}

/** Hábitos programados para una fecha, ordenados: pendientes primero. */
export function habitsForDate(ctx: Ctx, date: ISODate) {
  const prio = { high: 0, medium: 1, low: 2 } as const;
  return ctx.data.habits
    .filter((h) => isScheduledOn(h, date, ctx) || isDone(ctx, h.id, date))
    .map((h) => ({ habit: h, goal: h.goalId ? (ctx.goals.get(h.goalId) ?? null) : null, done: isDone(ctx, h.id, date) }))
    .sort(
      (a, b) =>
        (a.goal ? prio[a.goal.priority] : 3) - (b.goal ? prio[b.goal.priority] : 3) ||
        (a.goal?.title ?? "").localeCompare(b.goal?.title ?? "") ||
        a.habit.order - b.habit.order,
    );
}

/** Serie diaria de un único hábito (para su historial). */
export function habitDays(h: Habit, ctx: Ctx, from: ISODate, to: ISODate): DayStat[] {
  const done = ctx.logsByHabit.get(h.id) ?? new Set<ISODate>();
  return rangeISO(from, to).map((date) => {
    const d = done.has(date) ? 1 : 0;
    const s = isScheduledOn(h, date, ctx) || d ? 1 : 0;
    return { date, scheduled: s, done: d, rate: s ? d / s : 0 };
  });
}

/** Motivo legible por el que un hábito no está activo hoy. */
export function inactiveReason(h: Habit, ctx: Ctx): string {
  if (h.pausedAt) return "En pausa";
  const g = h.goalId ? ctx.goals.get(h.goalId) : null;
  if (g?.status === "paused") return "Objetivo en pausa";
  if (g?.status === "completed") return "Objetivo conseguido";
  if (g?.status === "archived") return "Objetivo archivado";
  const p = h.phaseId ? ctx.phases.get(h.phaseId) : null;
  if (p?.status === "pending") return `Fase ${p.order + 1}`;
  if (p?.status === "completed") return "Fase terminada";
  return "Inactivo";
}

/** Porcentaje de constancia legible; "—" mientras no haya datos suficientes. */
export function adherenceLabel(a: { scheduled: number; done: number; rate: number }) {
  if (a.scheduled === 0 || (a.scheduled === 1 && a.done === 0)) return "—";
  return `${Math.round(a.rate * 100)}%`;
}
