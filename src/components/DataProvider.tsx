"use client";

import { Fragment, useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { getPrefs, usePrefs } from "@/lib/prefs";
import { L, setActiveLang, T } from "@/lib/i18n";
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
import { TrackerContext, type AgendaDraft, type RemoveLater, type RunSuccess, type TrackerCtx } from "./tracker-context";
import { toast, ToastHost } from "./Toast";
import { AgendaCard } from "./AgendaCard";
import { AgendaForm } from "./AgendaForm";
import { ConfirmHost } from "./ui";

const NOT_CONFIGURED = () =>
  L(
    "Supabase belum dikonfigurasi: isi NEXT_PUBLIC_SUPABASE_URL dan NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY di .env, lalu restart npm run dev.",
    "Supabase is not configured: set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY in .env, then restart npm run dev.",
  );

function describe(e: DbError) {
  if (e.code === "42501")
    return L(
      "Akses ditolak database (permission denied). Jalankan file di supabase/migrations/ pada SQL Editor Supabase.",
      "Database access denied (permission denied). Run the files in supabase/migrations/ in the Supabase SQL Editor.",
    );
  if (e.code === "PGRST205") return L("Tabel belum ada. Jalankan file di supabase/migrations/ pada SQL Editor Supabase.", "Table missing. Run the files in supabase/migrations/ in the Supabase SQL Editor.");
  if (e.code === "23505") return L("Nama tersebut sudah dipakai.", "That name is already taken.");
  if (e.code === "23514") return L("Data tidak valid (nama/judul tidak boleh kosong, warna harus format #rrggbb).", "Invalid data (name/title can't be empty, color must be #rrggbb).");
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
  const [reloadKey, setReloadKey] = useState(0);
  const [unitFilter, setUnitFilter] = useState("all");
  const [openId, setOpenId] = useState<string | null>(null);
  const [draft, setDraft] = useState<AgendaDraft | null>(null);
  /** ids removed optimistically and waiting for their undo window to pass */
  const [hidden, setHidden] = useState<ReadonlySet<string>>(new Set());
  const pending = useRef(new Map<number, () => PromiseLike<Result>>());
  const prefs = usePrefs();
  const router = useRouter();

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
      if (err) return void toast({ message: describe(err), tone: "error", key: "load" });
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

  useEffect(() => {
    if (!supabaseConfigured) toast({ message: NOT_CONFIGURED(), tone: "error", duration: 0, key: "config" });
  }, []);

  // Open the preferred start page when the app is launched on "/" (once per browser session).
  useEffect(() => {
    const start = getPrefs().startPage;
    if (start !== "/" && window.location.pathname === "/" && !sessionStorage.getItem("started")) router.replace(start);
    sessionStorage.setItem("started", "1");
  }, [router]);

  // Stay in sync automatically: refetch when coming back to the tab and every `syncSeconds` while it
  // is visible (also rolls `today` over at midnight). 0 = only on focus.
  useEffect(() => {
    const onVisible = () => document.visibilityState === "visible" && reload();
    const timer = prefs.syncSeconds > 0 ? window.setInterval(onVisible, prefs.syncSeconds * 1000) : undefined;
    window.addEventListener("focus", reload);
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener("focus", reload);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [reload, prefs.syncSeconds]);

  // Deletes still inside their undo window are committed if the page is closed.
  useEffect(() => {
    const flush = () => pending.current.forEach((commit) => void commit());
    window.addEventListener("pagehide", flush);
    return () => window.removeEventListener("pagehide", flush);
  }, []);

  const run = useCallback(
    async (p: PromiseLike<Result>, success?: RunSuccess) => {
      const { error } = await p;
      if (error) toast({ message: describe(error), tone: "error" });
      else if (success) toast(typeof success === "string" ? { message: success } : success);
      reload();
      return !error;
    },
    [reload],
  );

  const removeLater = useCallback<RemoveLater>(
    ({ ids, message, commit }) => {
      const unhide = () =>
        setHidden((h) => {
          const n = new Set(h);
          ids.forEach((id) => n.delete(id));
          return n;
        });
      setHidden((h) => new Set([...h, ...ids]));
      const timer = window.setTimeout(async () => {
        pending.current.delete(timer);
        const { error } = await commit();
        if (error) {
          toast({ message: describe(error), tone: "error" });
          unhide();
        }
        reload();
      }, 5000);
      pending.current.set(timer, commit);
      toast({
        message,
        duration: 5000,
        action: {
          label: T.undo(),
          onClick: () => {
            window.clearTimeout(timer);
            pending.current.delete(timer);
            unhide();
            toast({ message: L("Penghapusan dibatalkan", "Delete undone"), tone: "info" });
          },
        },
      });
    },
    [reload],
  );

  const mutateAgendas = useCallback(
    (fn: (as: Agenda[]) => Agenda[]) => setData((d) => ({ ...d, agendas: fn(d.agendas) })),
    [],
  );

  const ctx = useMemo<TrackerCtx>(() => {
    // Hide rows waiting in an undo window.
    const units = data.units.filter((u) => !hidden.has(u.id));
    const projects = data.projects
      .filter((p) => !hidden.has(p.id))
      .map((p) => (p.business_units.some((u) => hidden.has(u.id)) ? { ...p, business_units: p.business_units.filter((u) => !hidden.has(u.id)) } : p));
    const agendas = data.agendas
      .filter((a) => !hidden.has(a.id) && !hidden.has(a.project_id))
      .map((a) => (a.tasks.some((t) => hidden.has(t.id)) ? { ...a, tasks: a.tasks.filter((t) => !hidden.has(t.id)) } : a));
    const projectById = new Map(projects.map((p) => [p.id, p]));
    // A filter pointing at a deleted unit falls back to "all".
    const filter = units.some((u) => u.id === unitFilter) ? unitFilter : "all";
    const visibleProjects = filter === "all" ? projects : projects.filter((p) => p.business_units.some((u) => u.id === filter));
    const visibleIds = new Set(visibleProjects.map((p) => p.id));
    return {
      ...data,
      units,
      projects,
      agendas,
      prefs,
      loaded,
      today,
      projectById,
      unitFilter: filter,
      setUnitFilter,
      visibleProjects,
      visibleAgendas: agendas.filter((a) => visibleIds.has(a.project_id)),
      reload,
      run,
      removeLater,
      mutateAgendas,
      openAgenda: setOpenId,
      newAgenda: (d = {}) => setDraft(d),
    };
  }, [data, hidden, prefs, loaded, today, unitFilter, reload, run, removeLater, mutateAgendas]);

  const openRaw = openId && !hidden.has(openId) ? data.agendas.find((a) => a.id === openId) : undefined;
  const open = openRaw && { ...openRaw, tasks: openRaw.tasks.filter((t) => !hidden.has(t.id)) };

  setActiveLang(prefs.lang);
  return (
    <TrackerContext.Provider value={ctx}>
      {/* Remount everything when the language changes, so every L() call renders again. */}
      <Fragment key={prefs.lang}>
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
      <ToastHost />
      </Fragment>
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
