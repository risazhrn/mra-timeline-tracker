import { addDays, differenceInCalendarDays, format, parseISO, startOfWeek } from "date-fns";
import { enUS, id as localeId } from "date-fns/locale";
import { getPrefs } from "./prefs";
import { getLang } from "./i18n";

// Agenda dates are stored as `date` (yyyy-MM-dd) in Postgres; keep them as strings
// (they compare correctly with < and >) and only convert at the edges to avoid timezone shifts.
export const toDate = (s: string) => parseISO(s);
export const toISO = (d: Date) => format(d, "yyyy-MM-dd");
export const shiftISO = (s: string, days: number) => toISO(addDays(parseISO(s), days));
export const daysBetween = (a: string, b: string) => differenceInCalendarDays(parseISO(b), parseISO(a));
/** Start of the week containing `s`; Monday unless the per-device setting says Sunday. */
export const weekStartISO = (s: string, weekStartsOn: 0 | 1 = getPrefs().weekStartsOn) => toISO(startOfWeek(parseISO(s), { weekStartsOn }));
/** date-fns locale for the per-device UI language */
const locale = () => (getLang() === "en" ? enUS : localeId);
export const fmt = (s: string, pattern = "d MMM yyyy") => format(parseISO(s), pattern, { locale: locale() });
export const fmtDate = (d: Date, pattern: string) => format(d, pattern, { locale: locale() });
export const fmtRange = (a: string, b: string) =>
  a.slice(0, 4) === b.slice(0, 4) ? `${fmt(a, "d MMM")} – ${fmt(b)}` : `${fmt(a)} – ${fmt(b)}`;
export const overlaps = (aStart: string, aEnd: string, bStart: string, bEnd: string) =>
  aStart <= bEnd && aEnd >= bStart;
