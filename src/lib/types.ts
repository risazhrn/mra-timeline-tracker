export type TaskStatus = "open" | "done" | "pending";

export interface BusinessUnit {
  id: string;
  name: string;
}

export interface Project {
  id: string;
  name: string;
  description: string | null;
  color: string;
  /** Unit bisnis yang dibantu project ini (via project_business_units). */
  business_units: BusinessUnit[];
}

export interface Task {
  id: string;
  agenda_id: string;
  title: string;
  status: TaskStatus;
  position: number;
}

export interface Agenda {
  id: string;
  project_id: string;
  title: string;
  notes: string | null;
  /** yyyy-MM-dd */
  start_date: string;
  /** yyyy-MM-dd, inclusive */
  end_date: string;
  /** "Need to escalate to": names, shown as tags */
  escalate_to: string[];
  tasks: Task[];
}

/** PostgREST selects. Projects embed their units through the join table. */
export const PROJECT_SELECT = "*, business_units(id, name)";
export const AGENDA_SELECT = "*, tasks(*)";

/** Agenda block status, derived from its tasks (see agendaState in status.ts). */
export type AgendaState = "default" | "pending" | "done";

/** Team-wide color and label per agenda status (table status_styles). */
export interface StatusStyle {
  status: AgendaState;
  label: string;
  /** #rrggbb */
  color: string;
}
