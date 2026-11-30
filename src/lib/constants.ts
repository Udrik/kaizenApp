import {
  Briefcase,
  Dumbbell,
  FolderKanban,
  GraduationCap,
  HeartHandshake,
  PiggyBank,
  Sparkles,
  Sprout,
  type LucideIcon,
} from "lucide-react";
import type { Category, Difficulty, Level, Priority } from "./types";

export const CATEGORIES: Record<
  Category,
  { label: string; icon: LucideIcon; /** clases para chip/icono */ tone: string }
> = {
  health: {
    label: "Salud y fitness",
    icon: Dumbbell,
    tone: "bg-[oklch(0.95_0.04_150)] text-[oklch(0.45_0.1_150)] dark:bg-[oklch(0.3_0.05_150)] dark:text-[oklch(0.85_0.1_150)]",
  },
  learning: {
    label: "Educación y aprendizaje",
    icon: GraduationCap,
    tone: "bg-[oklch(0.95_0.03_250)] text-[oklch(0.45_0.12_255)] dark:bg-[oklch(0.3_0.05_255)] dark:text-[oklch(0.85_0.08_255)]",
  },
  finance: {
    label: "Finanzas",
    icon: PiggyBank,
    tone: "bg-[oklch(0.96_0.04_85)] text-[oklch(0.48_0.1_70)] dark:bg-[oklch(0.31_0.05_75)] dark:text-[oklch(0.86_0.1_85)]",
  },
  career: {
    label: "Carrera profesional",
    icon: Briefcase,
    tone: "bg-[oklch(0.95_0.025_285)] text-[oklch(0.45_0.12_285)] dark:bg-[oklch(0.3_0.05_285)] dark:text-[oklch(0.85_0.08_285)]",
  },
  personal: {
    label: "Desarrollo personal",
    icon: Sprout,
    tone: "bg-accent-soft text-accent-soft-fg",
  },
  relationships: {
    label: "Relaciones",
    icon: HeartHandshake,
    tone: "bg-[oklch(0.95_0.03_10)] text-[oklch(0.5_0.13_15)] dark:bg-[oklch(0.3_0.05_15)] dark:text-[oklch(0.86_0.08_15)]",
  },
  projects: {
    label: "Proyectos",
    icon: FolderKanban,
    tone: "bg-[oklch(0.95_0.03_210)] text-[oklch(0.45_0.09_215)] dark:bg-[oklch(0.3_0.04_215)] dark:text-[oklch(0.85_0.07_210)]",
  },
  other: {
    label: "Otros",
    icon: Sparkles,
    tone: "bg-surface-3 text-fg-muted",
  },
};

export const CATEGORY_ORDER: Category[] = [
  "health",
  "learning",
  "finance",
  "career",
  "personal",
  "relationships",
  "projects",
  "other",
];

export const PRIORITIES: Record<Priority, { label: string; dot: string }> = {
  low: { label: "Baja", dot: "bg-fg-subtle" },
  medium: { label: "Media", dot: "bg-warning" },
  high: { label: "Alta", dot: "bg-danger" },
};

export const LEVELS: Record<Level, { label: string; hint: string }> = {
  beginner: { label: "Desde cero", hint: "Empiezo sin experiencia o casi sin ella." },
  intermediate: { label: "Con algo de base", hint: "Ya he dado los primeros pasos." },
  advanced: { label: "Avanzado", hint: "Tengo una base sólida y quiero ir más lejos." },
};

export const DIFFICULTIES: Record<Difficulty, { label: string; short: string }> = {
  1: { label: "Fácil", short: "Fácil" },
  2: { label: "Media", short: "Media" },
  3: { label: "Exigente", short: "Exig." },
};

export const WEEKDAYS_SHORT = ["D", "L", "M", "X", "J", "V", "S"];
export const WEEKDAYS_LABEL = ["Domingo", "Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado"];
/** Orden de lunes a domingo para la UI */
export const WEEK_ORDER = [1, 2, 3, 4, 5, 6, 0];

export const DAILY_MINUTE_OPTIONS = [10, 15, 20, 30, 45, 60, 90];

export const TIMEFRAME_OPTIONS = [
  { weeks: 4, label: "1 mes" },
  { weeks: 13, label: "3 meses" },
  { weeks: 26, label: "6 meses" },
  { weeks: 52, label: "12 meses" },
];
