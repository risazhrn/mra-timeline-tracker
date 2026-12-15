"use client";

import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import { supabase, supabaseConfigured } from "@/lib/supabase";
import { toISO } from "@/lib/dates";
import type { DbError, Result } from "@/lib/api";
import { DEFAULT_STATUS_STYLES } from "@/lib/status";
import {
  AGENDA_SELECT,
  PROJECT_SELECT,
  type Agenda,
  type AgendaState,
  type BusinessUnit,
  type Project,
  type StatusStyle,
} from "@/lib/types";
import { TrackerContext, type AgendaDraft, type TrackerCtx } from "./tracker-context";
import { AgendaCard } from "./AgendaCard";
import { AgendaForm } from "./AgendaForm";
import { ConfirmHost, Icon } from "./ui";

const NOT_CONFIGURED =
  "Supabase belum dikonfigurasi: isi NEXT_PUBLIC_SUPABASE_URL dan NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY di .env, lalu restart npm run dev.";

function describe(e: DbError) {
  if (e.code === "42501")
    return "Akses ditolak database (permission denied). Jalankan file di supabase/migrations/ pada SQL Editor Supabase.";
  if (e.code === "PGRST205") return "Tabel belum ada. Jalankan file di supabase/migrations/ pada SQL Editor Supabase.";
  if (e.code === "23505") return "Nama tersebut sudah dipakai.";
  if (e.code === "23514") return "Data tidak valid (nama/judul tidak boleh kosong, warna harus format #rrggbb).";
  return e.message;
}

interface Data {
  units: BusinessUnit[];
  projects: Project[];
  agendas: Agenda[];
  statusStyles: Record<AgendaState, StatusStyle>;
  statusStylesReady: boolean;
  escalateAsList: boolean;
}

/**
 * Loads every unit, project, agenda and task once (the dataset is small) and shares it with all pages.
 * Writes go through `run()`, which refetches afterwards. Also hosts the agenda card and the
 * new-agenda form so any page can open them.
 */
export function DataProvider({ children }: { children: ReactNode }) {
  const [data, setData] = useState<Data>({
    units: [],
    projects: [],
    agendas: [],
    statusStyles: DEFAULT_STATUS_STYLES,
    statusStylesReady: false,
    escalateAsList: true,
  });
  const [loaded, setLoaded] = useState(false);
  const [today, setToday] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(supabaseConfigured ? null : NOT_CONFIGURED);
  const [reloadKey, setReloadKey] = useState(0);
  const [unitFilter, setUnitFilter] = useState("all");
  const [openId, setOpenId] = useState<string | null>(null);
  const [draft, setDraft] = useState<AgendaDraft | null>(null);

  const reload = useCallback(() => setReloadKey((k) => k + 1), []);

  useEffect(() => {
    if (!supabaseConfigured) return;
    let cancelled = false;
    Promise.all([
      supabase.from("business_units").select("*").order("name"),
      supabase.from("projects").select(PROJECT_SELECT).order("created_at"),
      supabase.from("agendas").select(AGENDA_SELECT).order("start_date"),
      supabase.from("status_styles").select("status, label, color"),
    ]).then(([u, p, a, s]) => {
      if (cancelled) return;
      setToday(toISO(new Date()));
      setLoaded(true);
      const err = u.error ?? p.error ?? a.error;
      if (err) return setError(describe(err));
      // Before migration 003, escalate_to is a text column: read it as a comma-separated list.
      const rawAgendas = a.data as (Omit<Agenda, "escalate_to"> & { escalate_to: unknown })[];
      const escalateAsList = rawAgendas.every((ag) => Array.isArray(ag.escalate_to));
      // status_styles is optional: before migration 002 the defaults apply.
      const statusStyles = { ...DEFAULT_STATUS_STYLES };
      for (const row of (s.data ?? []) as StatusStyle[]) if (row.status in statusStyles) statusStyles[row.status] = row;
      setData({
        statusStyles,
        statusStylesReady: !s.error,
        escalateAsList,
        units: u.data as BusinessUnit[],
        projects: p.data as Project[],
        agendas: rawAgendas.map((ag) => ({
          ...ag,
          escalate_to: toNameList(ag.escalate_to),
          tasks: [...ag.tasks].sort((x, y) => x.position - y.position || x.title.localeCompare(y.title)),
        })),
      });
    });
    return () => {
      cancelled = true;
    };
  }, [reloadKey]);

  // Stay in sync automatically: refetch when coming back to the tab and every 30s while it is visible
  // (also rolls `today` over at midnight).
  useEffect(() => {
    const onVisible = () => document.visibilityState === "visible" && reload();
    const timer = window.setInterval(onVisible, 30_000);
    window.addEventListener("focus", reload);
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener("focus", reload);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [reload]);

  const run = useCallback(
    async (p: PromiseLike<Result>) => {
      const { error } = await p;
      if (error) setError(describe(error));
      reload();
      return !error;
    },
    [reload],
  );

  const mutateAgendas = useCallback(
    (fn: (as: Agenda[]) => Agenda[]) => setData((d) => ({ ...d, agendas: fn(d.agendas) })),
    [],
  );

  const ctx = useMemo<TrackerCtx>(() => {
    const projectById = new Map(data.projects.map((p) => [p.id, p]));
    // A filter pointing at a deleted unit falls back to "all".
    const filter = data.units.some((u) => u.id === unitFilter) ? unitFilter : "all";
    const visibleProjects =
      filter === "all" ? data.projects : data.projects.filter((p) => p.business_units.some((u) => u.id === filter));
    const visibleIds = new Set(visibleProjects.map((p) => p.id));
    return {
      ...data,
      loaded,
      today,
      projectById,
      unitFilter: filter,
      setUnitFilter,
      visibleProjects,
      visibleAgendas: data.agendas.filter((a) => visibleIds.has(a.project_id)),
      reload,
      run,
      mutateAgendas,
      openAgenda: setOpenId,
      newAgenda: (d = {}) => setDraft(d),
    };
  }, [data, loaded, today, unitFilter, reload, run, mutateAgendas]);

  const open = openId ? data.agendas.find((a) => a.id === openId) : undefined;

  return (
    <TrackerContext.Provider value={ctx}>
      {children}
      <ConfirmHost />
      {open && <AgendaCard key={open.id} agenda={open} onClose={() => setOpenId(null)} />}
      {draft && (
        <AgendaForm
          draft={draft}
          onClose={() => setDraft(null)}
          onCreated={(id) => {
            setDraft(null);
            setOpenId(id);
          }}
        />
      )}
      {error && (
        <div
          role="alert"
          className="fade-in fixed bottom-4 left-1/2 z-[60] flex w-[min(640px,calc(100%-2rem))] -translate-x-1/2 items-start gap-3 rounded-xl border border-red-300 bg-red-50 px-4 py-3 text-sm text-red-800 shadow-lg dark:border-red-800 dark:bg-red-950 dark:text-red-200"
        >
          <span className="flex-1">{error}</span>
          <button onClick={() => setError(null)} aria-label="Tutup pesan" className="shrink-0 opacity-70 hover:opacity-100">
            <Icon.X />
          </button>
        </div>
      )}
    </TrackerContext.Provider>
  );
}

function toNameList(v: unknown): string[] {
  if (Array.isArray(v)) return v.filter((x): x is string => typeof x === "string" && x.trim() !== "");
  if (typeof v === "string")
    return v
      .split(/[,;]/)
      .map((s) => s.trim())
      .filter(Boolean);
  return [];
}
