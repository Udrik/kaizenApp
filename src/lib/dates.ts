import {
  addDays,
  differenceInCalendarDays,
  format,
  parseISO,
  startOfWeek,
} from "date-fns";
import { es } from "date-fns/locale";
import type { ISODate, Timestamp } from "./types";

export { addDays, differenceInCalendarDays, parseISO };

export function toISODate(d: Date): ISODate {
  return format(d, "yyyy-MM-dd");
}

export function todayISO(): ISODate {
  return toISODate(new Date());
}

export function nowTs(): Timestamp {
  return new Date().toISOString();
}

/** Fecha local (YYYY-MM-DD) de una marca temporal */
export function tsToDate(ts: Timestamp): ISODate {
  return toISODate(new Date(ts));
}

export function fromISO(d: ISODate): Date {
  return parseISO(d);
}

export function addDaysISO(d: ISODate, n: number): ISODate {
  return toISODate(addDays(parseISO(d), n));
}

export function diffDays(a: ISODate, b: ISODate): number {
  return differenceInCalendarDays(parseISO(a), parseISO(b));
}

export function weekStartISO(d: ISODate): ISODate {
  return toISODate(startOfWeek(parseISO(d), { weekStartsOn: 1 }));
}

export function weekdayOf(d: ISODate): number {
  return parseISO(d).getDay();
}

export function rangeISO(from: ISODate, to: ISODate): ISODate[] {
  const out: ISODate[] = [];
  const n = diffDays(to, from);
  for (let i = 0; i <= n; i++) out.push(addDaysISO(from, i));
  return out;
}

export function fmt(d: ISODate | Date, pattern: string): string {
  const date = typeof d === "string" ? parseISO(d) : d;
  return format(date, pattern, { locale: es });
}

/** "lunes, 30 de noviembre" */
export function longDate(d: ISODate | Date): string {
  return fmt(d, "EEEE, d 'de' MMMM");
}

export function shortDate(d: ISODate | Date): string {
  return fmt(d, "d MMM");
}

export function relativeTime(ts: Timestamp): string {
  const diffMs = Date.now() - new Date(ts).getTime();
  const min = Math.round(diffMs / 60000);
  if (min < 1) return "ahora mismo";
  if (min < 60) return `hace ${min} min`;
  const h = Math.round(min / 60);
  if (h < 24) return `hace ${h} h`;
  const days = differenceInCalendarDays(new Date(), new Date(ts));
  if (days === 1) return "ayer";
  if (days < 7) return `hace ${days} días`;
  return fmt(new Date(ts), "d MMM");
}

export function greeting(date = new Date()): string {
  const h = date.getHours();
  if (h < 6) return "Buenas noches";
  if (h < 14) return "Buenos días";
  if (h < 21) return "Buenas tardes";
  return "Buenas noches";
}

export function capitalize(s: string) {
  return s.charAt(0).toUpperCase() + s.slice(1);
}
