"use client";

import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import { nowTs, todayISO, tsToDate } from "../dates";
import type {
  Action,
  ContextAnswer,
  ActivityEvent,
  ActivityKind,
  Category,
  Difficulty,
  Frequency,
  Goal,
  GoalStatus,
  Habit,
  HabitLog,
  ID,
  ISODate,
  Milestone,
  Phase,
  PlanDraft,
  Preferences,
  Priority,
  WeeklyReview,
} from "../types";
import { uid } from "../utils";

export const STORAGE_KEY = "kaizen:data";
export const SCHEMA_VERSION = 2;

export interface DataSnapshot {
  goals: Goal[];
  phases: Phase[];
  milestones: Milestone[];
  actions: Action[];
  habits: Habit[];
  logs: HabitLog[];
  events: ActivityEvent[];
  reviews: WeeklyReview[];
  prefs: Preferences;
}

export interface GoalFormValues {
  title: string;
  description: string;
  category: Category;
  startDate: ISODate;
  deadline: ISODate | null;
  priority: Priority;
  motivation: string;
  outcome: string;
  context: ContextAnswer[];
}

export interface HabitFormValues {
  title: string;
  description: string;
  minutes: number;
  frequency: Frequency;
  difficulty: Difficulty;
  goalId: ID | null;
  phaseId: ID | null;
  carryOver?: boolean;
}

export interface ReviewFormValues {
  weekStart: ISODate;
  wins: string;
  difficulties: string;
  improvements: string;
  nextChanges: string;
  rating: number;
  completionRate: number;
  completed: number;
  scheduled: number;
}

interface Actions {
  setPrefs: (patch: Partial<Preferences>) => void;

  createGoal: (values: GoalFormValues, plan: PlanDraft | null) => ID;
  updateGoal: (id: ID, patch: Partial<GoalFormValues>) => void;
  setGoalStatus: (id: ID, status: GoalStatus) => void;
  deleteGoal: (id: ID) => void;
  applyPlan: (goalId: ID, plan: PlanDraft) => void;

  completePhase: (phaseId: ID, keepHabitIds: ID[]) => void;
  reopenPhase: (phaseId: ID) => void;

  toggleMilestone: (id: ID) => void;
  toggleAction: (id: ID) => void;

  createHabit: (values: HabitFormValues) => ID;
  updateHabit: (id: ID, patch: Partial<HabitFormValues>, note?: string) => void;
  setHabitPaused: (id: ID, paused: boolean) => void;
  deleteHabit: (id: ID) => void;
  restoreHabit: (habit: Habit, logs: HabitLog[]) => void;
  toggleHabit: (habitId: ID, date?: ISODate) => boolean;

  saveReview: (values: ReviewFormValues) => void;
  deleteReview: (id: ID) => void;

  replaceAll: (snapshot: DataSnapshot) => void;
  resetAll: () => void;
}

export type Store = DataSnapshot & Actions;

export const DEFAULT_PREFS: Preferences = {
  name: "",
  theme: "system",
  onboarded: false,
};

export const EMPTY_SNAPSHOT: DataSnapshot = {
  goals: [],
  phases: [],
  milestones: [],
  actions: [],
  habits: [],
  logs: [],
  events: [],
  reviews: [],
  prefs: DEFAULT_PREFS,
};

const MAX_EVENTS = 400;

function event(
  kind: ActivityKind,
  title: string,
  goalId: ID | null = null,
  refId: ID | null = null,
): ActivityEvent {
  return { id: uid(), kind, title, goalId, refId, createdAt: nowTs() };
}

function pushEvents(events: ActivityEvent[], ...add: ActivityEvent[]) {
  return [...add.reverse(), ...events].slice(0, MAX_EVENTS);
}

