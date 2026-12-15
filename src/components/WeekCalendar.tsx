"use client";

import { useRef, useState } from "react";
import { getDaysInMonth } from "date-fns";
import type { Agenda, Project } from "@/lib/types";
import { agendaState, taskCounts } from "@/lib/status";
import { blockStyle } from "@/lib/color";
import { deadlineOf } from "@/lib/deadline";
import { daysBetween, fmtDate, shiftISO } from "@/lib/dates";
import { useTracker } from "./tracker-context";
import { Icon, UnitChips } from "./ui";

type Mode = "move" | "start" | "end";
interface Drag {
  agenda: Agenda;
  mode: Mode;
  anchor: string;
  delta: number;
  startX: number;
  moved: boolean;
  track: { left: number; width: number };
}

const LANE_H = 30;

function applyDrag(a: Agenda, mode: Mode, delta: number): Agenda {
  if (!delta) return a;
  if (mode === "move") return { ...a, start_date: shiftISO(a.start_date, delta), end_date: shiftISO(a.end_date, delta) };
  if (mode === "start") {
    const s = shiftISO(a.start_date, delta);
    return { ...a, start_date: s <= a.end_date ? s : a.end_date };
  }
  const e = shiftISO(a.end_date, delta);
  return { ...a, end_date: e >= a.start_date ? e : a.start_date };
}

/**
 * Month view in four equal week columns (Week 1 = 1–7, 2 = 8–14, 3 = 15–21, 4 = 22–end of month),
 * one row per project. Inside a week, bars are placed by day, so Week 4 packs 7–10 days.
 * Drag a bar to move it, drag its ends to resize, click to open the card,
 * double-click an empty spot to add an agenda for that project on that day.
 */
