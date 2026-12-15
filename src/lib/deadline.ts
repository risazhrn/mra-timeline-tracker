import type { Agenda } from "./types";
import { agendaState } from "./status";
import { daysBetween } from "./dates";

/** Agendas ending within this many days (and not done) get a "near deadline" warning. */
export const SOON_DAYS = 3;

export type DeadlineLevel = "overdue" | "soon";
export interface Deadline {
  level: DeadlineLevel;
  /** days until end_date (negative when overdue) */
  days: number;
  label: string;
}

/** Warning for an unfinished agenda whose end date has passed or is close; null otherwise. */
export function deadlineOf(a: Pick<Agenda, "end_date" | "tasks">, today: string): Deadline | null {
  if (agendaState(a.tasks) === "done") return null;
  const days = daysBetween(today, a.end_date);
  if (days < 0) return { level: "overdue", days, label: `Telat ${-days} hari` };
  if (days <= SOON_DAYS) return { level: "soon", days, label: days === 0 ? "Deadline hari ini" : `H-${days}` };
  return null;
}

export const DEADLINE_CLS: Record<DeadlineLevel, string> = {
  overdue: "bg-red-500 text-white",
  soon: "bg-amber-400 text-amber-950",
};