/** Convierte un borrador de plan en entidades, reconciliando con las existentes. */
function materializePlan(
  state: DataSnapshot,
  goal: Goal,
  plan: PlanDraft,
): Pick<DataSnapshot, "phases" | "milestones" | "actions" | "habits" | "logs"> {
  const ts = nowTs();
  const existingPhases = state.phases.filter((p) => p.goalId === goal.id);
  const keptPhaseIds = new Set(plan.phases.map((p) => p.id).filter(Boolean) as ID[]);

  // Fase activa: se respeta la existente si sigue en el plan; si no, la primera no completada.
  const newPhases: Phase[] = plan.phases.map((draft, index) => {
    const prev = draft.id ? existingPhases.find((p) => p.id === draft.id) : undefined;
    return {
      id: prev?.id ?? uid(),
      goalId: goal.id,
      order: index,
      title: draft.title.trim() || `Fase ${index + 1}`,
      description: draft.description.trim(),
      durationWeeks: Math.max(1, Math.round(draft.durationWeeks)),
      status: prev?.status ?? "pending",
      startedAt: prev?.startedAt ?? null,
      completedAt: prev?.completedAt ?? null,
    };
  });
  if (!newPhases.some((p) => p.status === "active")) {
    const next = newPhases.find((p) => p.status !== "completed");
    if (next) {
      next.status = "active";
      next.startedAt = next.startedAt ?? ts;
    }
  }

  const milestones: Milestone[] = [];
  const actions: Action[] = [];
  const habits: Habit[] = [];
  const keptHabitIds = new Set<ID>();

  plan.phases.forEach((draft, pi) => {
    const phaseId = newPhases[pi].id;
    draft.milestones.forEach((m, i) => {
      const prev = m.id ? state.milestones.find((x) => x.id === m.id) : undefined;
      milestones.push({
        id: prev?.id ?? uid(),
        goalId: goal.id,
        phaseId,
        order: i,
        title: m.title.trim(),
        description: (m.description ?? "").trim(),
        completedAt: prev?.completedAt ?? null,
      });
    });
    draft.actions.forEach((a, i) => {
      const prev = a.id ? state.actions.find((x) => x.id === a.id) : undefined;
      actions.push({
        id: prev?.id ?? uid(),
        goalId: goal.id,
        phaseId,
        order: i,
        title: a.title.trim(),
        completedAt: prev?.completedAt ?? null,
      });
    });
    draft.habits.forEach((h, i) => {
      const prev = h.id ? state.habits.find((x) => x.id === h.id) : undefined;
      if (prev) keptHabitIds.add(prev.id);
      habits.push({
        id: prev?.id ?? uid(),
        goalId: goal.id,
        phaseId,
        order: i,
        title: h.title.trim(),
        description: h.description.trim(),
        minutes: Math.max(0, Math.round(h.minutes)),
        frequency: h.frequency,
        difficulty: h.difficulty,
        carryOver: prev?.carryOver ?? false,
        pausedAt: prev?.pausedAt ?? null,
        archivedAt: null,
        createdAt: prev?.createdAt ?? ts,
        updatedAt: ts,
      });
    });
  });

  // Hábitos del objetivo que desaparecen del plan: se archivan si tienen historial
  // (para conservar estadísticas) y se eliminan si no.
  const loggedHabitIds = new Set(state.logs.map((l) => l.habitId));
  const otherHabits: Habit[] = [];
  const removedHabitIds = new Set<ID>();
  for (const h of state.habits) {
    if (h.goalId !== goal.id || h.archivedAt) {
      otherHabits.push(h);
    } else if (keptHabitIds.has(h.id)) {
      // sustituido por su versión actualizada en `habits`
    } else if (loggedHabitIds.has(h.id)) {
      const phaseId = h.phaseId && keptPhaseIds.has(h.phaseId) ? h.phaseId : null;
      otherHabits.push({ ...h, phaseId, archivedAt: ts, updatedAt: ts });
    } else {
      removedHabitIds.add(h.id);
    }
  }

  return {
    phases: [...state.phases.filter((p) => p.goalId !== goal.id), ...newPhases],
    milestones: [...state.milestones.filter((m) => m.goalId !== goal.id), ...milestones],
    actions: [...state.actions.filter((a) => a.goalId !== goal.id), ...actions],
    habits: [...otherHabits, ...habits],
    logs: state.logs.filter((l) => !removedHabitIds.has(l.habitId)),
  };
}

