import {
  BarChart3,
  CalendarDays,
  CircleCheckBig,
  Home,
  NotebookPen,
  Settings,
  Target,
  type LucideIcon,
} from "lucide-react";

export interface NavItem {
  href: string;
  label: string;
  short?: string;
  icon: LucideIcon;
}

export const NAV: NavItem[] = [
  { href: "/", label: "Inicio", icon: Home },
  { href: "/goals", label: "Mis objetivos", short: "Objetivos", icon: Target },
  { href: "/habits", label: "Hábitos", short: "Hoy", icon: CircleCheckBig },
  { href: "/calendar", label: "Calendario", icon: CalendarDays },
  { href: "/stats", label: "Estadísticas", icon: BarChart3 },
  { href: "/review", label: "Revisión semanal", short: "Revisión", icon: NotebookPen },
  { href: "/settings", label: "Configuración", icon: Settings },
];

export function isActive(pathname: string, href: string) {
  if (href === "/") return pathname === "/";
  return pathname === href || pathname.startsWith(`${href}/`);
}
