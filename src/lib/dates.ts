import { addDays, differenceInCalendarDays, format, parseISO, startOfWeek } from "date-fns";
import { id as localeId } from "date-fns/locale";

// Agenda dates are stored as `date` (yyyy-MM-dd) in Postgres; keep them as strings
// (they compare correctly with < and >) and only convert at the edges to avoid timezone shifts.
export const toDate = (s: string) => parseISO(s);
export const toISO = (d: Date) => format(d, "yyyy-MM-dd");
export const shiftISO = (s: string, days: number) => toISO(addDays(parseISO(s), days));
export const daysBetween = (a: string, b: string) => differenceInCalendarDays(parseISO(b), parseISO(a));
export const weekStartISO = (s: string) => toISO(startOfWeek(parseISO(s), { weekStartsOn: 1 }));
export const fmt = (s: string, pattern = "d MMM yyyy") => format(parseISO(s), pattern, { locale: localeId });
export const fmtDate = (d: Date, pattern: string) => format(d, pattern, { locale: localeId });
export const fmtRange = (a: string, b: string) =>
  a.slice(0, 4) === b.slice(0, 4) ? `${fmt(a, "d MMM")} – ${fmt(b)}` : `${fmt(a)} – ${fmt(b)}`;
export const overlaps = (aStart: string, aEnd: string, bStart: string, bEnd: string) =>
  aStart <= bEnd && aEnd >= bStart;