export const useStore = create<Store>()(
  persist(
    (set, get) => ({
      ...EMPTY_SNAPSHOT,

      setPrefs: (patch) => set((s) => ({ prefs: { ...s.prefs, ...patch } })),

      createGoal: (values, plan) => {
        const ts = nowTs();
        const goal: Goal = {
          id: uid(),
          ...values,
          title: values.title.trim(),
          description: values.description.trim(),
          motivation: values.motivation.trim(),
          outcome: values.outcome.trim(),
          status: "active",
          planSource: plan?.source ?? null,
          createdAt: ts,
          updatedAt: ts,
          pausedAt: null,
          completedAt: null,
        };
        set((s) => {
          const base = { ...s, goals: [goal, ...s.goals] };
          const planned = plan ? materializePlan(base, goal, plan) : {};
          const evs = [event("goal_created", `Nuevo objetivo: ${goal.title}`, goal.id, goal.id)];
          if (plan) evs.push(event("plan_activated", `Plan activado para «${goal.title}»`, goal.id, goal.id));
          return { goals: base.goals, ...planned, events: pushEvents(s.events, ...evs) };
        });
        return goal.id;
      },

      updateGoal: (id, patch) =>
        set((s) => ({
          goals: s.goals.map((g) => (g.id === id ? { ...g, ...patch, updatedAt: nowTs() } : g)),
        })),

      setGoalStatus: (id, status) =>
        set((s) => {
          const goal = s.goals.find((g) => g.id === id);
          if (!goal || goal.status === status) return {};
          const ts = nowTs();
          const updated: Goal = {
            ...goal,
            status,
            updatedAt: ts,
            pausedAt: status === "paused" ? ts : null,
            completedAt: status === "completed" ? ts : status === "active" ? null : goal.completedAt,
          };
          const kind: ActivityKind | null =
            status === "completed"
              ? "goal_completed"
              : status === "paused"
                ? "goal_paused"
                : status === "active"
                  ? "goal_resumed"
                  : null;
          const titles: Partial<Record<ActivityKind, string>> = {
            goal_completed: `Objetivo conseguido: ${goal.title}`,
            goal_paused: `Objetivo en pausa: ${goal.title}`,
            goal_resumed: `Objetivo reanudado: ${goal.title}`,
          };
          return {
            goals: s.goals.map((g) => (g.id === id ? updated : g)),
            events: kind ? pushEvents(s.events, event(kind, titles[kind]!, id, id)) : s.events,
          };
        }),

      deleteGoal: (id) =>
        set((s) => {
          const habitIds = new Set(s.habits.filter((h) => h.goalId === id).map((h) => h.id));
          return {
            goals: s.goals.filter((g) => g.id !== id),
            phases: s.phases.filter((p) => p.goalId !== id),
            milestones: s.milestones.filter((m) => m.goalId !== id),
            actions: s.actions.filter((a) => a.goalId !== id),
            habits: s.habits.filter((h) => h.goalId !== id),
            logs: s.logs.filter((l) => !habitIds.has(l.habitId)),
            events: s.events.filter((e) => e.goalId !== id),
          };
        }),

      applyPlan: (goalId, plan) =>
        set((s) => {
          const goal = s.goals.find((g) => g.id === goalId);
          if (!goal) return {};
          const hadPlan = s.phases.some((p) => p.goalId === goalId);
          const planned = materializePlan(s, goal, plan);
          return {
            ...planned,
            goals: s.goals.map((g) =>
              g.id === goalId ? { ...g, planSource: plan.source, updatedAt: nowTs() } : g,
            ),
            events: pushEvents(
              s.events,
              event(
                hadPlan ? "plan_updated" : "plan_activated",
                hadPlan ? `Plan actualizado: ${goal.title}` : `Plan activado para «${goal.title}»`,
                goalId,
                goalId,
              ),
            ),
          };
        }),

      completePhase: (phaseId, keepHabitIds) =>
        set((s) => {
          const phase = s.phases.find((p) => p.id === phaseId);
          if (!phase) return {};
          const ts = nowTs();
          const siblings = s.phases
            .filter((p) => p.goalId === phase.goalId)
            .sort((a, b) => a.order - b.order);
          const next = siblings.find((p) => p.order > phase.order && p.status !== "completed");
          const keep = new Set(keepHabitIds);
          return {
            phases: s.phases.map((p) => {
              if (p.id === phaseId) return { ...p, status: "completed", completedAt: ts };
              if (next && p.id === next.id) return { ...p, status: "active", startedAt: p.startedAt ?? ts };
              return p;
            }),
            habits: s.habits.map((h) =>
              h.phaseId === phaseId ? { ...h, carryOver: keep.has(h.id), updatedAt: ts } : h,
            ),
            events: pushEvents(
              s.events,
              event("phase_completed", `Fase completada: ${phase.title}`, phase.goalId, phase.id),
            ),
          };
        }),

      reopenPhase: (phaseId) =>
        set((s) => {
          const phase = s.phases.find((p) => p.id === phaseId);
          if (!phase) return {};
          return {
            phases: s.phases.map((p) => {
              if (p.id === phaseId) return { ...p, status: "active", completedAt: null };
              // sólo puede haber una fase activa por objetivo
              if (p.goalId === phase.goalId && p.status === "active") return { ...p, status: "pending" };
              return p;
            }),
            events: s.events.filter((e) => !(e.kind === "phase_completed" && e.refId === phaseId)),
          };
        }),

      toggleMilestone: (id) =>
        set((s) => {
          const m = s.milestones.find((x) => x.id === id);
          if (!m) return {};
          const done = !m.completedAt;
          return {
            milestones: s.milestones.map((x) => (x.id === id ? { ...x, completedAt: done ? nowTs() : null } : x)),
            events: done
              ? pushEvents(s.events, event("milestone_completed", `Hito conseguido: ${m.title}`, m.goalId, m.id))
              : s.events.filter((e) => e.refId !== id),
          };
        }),

      toggleAction: (id) =>
        set((s) => {
          const a = s.actions.find((x) => x.id === id);
          if (!a) return {};
          const done = !a.completedAt;
          return {
            actions: s.actions.map((x) => (x.id === id ? { ...x, completedAt: done ? nowTs() : null } : x)),
            events: done
              ? pushEvents(s.events, event("action_completed", `Acción completada: ${a.title}`, a.goalId, a.id))
              : s.events.filter((e) => e.refId !== id),
          };
        }),

      createHabit: (values) => {
        const ts = nowTs();
        const habit: Habit = {
          id: uid(),
          goalId: values.goalId,
          phaseId: values.phaseId,
          order: get().habits.length,
          title: values.title.trim(),
          description: values.description.trim(),
          minutes: Math.max(0, Math.round(values.minutes)),
          frequency: values.frequency,
          difficulty: values.difficulty,
          carryOver: values.carryOver ?? false,
          pausedAt: null,
          archivedAt: null,
          createdAt: ts,
          updatedAt: ts,
        };
        set((s) => ({ habits: [...s.habits, habit] }));
        return habit.id;
      },

      updateHabit: (id, patch, note) =>
        set((s) => {
          const h = s.habits.find((x) => x.id === id);
          if (!h) return {};
          return {
            habits: s.habits.map((x) =>
              x.id === id
                ? {
                    ...x,
                    ...patch,
                    title: patch.title?.trim() ?? x.title,
                    description: patch.description?.trim() ?? x.description,
                    updatedAt: nowTs(),
                  }
                : x,
            ),
            events: note ? pushEvents(s.events, event("habit_adjusted", note, h.goalId, h.id)) : s.events,
          };
        }),

      setHabitPaused: (id, paused) =>
        set((s) => ({
          habits: s.habits.map((h) =>
            h.id === id ? { ...h, pausedAt: paused ? nowTs() : null, updatedAt: nowTs() } : h,
          ),
        })),

      deleteHabit: (id) =>
        set((s) => ({
          habits: s.habits.filter((h) => h.id !== id),
          logs: s.logs.filter((l) => l.habitId !== id),
          events: s.events.filter((e) => !(e.kind === "habit_completed" && e.refId?.startsWith(id))),
        })),

      restoreHabit: (habit, logs) =>
        set((s) => ({
          habits: [...s.habits.filter((h) => h.id !== habit.id), habit],
          logs: [...s.logs.filter((l) => l.habitId !== habit.id), ...logs],
        })),

      toggleHabit: (habitId, date = todayISO()) => {
        const s = get();
        const habit = s.habits.find((h) => h.id === habitId);
        if (!habit) return false;
        const existing = s.logs.find((l) => l.habitId === habitId && l.date === date);
        const refId = `${habitId}:${date}`;
        if (existing) {
          set({
            logs: s.logs.filter((l) => l.id !== existing.id),
            events: s.events.filter((e) => e.refId !== refId),
          });
          return false;
        }
        const log: HabitLog = { id: uid(), habitId, date, createdAt: nowTs() };
        set({
          logs: [...s.logs, log],
          events: pushEvents(s.events, event("habit_completed", habit.title, habit.goalId, refId)),
        });
        return true;
      },

      saveReview: (values) =>
        set((s) => {
          const ts = nowTs();
          const existing = s.reviews.find((r) => r.weekStart === values.weekStart);
          const review: WeeklyReview = existing
            ? { ...existing, ...values, updatedAt: ts }
            : { id: uid(), ...values, createdAt: ts, updatedAt: ts };
          return {
            reviews: [review, ...s.reviews.filter((r) => r.weekStart !== values.weekStart)].sort((a, b) =>
              b.weekStart.localeCompare(a.weekStart),
            ),
            events: existing
              ? s.events
              : pushEvents(s.events, event("review_saved", "Revisión semanal completada", null, review.id)),
          };
        }),

      deleteReview: (id) =>
        set((s) => ({
          reviews: s.reviews.filter((r) => r.id !== id),
          events: s.events.filter((e) => e.refId !== id),
        })),

      replaceAll: (snapshot) => {
        const s = migrateSnapshot(snapshot);
        set({ ...EMPTY_SNAPSHOT, ...s, prefs: { ...DEFAULT_PREFS, ...s.prefs } });
      },

      resetAll: () => set({ ...EMPTY_SNAPSHOT, prefs: { ...DEFAULT_PREFS, theme: get().prefs.theme } }),
    }),
    {
      name: STORAGE_KEY,
      version: SCHEMA_VERSION,
      storage: createJSONStorage(() => localStorage),
      partialize: (s): DataSnapshot => ({
        goals: s.goals,
        phases: s.phases,
        milestones: s.milestones,
        actions: s.actions,
        habits: s.habits,
        logs: s.logs,
        events: s.events,
        reviews: s.reviews,
        prefs: s.prefs,
      }),
      // Punto de extensión para futuras versiones del esquema.
      migrate: (persisted) => migrateSnapshot(persisted as DataSnapshot),
    },
  ),
);

