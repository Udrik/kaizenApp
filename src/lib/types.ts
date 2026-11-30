/**
 * Modelo de dominio de KAIZEN.
 * Entidades normalizadas (una colección por tabla) para que la migración
 * a Supabase/Postgres sea directa: ver supabase/migrations/0001_init.sql.
 */

export type ID = string;
/** Fecha local en formato YYYY-MM-DD */
export type ISODate = string;
/** Marca temporal ISO 8601 completa */
export type Timestamp = string;

export type Category =
  | "health"
  | "learning"
  | "finance"
  | "career"
  | "personal"
  | "relationships"
  | "projects"
  | "other";

export type Priority = "low" | "medium" | "high";
/** 1 = fácil, 2 = media, 3 = exigente */
export type Difficulty = 1 | 2 | 3;

export type GoalStatus = "active" | "paused" | "completed" | "archived";
export type PhaseStatus = "pending" | "active" | "completed";
export type PlanSource = "template" | "ai" | "manual";

export type FrequencyType = "daily" | "weekdays" | "custom";
export interface Frequency {
  type: FrequencyType;
  /** Días de la semana (0 = domingo … 6 = sábado). Sólo se usa con `custom`. */
  days: number[];
}

export interface Goal {
  id: ID;
  title: string;
  description: string;
  category: Category;
  startDate: ISODate;
  deadline: ISODate | null;
  priority: Priority;
  motivation: string;
  outcome: string;
  /** Respuestas a las preguntas de contexto que hizo la IA al crear el objetivo */
  context: ContextAnswer[];
  status: GoalStatus;
  planSource: PlanSource | null;
  createdAt: Timestamp;
  updatedAt: Timestamp;
  pausedAt: Timestamp | null;
  completedAt: Timestamp | null;
}

export interface Phase {
  id: ID;
  goalId: ID;
  order: number;
  title: string;
  description: string;
  durationWeeks: number;
  status: PhaseStatus;
  startedAt: Timestamp | null;
  completedAt: Timestamp | null;
}

export interface Milestone {
  id: ID;
  goalId: ID;
  phaseId: ID;
  order: number;
  title: string;
  description: string;
  completedAt: Timestamp | null;
}

/** Acción puntual (no recurrente) necesaria dentro de una fase. */
export interface Action {
  id: ID;
  goalId: ID;
  phaseId: ID;
  order: number;
  title: string;
  completedAt: Timestamp | null;
}

export interface Habit {
  id: ID;
  goalId: ID | null;
  phaseId: ID | null;
  order: number;
  title: string;
  description: string;
  /** Duración en minutos; 0 = sin duración fija (p. ej. «beber un vaso de agua») */
  minutes: number;
  frequency: Frequency;
  difficulty: Difficulty;
  /** Se mantiene activo cuando su fase termina. */
  carryOver: boolean;
  pausedAt: Timestamp | null;
  archivedAt: Timestamp | null;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export interface HabitLog {
  id: ID;
  habitId: ID;
  date: ISODate;
  createdAt: Timestamp;
}

export type ActivityKind =
  | "goal_created"
  | "plan_activated"
  | "plan_updated"
  | "goal_completed"
  | "goal_paused"
  | "goal_resumed"
  | "phase_completed"
  | "milestone_completed"
  | "action_completed"
  | "habit_completed"
  | "habit_adjusted"
  | "review_saved";

export interface ActivityEvent {
  id: ID;
  kind: ActivityKind;
  goalId: ID | null;
  /** Entidad relacionada (hábito, hito…) para poder deshacer el evento. */
  refId: ID | null;
  title: string;
  createdAt: Timestamp;
}

export interface WeeklyReview {
  id: ID;
  /** Lunes de la semana revisada */
  weekStart: ISODate;
  wins: string;
  difficulties: string;
  improvements: string;
  nextChanges: string;
  /** Valoración global 1-5 */
  rating: number;
  completionRate: number;
  completed: number;
  scheduled: number;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export type ThemePreference = "light" | "dark" | "system";

export interface Preferences {
  name: string;
  theme: ThemePreference;
  onboarded: boolean;
}

/* ------------------------------------------------------------------
   Planes (borrador antes de activar)
------------------------------------------------------------------- */

export interface PlanHabitDraft {
  key: string;
  /** id real si el borrador proviene de un plan ya existente */
  id?: ID;
  title: string;
  description: string;
  /** Duración en minutos; 0 = sin duración fija (p. ej. «beber un vaso de agua») */
  minutes: number;
  frequency: Frequency;
  difficulty: Difficulty;
}

export interface PlanItemDraft {
  key: string;
  id?: ID;
  title: string;
  description?: string;
}

export interface PlanPhaseDraft {
  key: string;
  id?: ID;
  title: string;
  description: string;
  durationWeeks: number;
  milestones: PlanItemDraft[];
  habits: PlanHabitDraft[];
  actions: PlanItemDraft[];
}

export interface PlanDraft {
  summary: string;
  source: PlanSource;
  phases: PlanPhaseDraft[];
}

export interface PlanInput {
  title: string;
  description: string;
  category: Category;
  motivation: string;
  outcome: string;
  startDate: ISODate;
  deadline: ISODate | null;
  /** Duración total del plan en semanas */
  totalWeeks: number;
  /** Respuestas a las preguntas adaptadas al objetivo */
  answers: ContextAnswer[];
}

export interface ContextAnswer {
  question: string;
  answer: string;
}

/** Pregunta que genera la IA para entender el objetivo concreto. */
export interface ClarifyingQuestion {
  id: string;
  question: string;
  /** Por qué se pregunta (se muestra como ayuda) */
  hint: string;
  options: string[];
  /** Permite elegir varias opciones */
  multiple: boolean;
}
