"use client";

import { useEffect, useRef, useState } from "react";
import { addMonths } from "date-fns";
import type { Agenda, Project } from "@/lib/types";
import { taskCounts } from "@/lib/status";
import { deadlineOf } from "@/lib/deadline";
import { fmt, fmtDate } from "@/lib/dates";
import { Roadmap, RoadmapLegend } from "./Roadmap";
import { Icon, IconButton } from "./ui";
import { L, T } from "@/lib/i18n";

/** Unscaled layout of the presentation roadmap; it is then scaled to fill the screen. */
const LABEL_W = 300;
const MONTH_W = 200;
const MIN_S = 0.5;
const MAX_S = 3;
const clampS = (s: number) =>
  Math.round(Math.max(MIN_S, Math.min(MAX_S, s)) * 100) / 100;

interface Fit {
  /** auto scale that fits both the width and the height of the stage */
  s: number;
  /** stage size (px, inside padding) */
  W: number;
  H: number;
  /** unscaled height of the roadmap card */
  hn: number;
}

/**
 * Full-screen roadmap for meetings. Uses the browser's fullscreen on <html> (so the agenda card,
 * which lives outside this overlay, can still open on top). The roadmap is laid out at an
 * unscaled width of stage/scale and scaled with a transform so it always fills the screen; the
 * scale is re-measured whenever the stage or the content resizes (fullscreen, window, data).
 * Manual zoom overrides it (scrolls when larger). Keys: ← → geser bulan, + − zoom, 0 pas layar, Esc keluar.
 */
