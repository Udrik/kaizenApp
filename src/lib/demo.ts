/**
 * Datos de ejemplo para explorar la aplicación: tres objetivos con planes
 * escritos a mano y un historial simulado de las últimas semanas.
 * El usuario puede borrarlos desde Configuración.
 */
import { addDaysISO, todayISO } from "./dates";
import { DEFAULT_PREFS, type DataSnapshot } from "./store";
import { frequencyMatches } from "./stats";
import type { ActivityEvent, Category, ContextAnswer, Difficulty, Frequency, Goal, Habit, HabitLog, Milestone, Action, Phase, Priority } from "./types";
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

interface DemoHabit {
  title: string;
  description: string;
  minutes: number;
  frequency: Frequency;
  difficulty: Difficulty;
}

interface DemoPhase {
  title: string;
  description: string;
  weeks: number;
  milestones: string[];
  habits: DemoHabit[];
  actions: string[];
}

interface DemoGoal {
  title: string;
  description: string;
  category: Category;
  outcome: string;
  motivation: string;
  context: ContextAnswer[];
  daysAgo: number;
  weeks: number;
  priority: Priority;
  adherence: number;
  milestonesDone: number;
  actionsDone: number;
  phases: DemoPhase[];
}

const DAILY: Frequency = { type: "daily", days: [] };
const WEEKDAYS: Frequency = { type: "weekdays", days: [] };
const days = (...d: number[]): Frequency => ({ type: "custom", days: d });