export function WeekCalendar({
  month,
  projects,
  agendas,
  today,
  onOpen,
  onReschedule,
  onCreateAt,
}: {
  month: Date;
  projects: Project[];
  agendas: Agenda[];
  today: string;
  onOpen: (id: string) => void;
  onReschedule: (a: Agenda, start: string, end: string) => void;
  onCreateAt: (projectId: string, date: string) => void;
}) {
  const { statusStyles } = useTracker();
  const [drag, setDrag] = useState<Drag | null>(null);
  const dragRef = useRef<Drag | null>(null);

  const dim = getDaysInMonth(month);
  const monthKey = fmtDate(month, "yyyy-MM");
  const iso = (day: number) => `${monthKey}-${String(day).padStart(2, "0")}`;
  const monthStart = iso(1);
  const monthEnd = iso(dim);
  const weeks: [number, number][] = [
    [1, 7],
    [8, 14],
    [15, 21],
    [22, dim],
  ];

  /** Horizontal position (0–1) of the start of `day`; day = dim + 1 is the right edge. */
  const frac = (day: number) => {
    const w = day > 21 ? 3 : Math.floor((day - 1) / 7);
    const [a, b] = weeks[w];
    return (w + (day - a) / (b - a + 1)) / 4;
  };
  /** Inverse of frac: the day under a horizontal position. */
  const dayAt = (f: number) => {
    const x = Math.min(Math.max(f, 0), 0.99999) * 4;
    const w = Math.floor(x);
    const [a, b] = weeks[w];
    return a + Math.floor((x - w) * (b - a + 1));
  };

  const shown = agendas.map((a) => (drag && drag.agenda.id === a.id ? applyDrag(a, drag.mode, drag.delta) : a));
  const todayIn = today >= monthStart && today <= monthEnd;
  const todayDay = Number(today.slice(8));
  const todayWeek = todayDay > 21 ? 3 : Math.floor((todayDay - 1) / 7);

  function trackOf(el: Element) {
    const r = el.closest("[data-track]")!.getBoundingClientRect();
    return { left: r.left, width: r.width };
  }

  function onPointerDown(e: React.PointerEvent, agenda: Agenda, mode: Mode) {
    if (e.button !== 0) return;
    e.stopPropagation();
    const track = trackOf(e.currentTarget);
    e.currentTarget.setPointerCapture(e.pointerId);
    const anchor = iso(dayAt((e.clientX - track.left) / track.width));
    const d = { agenda, mode, anchor, delta: 0, startX: e.clientX, moved: false, track };
    dragRef.current = d;
    setDrag(d);
  }

  function onPointerMove(e: React.PointerEvent) {
    const d = dragRef.current;
    if (!d) return;
    const moved = d.moved || Math.abs(e.clientX - d.startX) > 5;
    const delta = daysBetween(d.anchor, iso(dayAt((e.clientX - d.track.left) / d.track.width)));
    if (moved !== d.moved || delta !== d.delta) {
      const next = { ...d, moved, delta };
      dragRef.current = next;
      setDrag(next);
    }
  }

  function onPointerUp() {
    const d = dragRef.current;
    dragRef.current = null;
    setDrag(null);
    if (!d) return;
    if (!d.moved) {
      if (d.mode === "move") onOpen(d.agenda.id);
      return;
    }
    if (!d.delta) return;
    const u = applyDrag(d.agenda, d.mode, d.delta);
    onReschedule(d.agenda, u.start_date, u.end_date);
  }

  const monthShort = fmtDate(month, "MMM");

  return (
    <div className="overflow-x-auto">
      <div className="min-w-200 select-none" onPointerMove={onPointerMove} onPointerUp={onPointerUp} onPointerCancel={onPointerUp}>
        {/* header */}
        <div className="flex border-b border-line">
          <div className="w-44 shrink-0 px-4 py-2 text-[10px] font-bold uppercase tracking-widest text-faint">Project</div>
          <div className="grid flex-1 grid-cols-4">
            {weeks.map(([a, b], i) => (
              <div key={i} className={`border-l border-line px-3 py-2 transition-colors ${todayIn && todayWeek === i ? "bg-accent-soft/60" : ""}`}>
                <div className={`text-xs font-bold ${todayIn && todayWeek === i ? "text-accent-ink" : ""}`}>Week {i + 1}</div>
                <div className="text-[10px] text-muted">
                  {a}–{b} {monthShort}
                </div>
              </div>
            ))}
          </div>
        </div>

        {projects.length === 0 && <div className="px-4 py-10 text-center text-xs text-muted">Belum ada project untuk filter ini.</div>}

        {projects.map((p) => {
          const lanes: string[] = [];
          const bars = shown
            .filter((a) => a.project_id === p.id && a.start_date <= monthEnd && a.end_date >= monthStart)
            .sort((x, y) => x.start_date.localeCompare(y.start_date))
            .map((a) => {
              let lane = lanes.findIndex((end) => end < a.start_date);
              if (lane === -1) lane = lanes.push(a.end_date) - 1;
              else lanes[lane] = a.end_date;
              const contL = a.start_date < monthStart;
              const contR = a.end_date > monthEnd;
              const s = contL ? 1 : Number(a.start_date.slice(8));
              const e = contR ? dim : Number(a.end_date.slice(8));
              return { a, lane, contL, contR, left: frac(s) * 100, width: (frac(e + 1) - frac(s)) * 100 };
            });
          const rows = Math.max(1, lanes.length);

          return (
            <div key={p.id} className="flex border-b border-line last:border-b-0">
              <div className="flex w-44 shrink-0 flex-col justify-center gap-1 px-4 py-2">
                <div className="flex items-center gap-2">
                  <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: p.color }} />
                  <span className="truncate text-xs font-bold" title={p.name}>
                    {p.name}
                  </span>
                </div>
                <UnitChips units={p.business_units} />
              </div>
              <div
                data-track
                className="relative flex-1 cursor-cell"
                style={{ height: rows * LANE_H + 16 }}
                onDoubleClick={(e) => {
                  if (e.target !== e.currentTarget) return;
                  const r = e.currentTarget.getBoundingClientRect();
                  onCreateAt(p.id, iso(dayAt((e.clientX - r.left) / r.width)));
                }}
                title="Double-click untuk tambah agenda di project ini"
              >
                {todayIn && (
                  <div className="pointer-events-none absolute inset-y-0 bg-accent-soft/40" style={{ left: `${todayWeek * 25}%`, width: "25%" }} />
                )}
                {[1, 2, 3].map((i) => (
                  <div key={i} className="pointer-events-none absolute inset-y-0 border-l border-line" style={{ left: `${i * 25}%` }} />
                ))}
                {todayIn && (
                  <div
                    className="pointer-events-none absolute inset-y-0 z-[5] border-l-2 border-accent/70"
                    style={{ left: `${((frac(todayDay) + frac(todayDay + 1)) / 2) * 100}%` }}
                  />
                )}
                {bars.map(({ a, lane, contL, contR, left, width }) => {
                  const state = agendaState(a.tasks);
                  const { done, total } = taskCounts(a.tasks);
                  const dragging = drag?.agenda.id === a.id;
                  const dl = deadlineOf(a, today);
                  return (
                    <button
                      key={a.id}
                      type="button"
                      data-block
                      onPointerDown={(e) => onPointerDown(e, a, "move")}
                      onClick={(e) => e.detail === 0 && onOpen(a.id)}
                      title={`${a.title} · ${a.start_date} s/d ${a.end_date}${dl ? ` · ${dl.label}` : ""}${a.escalate_to.length ? ` · Escalate: ${a.escalate_to.join(", ")}` : ""}`}
                      className={`absolute flex items-center gap-1.5 overflow-hidden whitespace-nowrap border px-2 text-left text-[11px] font-bold shadow-sm transition-[filter,box-shadow,transform] hover:-translate-y-px hover:shadow-md hover:brightness-[.98] ${
                        dragging ? "z-10 cursor-grabbing opacity-90 ring-2 ring-accent" : dl?.level === "overdue" ? "cursor-grab ring-2 ring-red-500/80" : dl?.level === "soon" ? "cursor-grab ring-2 ring-amber-400" : "cursor-grab"
                      }`}
                      style={{
                        ...blockStyle(statusStyles[state].color),
                        top: 8 + lane * LANE_H,
                        height: LANE_H - 6,
                        left: `calc(${left}% + ${contL ? 0 : 3}px)`,
                        width: `calc(${width}% - ${(contL ? 0 : 3) + (contR ? 0 : 3)}px)`,
                        borderRadius: `${contL ? 0 : 8}px ${contR ? 0 : 8}px ${contR ? 0 : 8}px ${contL ? 0 : 8}px`,
                      }}
                    >
                      {!contL && (
                        <span
                          aria-hidden="true"
                          onPointerDown={(e) => onPointerDown(e, a, "start")}
                          className="absolute inset-y-0 left-0 w-2 cursor-ew-resize"
                        />
                      )}
                      {dl?.level === "overdue" && <span className="stripes pointer-events-none absolute inset-0" />}
                      {dl && (
                        <span className={`relative shrink-0 rounded-full px-1 text-[9px] font-extrabold ${dl.level === "overdue" ? "bg-red-500 text-white" : "bg-amber-400 text-amber-950"}`}>
                          {dl.level === "overdue" ? "!" : dl.days === 0 ? "H" : `H-${dl.days}`}
                        </span>
                      )}
                      <span className="relative min-w-0 flex-1 truncate">
                        {contL && "‹ "}
                        {a.title}
                        {contR && " ›"}
                      </span>
                      {a.escalate_to.length > 0 && <Icon.Flag className="h-3.5 w-3.5 shrink-0" />}
                      {total > 0 && (
                        <span className="shrink-0 opacity-80">
                          {done}/{total}
                        </span>
                      )}
                      {!contR && (
                        <span
                          aria-hidden="true"
                          onPointerDown={(e) => onPointerDown(e, a, "end")}
                          className="absolute inset-y-0 right-0 w-2 cursor-ew-resize"
                        />
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