export function getSnapshot(): DataSnapshot {
  const s = useStore.getState();
  return {
    goals: s.goals,
    phases: s.phases,
    milestones: s.milestones,
    actions: s.actions,
    habits: s.habits,
    logs: s.logs,
    events: s.events,
    reviews: s.reviews,
    prefs: s.prefs,
  };
}

/**
 * Migraciones del esquema local.
 * v1 → v2: los objetivos pierden «nivel» y «minutos al día» (ahora la IA
 * pregunta lo que importa para cada objetivo) y ganan «context».
 */
export function migrateSnapshot(snap: DataSnapshot): DataSnapshot {
  const goals = (snap.goals ?? []).map((g) => {
    const rest = { ...g } as Goal & { dailyMinutes?: number; level?: string };
    delete rest.dailyMinutes;
    delete rest.level;
    return { ...rest, context: Array.isArray(rest.context) ? rest.context : [] } as Goal;
  });
  const prefs = { ...DEFAULT_PREFS, ...snap.prefs } as Preferences & { defaultDailyMinutes?: number };
  delete prefs.defaultDailyMinutes;
  return { ...snap, goals, prefs };
}

export function isValidSnapshot(x: unknown): x is DataSnapshot {
  if (!x || typeof x !== "object") return false;
  const o = x as Record<string, unknown>;
  return ["goals", "phases", "milestones", "actions", "habits", "logs", "events", "reviews"].every((k) =>
    Array.isArray(o[k]),
  );
}

export { tsToDate };