const GOALS: DemoGoal[] = [
  {
    title: "Estudiar la Biblia en un año",
    description: "Leerla entera, no solo fragmentos sueltos.",
    category: "personal",
    outcome: "Haber leído la Biblia completa y entender su estructura",
    motivation: "Quiero conocer a fondo mi fe.",
    context: [
      { question: "¿Has leído antes la Biblia entera?", answer: "No, solo pasajes sueltos" },
      { question: "¿En qué momento del día leerás?", answer: "Por la noche, antes de dormir" },
    ],
    daysAgo: 41,
    weeks: 52,
    priority: "high",
    adherence: 0.82,
    milestonesDone: 1,
    actionsDone: 2,
    phases: [
      {
        title: "Crear el hábito con el Pentateuco",
        description: "Leer cada noche a la misma hora, empezando por los cinco primeros libros.",
        weeks: 10,
        milestones: ["Terminar el Génesis", "Terminar el Pentateuco (Génesis a Deuteronomio)"],
        habits: [
          { title: "Leer 3 capítulos", description: "Antes de dormir, con el móvil fuera del dormitorio.", minutes: 0, frequency: DAILY, difficulty: 1 },
          { title: "Anotar una idea del día", description: "Una frase en tu cuaderno sobre lo que te ha llamado la atención.", minutes: 0, frequency: DAILY, difficulty: 1 },
          { title: "Repaso semanal 15 min", description: "Relee tus notas de la semana y resume en tres líneas.", minutes: 15, frequency: days(0), difficulty: 1 },
        ],
        actions: ["Elegir una edición de estudio con notas", "Descargar un plan de lectura de un año", "Comprar un cuaderno solo para esto"],
      },
      {
        title: "Libros históricos y sapienciales",
        description: "Mantener el ritmo y empezar a situar cada libro en su contexto.",
        weeks: 20,
        milestones: ["Terminar los libros históricos", "Leer los Salmos y Proverbios"],
        habits: [
          { title: "Leer 4 capítulos", description: "Mismo momento del día que en la fase anterior.", minutes: 0, frequency: DAILY, difficulty: 2 },
          { title: "Leer la introducción del libro que empiezas", description: "Autor, época y propósito, en las notas de tu edición.", minutes: 0, frequency: days(1), difficulty: 1 },
          { title: "Repaso semanal 20 min", description: "Resume lo leído y anota tus preguntas.", minutes: 20, frequency: days(0), difficulty: 2 },
        ],
        actions: ["Buscar un grupo o persona con quien comentar la lectura"],
      },
      {
        title: "Profetas y Nuevo Testamento",
        description: "Completar la lectura y unir el conjunto.",
        weeks: 22,
        milestones: ["Terminar los Evangelios", "Haber leído la Biblia completa"],
        habits: [
          { title: "Leer 4 capítulos", description: "Si te retrasas, suma un capítulo extra el fin de semana.", minutes: 0, frequency: DAILY, difficulty: 2 },
          { title: "Repaso semanal 20 min", description: "Conecta lo leído con libros anteriores.", minutes: 20, frequency: days(0), difficulty: 2 },
        ],
        actions: ["Escribir un resumen de una página de lo aprendido en el año"],
      },
    ],
  },
  {
    title: "Estar más sano",
    description: "Tener más energía en el día a día.",
    category: "health",
    outcome: "Dormir 7 horas y caminar 8.000 pasos de media",
    motivation: "Me noto cansado todo el día.",
    context: [
      { question: "¿Haces ejercicio actualmente?", answer: "No, trabajo sentado" },
      { question: "¿Qué te cuesta más?", answer: "Beber agua; Cenar pronto" },
    ],
    daysAgo: 33,
    weeks: 13,
    priority: "medium",
    adherence: 0.74,
    milestonesDone: 1,
    actionsDone: 1,
    phases: [
      {
        title: "Pequeños cambios diarios",
        description: "Hábitos que casi no cuestan y suben la energía.",
        weeks: 4,
        milestones: ["14 días seguidos bebiendo agua al despertar", "Caminar 6.000 pasos de media una semana"],
        habits: [
          { title: "Beber un vaso de agua al despertar", description: "Deja el vaso preparado en la mesilla la noche anterior.", minutes: 0, frequency: DAILY, difficulty: 1 },
          { title: "Caminar 15 min", description: "Después de comer o al salir del trabajo.", minutes: 15, frequency: WEEKDAYS, difficulty: 1 },
          { title: "Cenar antes de las 21:30", description: "Prepara la cena con antelación los días de más lío.", minutes: 0, frequency: DAILY, difficulty: 2 },
        ],
        actions: ["Activar el contador de pasos del móvil", "Pedir cita para un chequeo general con tu médico"],
      },
      {
        title: "Más movimiento y mejor descanso",
        description: "Subir la actividad y cuidar la hora de dormir.",
        weeks: 5,
        milestones: ["Dormir 7 horas 5 noches en una semana"],
        habits: [
          { title: "Caminar 25 min", description: "A paso vivo, puedes dividirlo en dos tramos.", minutes: 25, frequency: WEEKDAYS, difficulty: 2 },
          { title: "Sin pantallas 30 min antes de dormir", description: "Lee o prepara el día siguiente.", minutes: 0, frequency: DAILY, difficulty: 2 },
        ],
        actions: ["Fijar una hora de acostarte y una alarma para recordarla"],
      },
      {
        title: "Consolidar",
        description: "Mantener lo conseguido y añadir algo de fuerza.",
        weeks: 4,
        milestones: ["8.000 pasos de media durante dos semanas"],
        habits: [
          { title: "Caminar 30 min", description: "Ruta fija para no tener que pensarlo.", minutes: 30, frequency: DAILY, difficulty: 2 },
          { title: "Ejercicios de fuerza 15 min", description: "Sentadillas, flexiones apoyado y plancha.", minutes: 15, frequency: days(2, 4), difficulty: 2 },
        ],
        actions: ["Repetir el chequeo de energía y sueño y compararlo con el inicio"],
      },
    ],
  },
  {
    title: "Ahorrar 10.000 €",
    description: "Fondo para la entrada de un piso.",
    category: "finance",
    outcome: "10.000 € en la cuenta de ahorro",
    motivation: "Tranquilidad y libertad para decidir dónde vivir.",
    context: [{ question: "¿Llevas ahora un registro de tus gastos?", answer: "No" }],
    daysAgo: 19,
    weeks: 52,
    priority: "medium",
    adherence: 0.68,
    milestonesDone: 0,
    actionsDone: 1,
    phases: [
      {
        title: "Saber a dónde va el dinero",
        description: "Un mes registrando gastos antes de decidir recortes.",
        weeks: 6,
        milestones: ["Un mes completo de gastos registrados", "Presupuesto mensual por categorías"],
        habits: [
          { title: "Apuntar los gastos del día", description: "Por la noche, en la app o la hoja de cálculo.", minutes: 0, frequency: DAILY, difficulty: 1 },
          { title: "Revisión semanal del presupuesto 15 min", description: "Compara lo gastado con lo previsto.", minutes: 15, frequency: days(0), difficulty: 1 },
        ],
        actions: ["Abrir una cuenta de ahorro separada", "Programar una transferencia automática de 192 € el día de cobro"],
      },
      {
        title: "Recortar sin sufrir",
        description: "Reducir gastos que no aportan.",
        weeks: 20,
        milestones: ["2.500 € ahorrados", "5.000 € ahorrados"],
        habits: [
          { title: "Apuntar los gastos del día", description: "Mantener el registro.", minutes: 0, frequency: DAILY, difficulty: 1 },
          { title: "Esperar 48 h antes de compras de más de 30 €", description: "Si pasado ese tiempo sigue siendo necesario, adelante.", minutes: 0, frequency: DAILY, difficulty: 2 },
        ],
        actions: ["Cancelar las suscripciones que no uses", "Comparar tarifas de luz, móvil y seguros"],
      },
      {
        title: "Llegar a la meta",
        description: "Mantener el sistema en piloto automático.",
        weeks: 26,
        milestones: ["7.500 € ahorrados", "10.000 € en la cuenta de ahorro"],
        habits: [{ title: "Revisión semanal del presupuesto 15 min", description: "Ajusta límites con lo aprendido.", minutes: 15, frequency: days(0), difficulty: 1 }],
        actions: ["Destinar cualquier ingreso extra al ahorro en cuanto llegue"],
      },
    ],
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
      context: g.context,
      status: "active",
      planSource: "manual",
      createdAt: at(start, 8),
      updatedAt: at(start, 8),
      pausedAt: null,
      completedAt: null,
    };
    snap.goals.push(goal);
    events.push({ id: uid(), kind: "goal_created", goalId: goal.id, refId: goal.id, title: `Nuevo objetivo: ${goal.title}`, createdAt: at(start, 8) });

    g.phases.forEach((p, pi) => {
      const phase: Phase = {
        id: uid(),
        goalId: goal.id,
        order: pi,
        title: p.title,
        description: p.description,
        durationWeeks: p.weeks,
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
          title: m,
          description: "",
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
          title: a,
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
