import type { AgendaState, StatusStyle, Task, TaskStatus } from "./types";

export type { AgendaState };

export const AGENDA_STATES: AgendaState[] = ["default", "pending", "done"];

/**
 * Status block agenda (calendar, roadmap, card, dashboard):
 * - ada task pending          → "pending"
 * - semua task done (min. 1)  → "done"
 * - selain itu                → "default"
 * Warna & label tiap status diatur tim di halaman Pengaturan (tabel status_styles).
 */
export function agendaState(tasks: Pick<Task, "status">[] = []): AgendaState {
  if (tasks.some((t) => t.status === "pending")) return "pending";
  if (tasks.length > 0 && tasks.every((t) => t.status === "done")) return "done";
  return "default";
}

/** Used until status_styles is loaded, or if migration 002 has not been run yet. */
export const DEFAULT_STATUS_STYLES: Record<AgendaState, StatusStyle> = {
  default: { status: "default", label: "Belum selesai", color: "#ffffff" },
  pending: { status: "pending", label: "Ada pending", color: "#fdba74" },
  done: { status: "done", label: "Semua selesai", color: "#86efac" },
};

/** Klik checkbox: kosong → centang → strip → kosong */
export function nextTaskStatus(s: TaskStatus): TaskStatus {
  return s === "open" ? "done" : s === "done" ? "pending" : "open";
}

export function taskCounts(tasks: Pick<Task, "status">[] = []) {
  const total = tasks.length;
  const done = tasks.filter((t) => t.status === "done").length;
  const pending = tasks.filter((t) => t.status === "pending").length;
  return { total, done, pending, pct: total ? Math.round((done / total) * 100) : 0 };
}
