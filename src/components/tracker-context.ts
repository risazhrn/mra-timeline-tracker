"use client";

import { createContext, useContext } from "react";
import type { Result } from "@/lib/api";
import type { Agenda, AgendaState, BusinessUnit, Project, StatusStyle } from "@/lib/types";
import type { Prefs } from "@/lib/prefs";
import type { ToastOpts } from "./Toast";

export interface AgendaDraft {
  project_id?: string;
  start_date?: string;
  end_date?: string;
}

/** Toast shown when a write succeeds: a message or full toast options. */
export type RunSuccess = string | ToastOpts;

/** Hide rows now, show an "Urungkan" toast, and run `commit` (the real delete) after 5s unless undone. */
export type RemoveLater = (o: { ids: string[]; message: string; commit: () => PromiseLike<Result> }) => void;

export interface TrackerCtx {
  units: BusinessUnit[];
  projects: Project[];
  agendas: Agenda[];
  /** false until the first fetch finishes */
  loaded: boolean;
  /** yyyy-MM-dd, set on the client after the first fetch (null before) */
  today: string | null;
  projectById: Map<string, Project>;
  /** Team-wide color + label per agenda status (defaults until loaded). */
  statusStyles: Record<AgendaState, StatusStyle>;
  /** false when the status_styles table is missing (migration 002 not run) */
  statusStylesReady: boolean;
  /** false while agendas.escalate_to is still the old text column (migration 003 not run) */
  escalateAsList: boolean;

  /** "all" or a business unit id; applied by visibleProjects / visibleAgendas */
  unitFilter: string;
  setUnitFilter: (id: string) => void;
  visibleProjects: Project[];
  visibleAgendas: Agenda[];

  reload: () => void;
  /** Await a write, toast its error (or `success`), then refetch. Resolves true on success. */
  run: (p: PromiseLike<Result>, success?: RunSuccess) => Promise<boolean>;
  removeLater: RemoveLater;
  /** per-device settings (Pengaturan) */
  prefs: Prefs;
  /** Optimistic local edit of agendas before the write lands. */
  mutateAgendas: (fn: (as: Agenda[]) => Agenda[]) => void;

  openAgenda: (id: string) => void;
  newAgenda: (draft?: AgendaDraft) => void;
}

export const TrackerContext = createContext<TrackerCtx | null>(null);

export function useTracker() {
  const ctx = useContext(TrackerContext);
  if (!ctx) throw new Error("useTracker must be used inside <DataProvider>");
  return ctx;
}