export function RoadmapPresentation({
  from,
  months,
  onShift,
  onMonths,
  projects,
  agendas,
  today,
  onOpen,
  onClose,
}: {
  from: Date;
  months: number;
  onShift: (delta: number) => void;
  onMonths: (m: number) => void;
  projects: Project[];
  agendas: Agenda[];
  today: string;
  onOpen: (id: string) => void;
  onClose: () => void;
}) {
  const stageRef = useRef<HTMLDivElement>(null);
  const innerRef = useRef<HTMLDivElement>(null);
  const minW = months * MONTH_W + LABEL_W + 24; // + Roadmap padding
  const [fit, setFit] = useState<Fit>({ s: 1, W: 0, H: 0, hn: 0 });
  /** null = automatic fit */
  const [manual, setManual] = useState<number | null>(null);
  const zoom = manual ?? fit.s;
  // Unscaled width. In "fit" mode it is fixed at the roadmap's minimum: if it followed the scale, the
  // height (wrapping unit chips) would change the scale, which changes the width again -> flicker.
  // With a manual zoom the content may fill the stage width, since the zoom doesn't depend on the height.
  const innerW = manual !== null && fit.W ? Math.max(minW, Math.floor(fit.W / zoom)) : minW;
  const setZ = (z: number) => setManual(clampS(z));

  useEffect(() => {
    const stage = stageRef.current;
    const inner = innerRef.current;
    if (!stage || !inner) return;
    const measure = () => {
      const cs = getComputedStyle(stage);
      const W =
        stage.clientWidth -
        parseFloat(cs.paddingLeft) -
        parseFloat(cs.paddingRight);
      const H =
        stage.clientHeight -
        parseFloat(cs.paddingTop) -
        parseFloat(cs.paddingBottom);
      const hn = inner.offsetHeight; // layout size, unaffected by the transform
      // rounded down to 0.5% steps so subpixel changes can't make it oscillate
      const s = clampS(Math.floor(Math.min(W / minW, hn ? H / hn : MAX_S) * 200) / 200);
      setFit((p) =>
        Math.abs(p.s - s) < 0.01 &&
        p.W === W &&
        p.H === H &&
        Math.abs(p.hn - hn) < 2
          ? p
          : { s, W, H, hn },
      );
    };
    const ro = new ResizeObserver(measure);
    ro.observe(stage);
    ro.observe(inner);
    return () => ro.disconnect();
  }, [minW]);

  // enter browser fullscreen; leaving it (Esc / F11) ends the presentation
  useEffect(() => {
    const el = document.documentElement;
    el.requestFullscreen?.().catch(() => {});
    const onChange = () => !document.fullscreenElement && onClose();
    document.addEventListener("fullscreenchange", onChange);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("fullscreenchange", onChange);
      document.body.style.overflow = prev;
      if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    };
  }, [onClose]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (document.querySelector('[role="dialog"]')) return; // agenda card open
      if (e.key === "Escape") onClose();
      else if (e.key === "ArrowLeft") onShift(-1);
      else if (e.key === "ArrowRight") onShift(1);
      else if (e.key === "+" || e.key === "=")
        setManual((m) => clampS((m ?? fit.s) + 0.1));
      else if (e.key === "-") setManual((m) => clampS((m ?? fit.s) - 0.1));
      else if (e.key === "0") setManual(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose, onShift, fit.s]);

  const counts = taskCounts(agendas.flatMap((a) => a.tasks));
  const late = agendas.filter(
    (a) => deadlineOf(a, today)?.level === "overdue",
  ).length;
  const soon = agendas.filter(
    (a) => deadlineOf(a, today)?.level === "soon",
  ).length;

  return (
    <div className="backdrop fixed inset-0 z-[45] flex flex-col bg-bg">
      {/* presenter bar */}
      <header className="flex flex-wrap items-center gap-3 border-b border-line bg-surface/80 px-5 py-3 backdrop-blur">
        <span className="grid h-9 w-9 place-items-center rounded-xl bg-gradient-to-br from-accent to-indigo-500 text-sm font-extrabold text-white">
          M
        </span>
        <div className="min-w-0">
          <div className="text-[1.067rem] font-extrabold leading-tight">
            Roadmap MRA Group
          </div>
          <div className="text-[0.733rem] text-muted">
            {fmtDate(from, "MMMM yyyy")}
            {months > 1 &&
              ` – ${fmtDate(addMonths(from, months - 1), "MMMM yyyy")}`}{" "}
            · {L("per", "as of")} {fmt(today, "d MMMM yyyy")}
          </div>
        </div>
        <div className="ml-2 hidden items-center gap-4 text-[0.8rem] md:flex">
          <span>
            <b className="text-[1rem]">{counts.pct}%</b>{" "}
            <span className="text-muted">{L("selesai", "done")}</span>
          </span>
          {soon > 0 && (
            <span className="rounded-full bg-amber-400/20 px-2 py-0.5 font-bold text-amber-700 dark:text-amber-300">
              {soon} {T.soon()}
            </span>
          )}
          {late > 0 && (
            <span className="rounded-full bg-red-500/15 px-2 py-0.5 font-bold text-red-600 dark:text-red-400">
              {late} {T.overdue()}
            </span>
          )}
        </div>
        <div className="flex-1" />
        <div className="flex items-center gap-1">
          <IconButton label={L("Mundur 1 bulan (←)", "Back 1 month (←)")} onClick={() => onShift(-1)}>
            <Icon.ChevronLeft />
          </IconButton>
          <IconButton label={L("Maju 1 bulan (→)", "Forward 1 month (→)")} onClick={() => onShift(1)}>
            <Icon.ChevronRight />
          </IconButton>
        </div>
        <div className="flex rounded-full border border-line bg-surface-2 p-0.5">
          {[1, 3, 6, 12].map((m) => (
            <button
              key={m}
              onClick={() => {
                onMonths(m);
                setManual(null);
              }}
              className={`h-7 rounded-full px-2.5 text-[0.733rem] font-bold transition ${months === m ? "bg-accent text-on-accent" : "text-muted hover:text-ink"}`}
            >
              {T.months(m)}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-1 rounded-full border border-line bg-surface-2 p-0.5">
          <button
            onClick={() => setZ(zoom - 0.1)}
            aria-label={L("Perkecil (−)", "Zoom out (−)")}
            className="grid h-7 w-7 place-items-center rounded-full text-muted hover:bg-surface hover:text-ink"
          >
            <Icon.Minus className="h-3.5 w-3.5" />
          </button>
          <button
            onClick={() => setManual(null)}
            title={L("Pas layar (0)", "Fit to screen (0)")}
            className={`h-7 min-w-14 rounded-full px-2 text-[0.733rem] font-bold tabular-nums hover:bg-surface ${manual === null ? "text-accent" : ""}`}
          >
            {manual === null ? L("Pas layar", "Fit") : `${Math.round(zoom * 100)}%`}
          </button>
          <button
            onClick={() => setZ(zoom + 0.1)}
            aria-label={L("Perbesar (+)", "Zoom in (+)")}
            className="grid h-7 w-7 place-items-center rounded-full text-muted hover:bg-surface hover:text-ink"
          >
            <Icon.Plus className="h-3.5 w-3.5" />
          </button>
        </div>
        <button
          onClick={onClose}
          className="flex h-9 items-center gap-1.5 rounded-full bg-ink px-4 text-[0.8rem] font-bold text-bg transition hover:opacity-90"
        >
          <Icon.X /> {L("Keluar", "Exit")}
        </button>
      </header>

      {/* stage: the wrapper takes the scaled size (for scrolling when zoomed in) and centers it */}
      <div
        ref={stageRef}
        // In fit mode the content always fits, so no scrollbars: a scrollbar appearing would shrink the
        // stage, change the scale and disappear again (flicker).
        className={`flex min-h-0 flex-1 p-3 sm:p-5 ${manual === null ? "overflow-hidden" : "overflow-auto"}`}
      >
        <div
          className="m-auto shrink-0"
          style={{ width: innerW * zoom, height: (fit.hn || 0) * zoom }}
        >
          <div
            ref={innerRef}
            className="card overflow-hidden rounded-3xl border border-line bg-surface"
            style={{
              width: innerW,
              transform: `scale(${zoom})`,
              transformOrigin: "top left",
            }}
          >
            <Roadmap
              key={`${from.toISOString()}-${months}`}
              from={from}
              months={months}
              projects={projects}
              agendas={agendas}
              today={today}
              onOpen={onOpen}
              monthWidth={MONTH_W}
              labelWidth={LABEL_W}
            />
          </div>
        </div>
      </div>

      <footer className="flex flex-wrap items-center gap-3 border-t border-line bg-surface/80 px-5 py-2.5 backdrop-blur">
        <RoadmapLegend />
        <span className="flex-1" />
        <span className="hidden text-[0.667rem] text-faint sm:inline">
          {L("← → geser · + − zoom · 0 pas layar · Esc keluar", "← → shift · + − zoom · 0 fit · Esc exit")}
        </span>
      </footer>
    </div>
  );
}
