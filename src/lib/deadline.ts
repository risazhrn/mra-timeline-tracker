import type { Agenda } from "./types";
import { agendaState } from "./status";
import { daysBetween } from "./dates";
import { getPrefs } from "./prefs";
import { L } from "./i18n";

/** Default threshold; the live value is the per-device setting `soonDays` (Pengaturan → Deadline). */
export const SOON_DAYS = 3;

export type DeadlineLevel = "overdue" | "soon";
export interface Deadline {
  level: DeadlineLevel;
  /** days until end_date (negative when overdue) */
  days: number;
  label: string;
}

/** Warning for an unfinished agenda whose end date has passed or is close; null otherwise. */
export function deadlineOf(a: Pick<Agenda, "end_date" | "tasks">, today: string, soon = getPrefs().soonDays): Deadline | null {
  if (agendaState(a.tasks) === "done") return null;
  const days = daysBetween(today, a.end_date);
  if (days < 0) return { level: "overdue", days, label: L(`Telat ${-days} hari`, `${-days}d overdue`) };
  if (days <= soon) return { level: "soon", days, label: days === 0 ? L("Deadline hari ini", "Due today") : L(`H-${days}`, `${days}d left`) };
  return null;
}

export const DEADLINE_CLS: Record<DeadlineLevel, string> = {
  overdue: "bg-red-500 text-white",
  soon: "bg-amber-400 text-amber-950",
};
