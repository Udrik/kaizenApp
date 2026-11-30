/**
 * Datos de ejemplo para explorar la aplicación. Se generan con el mismo
 * motor de plantillas que usa el asistente y con un historial simulado
 * de las últimas semanas. El usuario puede borrarlos desde Configuración.
 */
import { addDaysISO, todayISO } from "./dates";
import { generateTemplatePlan } from "./planner/templates";
import { DEFAULT_PREFS, type DataSnapshot } from "./store";
import { frequencyMatches } from "./stats";
import type { ActivityEvent, Category, Goal, Habit, HabitLog, Level, Milestone, Action, Phase, Priority } from "./types";
import { uid } from "./utils";

function seeded(seed: number) {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

/** Marca temporal local a una hora concreta de una fecha ISO. */
function at(date: string, hour = 9, min = 0) {
  const [y, m, d] = date.split("-").map(Number);
  return new Date(y, m - 1, d, hour, min).toISOString();
}

interface DemoGoal {
  title: string;
  description: string;
  category: Category;
  outcome: string;
  motivation: string;
  daysAgo: number;
  weeks: number;
  minutes: number;
  level: Level;
  priority: Priority;
  adherence: number;
  milestonesDone: number;
  actionsDone: number;
}

const GOALS: DemoGoal[] = [
  {
    title: "Aprender inglés en 12 meses",
    description: "Poder trabajar y viajar en inglés con soltura.",
    category: "learning",
    outcome: "Aprobar el B2 First y mantener una reunión de trabajo en inglés",
    motivation: "Quiero optar a puestos internacionales y no depender de traducciones.",
    daysAgo: 41,
    weeks: 52,
    minutes: 30,
    level: "beginner",
    priority: "high",
    adherence: 0.82,
    milestonesDone: 1,
    actionsDone: 3,
  },
  {
    title: "Ahorrar 10.000 €",
    description: "Fondo para la entrada de un piso.",
    category: "finance",
    outcome: "10.000 € en la cuenta de ahorro",
    motivation: "Tranquilidad y libertad para decidir dónde vivir.",
    daysAgo: 33,
    weeks: 52,
    minutes: 15,
    level: "intermediate",
    priority: "medium",
    adherence: 0.74,
    milestonesDone: 1,
    actionsDone: 2,
  },
  {
    title: "Leer 24 libros este año",
    description: "Recuperar el hábito de lectura.",
    category: "personal",
    outcome: "24 libros terminados con un resumen de cada uno",
    motivation: "Leer me calma y me hace pensar mejor.",
    daysAgo: 19,
    weeks: 52,
    minutes: 20,
    level: "beginner",
    priority: "medium",
    adherence: 0.68,
    milestonesDone: 0,
    actionsDone: 1,
  },
];

export function buildDemoSnapshot(name: string): DataSnapshot {
  const today = todayISO();
  const rand = seeded(42);
  const snap: DataSnapshot = {
    goals: [],
    phases: [],
    milestones: [],
    actions: [],
    habits: [],
    logs: [],
    events: [],
    reviews: [],
    prefs: { ...DEFAULT_PREFS, name, onboarded: true },
  };
  const events: ActivityEvent[] = [];

  for (const g of GOALS) {
    const start = addDaysISO(today, -g.daysAgo);
    const goal: Goal = {
      id: uid(),
      title: g.title,
      description: g.description,
      category: g.category,
      startDate: start,
      deadline: addDaysISO(start, g.weeks * 7),
      priority: g.priority,
      motivation: g.motivation,
      outcome: g.outcome,
      dailyMinutes: g.minutes,
      level: g.level,
      status: "active",
      planSource: "template",
      createdAt: at(start, 8),
      updatedAt: at(start, 8),
      pausedAt: null,
      completedAt: null,
    };
    snap.goals.push(goal);
    events.push({ id: uid(), kind: "goal_created", goalId: goal.id, refId: goal.id, title: `Nuevo objetivo: ${goal.title}`, createdAt: at(start, 8) });

    const plan = generateTemplatePlan({
      title: g.title,
      description: g.description,
      category: g.category,
      motivation: g.motivation,
      outcome: g.outcome,
      startDate: start,
      deadline: goal.deadline,
      totalWeeks: g.weeks,
      dailyMinutes: g.minutes,
      level: g.level,
    });

    plan.phases.forEach((p, pi) => {
      const phase: Phase = {
        id: uid(),
        goalId: goal.id,
        order: pi,
        title: p.title,
        description: p.description,
        durationWeeks: p.durationWeeks,
        status: pi === 0 ? "active" : "pending",
        startedAt: pi === 0 ? at(start, 8) : null,
        completedAt: null,
      };
      snap.phases.push(phase);
      p.milestones.forEach((m, i) => {
        const done = pi === 0 && i < g.milestonesDone;
        const doneDate = addDaysISO(start, Math.round(g.daysAgo * 0.7));
        const ms: Milestone = {
          id: uid(),
          goalId: goal.id,
          phaseId: phase.id,
          order: i,
          title: m.title,
          description: m.description ?? "",
          completedAt: done ? at(doneDate, 19) : null,
        };
        snap.milestones.push(ms);
        if (done) events.push({ id: uid(), kind: "milestone_completed", goalId: goal.id, refId: ms.id, title: `Hito conseguido: ${ms.title}`, createdAt: ms.completedAt! });
      });
      p.actions.forEach((a, i) => {
        const done = pi === 0 && i < g.actionsDone;
        const doneDate = addDaysISO(start, 1 + i * 2);
        const ac: Action = {
          id: uid(),
          goalId: goal.id,
          phaseId: phase.id,
          order: i,
          title: a.title,
          completedAt: done ? at(doneDate, 18) : null,
        };
        snap.actions.push(ac);
        if (done) events.push({ id: uid(), kind: "action_completed", goalId: goal.id, refId: ac.id, title: `Acción completada: ${ac.title}`, createdAt: ac.completedAt! });
      });
      p.habits.forEach((h, i) => {
        const habit: Habit = {
          id: uid(),
          goalId: goal.id,
          phaseId: phase.id,
          order: i,
          title: h.title,
          description: h.description,
          minutes: h.minutes,
          frequency: h.frequency,
          difficulty: h.difficulty,
          carryOver: false,
          pausedAt: null,
          archivedAt: null,
          createdAt: at(start, 8),
          updatedAt: at(start, 8),
        };
        snap.habits.push(habit);
        if (pi !== 0) return;
        // Historial simulado: más constancia con el tiempo, algún bache realista.
        for (let d = 0; d < g.daysAgo; d++) {
          const date = addDaysISO(start, d);
          const wd = new Date(at(date)).getDay();
          if (!frequencyMatches(habit.frequency, wd)) continue;
          const ramp = 0.85 + 0.15 * (d / g.daysAgo);
          const slump = d > g.daysAgo * 0.45 && d < g.daysAgo * 0.52 ? 0.35 : 1;
          if (rand() < g.adherence * ramp * slump) {
            const log: HabitLog = { id: uid(), habitId: habit.id, date, createdAt: at(date, 7 + Math.floor(rand() * 14)) };
            snap.logs.push(log);
            events.push({ id: uid(), kind: "habit_completed", goalId: goal.id, refId: `${habit.id}:${date}`, title: habit.title, createdAt: log.createdAt });
          }
        }
      });
    });
  }

  // Hoy: un par de hábitos ya hechos para que el panel tenga vida.
  const todayHabits = snap.habits.filter((h) => {
    const phase = snap.phases.find((p) => p.id === h.phaseId);
    return phase?.status === "active" && frequencyMatches(h.frequency, new Date().getDay());
  });
  todayHabits.forEach((h, i) => {
    snap.logs = snap.logs.filter((l) => !(l.habitId === h.id && l.date === today));
    if (i < 2) {
      const ts = new Date(Date.now() - (i + 1) * 45 * 60000).toISOString();
      snap.logs.push({ id: uid(), habitId: h.id, date: today, createdAt: ts });
      events.push({ id: uid(), kind: "habit_completed", goalId: h.goalId, refId: `${h.id}:${today}`, title: h.title, createdAt: ts });
    }
  });
  const validRefs = new Set(snap.logs.map((l) => `${l.habitId}:${l.date}`));

  snap.events = events
    .filter((e) => e.kind !== "habit_completed" || (e.refId && validRefs.has(e.refId)))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .slice(0, 400);
  return snap;
}
