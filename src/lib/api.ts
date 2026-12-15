import { supabase } from "./supabase";
import type { Agenda, StatusStyle, Task } from "./types";

export type DbError = { message: string; code?: string };
export type Result<T = unknown> = { error: DbError | null; data?: T | null };

/** All writes. Each returns a Supabase-style `{ error }` so callers can pass it to `run()`. */
export const api = {
  // Business units
  createUnit: (name: string) => supabase.from("business_units").insert({ name }),
  renameUnit: (id: string, name: string) => supabase.from("business_units").update({ name }).eq("id", id),
  // project_business_units rows cascade on delete
  deleteUnit: (id: string) => supabase.from("business_units").delete().eq("id", id),

  // Projects
  async createProject(
    p: { name: string; description: string | null; color: string },
    unitIds: string[],
  ): Promise<Result<{ id: string }>> {
    const { data, error } = await supabase.from("projects").insert(p).select("id").single();
    if (error) return { error };
    if (unitIds.length) {
      const r = await supabase
        .from("project_business_units")
        .insert(unitIds.map((business_unit_id) => ({ project_id: data.id, business_unit_id })));
      if (r.error) return { error: r.error };
    }
    return { error: null, data };
  },

  async updateProject(
    id: string,
    p: { name: string; description: string | null; color: string },
    unitIds: string[],
    prevUnitIds: string[],
  ): Promise<Result> {
    const r1 = await supabase.from("projects").update(p).eq("id", id);
    if (r1.error) return r1;
    const removed = prevUnitIds.filter((u) => !unitIds.includes(u));
    const added = unitIds.filter((u) => !prevUnitIds.includes(u));
    if (removed.length) {
      const r = await supabase
        .from("project_business_units")
        .delete()
        .eq("project_id", id)
        .in("business_unit_id", removed);
      if (r.error) return r;
    }
    if (added.length) {
      const r = await supabase
        .from("project_business_units")
        .insert(added.map((business_unit_id) => ({ project_id: id, business_unit_id })));
      if (r.error) return r;
    }
    return { error: null };
  },

  // agendas and tasks cascade on delete
  deleteProject: (id: string) => supabase.from("projects").delete().eq("id", id),

  // Agendas
  createAgenda: (a: Pick<Agenda, "project_id" | "title" | "start_date" | "end_date" | "notes">) =>
    supabase.from("agendas").insert(a).select("id").single(),
  updateAgenda: (id: string, patch: Partial<Omit<Agenda, "id" | "tasks">>) =>
    supabase.from("agendas").update(patch).eq("id", id),
  deleteAgenda: (id: string) => supabase.from("agendas").delete().eq("id", id),
  /** `asList` false = old text column (migration 003 not run): store the names comma-separated. */
  setEscalation: (id: string, names: string[], asList: boolean) =>
    supabase
      .from("agendas")
      .update({ escalate_to: asList ? names : names.join(", ") || null })
      .eq("id", id),

  // Tasks
  createTask: (agenda_id: string, title: string, position: number) =>
    supabase.from("tasks").insert({ agenda_id, title, position }),
  updateTask: (id: string, patch: Partial<Pick<Task, "title" | "status" | "position">>) =>
    supabase.from("tasks").update(patch).eq("id", id),
  deleteTask: (id: string) => supabase.from("tasks").delete().eq("id", id),

  // Status colors (team-wide)
  saveStatusStyles: (styles: StatusStyle[]) =>
    supabase.from("status_styles").upsert(styles.map(({ status, label, color }) => ({ status, label, color }))),
};
