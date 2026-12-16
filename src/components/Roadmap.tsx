"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type MouseEvent, type PointerEvent } from "react";
import { addMonths, getDaysInMonth } from "date-fns";
import type { Agenda, Project } from "@/lib/types";
import { api } from "@/lib/api";
import { AGENDA_STATES, agendaState, taskCounts } from "@/lib/status";
import { blockStyle, readableText } from "@/lib/color";
import { deadlineOf, DEADLINE_CLS } from "@/lib/deadline";
import { daysBetween, fmt, fmtDate, fmtRange, shiftISO, toDate, toISO } from "@/lib/dates";
import { MONTH_PRESETS } from "@/lib/prefs";
import { L, T } from "@/lib/i18n";
import { useTracker } from "./tracker-context";
import { ProjectForm } from "./ProjectForm";
import { askConfirm, Button, Icon, IconButton, UnitChips } from "./ui";

/** px per month at minimum; the timeline stretches wider when there is room. */
const MONTH_W = 280;
/** day numbers are shown in the axis once a day is at least this wide (px) */
const DAY_MIN_PX = 18;

type Mode = "move" | "start" | "end";
interface Drag {
  agenda: Agenda;
  mode: Mode;
  /** date under the pointer when the drag started */
  anchor: string;
  delta: number;
  startX: number;
  moved: boolean;
  track: { left: number; width: number };
}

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

/** Week 1 = 1–7, 2 = 8–14, 3 = 15–21, 4 = 22–end of month (7–10 days). */
function weeksOf(m: Date) {
  const prefix = toISO(m).slice(0, 8);
  const day = (d: number) => `${prefix}${String(d).padStart(2, "0")}`;
  const dim = getDaysInMonth(m);
  return ([[1, 7], [8, 14], [15, 21], [22, dim]] as const).map(([a, b], i) => ({ n: i + 1, a, b, start: day(a), end: day(b) }));
}

/**
 * Roadmap as in the client's sketch: every project is its own numbered block, and every agenda is its
 * own row inside it ("Januari 2027 → UAT (Media + Retail) ✓"), with a bar on a shared axis of months
 * and weeks (Week 1–4 per month, each as wide as its number of days). Positions are linear per day:
 * `pos(date)` maps a date to a % of the track and `dateAt(x)` is its inverse, used for dragging.
 *
 * When `editable`: drag a bar to move it, drag its ends to resize (moving under 5px counts as a click,
 * which opens the card), double-click empty track to add an agenda on that day, and edit/delete the
 * project or add agendas from the block header.
 */
export function Roadmap({
  from,
  months = 3,
  projects,
  agendas,
  today,
  onOpen,
  editable = false,
  focusId = null,
  monthWidth = MONTH_W,
  labelWidth = 280,
}: {
  from: Date;
  months?: number;
  projects: Project[];
  agendas: Agenda[];
  today: string;
  onOpen: (id: string) => void;
  editable?: boolean;
  /** project block to highlight */
  focusId?: string | null;
  /** px per month (minimum) */
  monthWidth?: number;
  /** px of the agenda label column */
  labelWidth?: number;
}) {
  const { statusStyles, run, mutateAgendas, newAgenda, removeLater } = useTracker();
  const [drag, setDrag] = useState<Drag | null>(null);
  const dragRef = useRef<Drag | null>(null);
  const [expanded, setExpanded] = useState<ReadonlySet<string>>(new Set());
  const [editing, setEditing] = useState<Project | null>(null);

  // Real track width (layout px, unaffected by the presentation's transform) decides how much the axis shows.
  const axisRef = useRef<HTMLDivElement>(null);
  const [trackW, setTrackW] = useState(0);
  useEffect(() => {
    const el = axisRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setTrackW(el.offsetWidth));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const rs = toISO(from);
  const re = toISO(addMonths(from, months)); // exclusive
  const len = daysBetween(rs, re);
  const pos = (d: string) => Math.max(0, Math.min(100, (daysBetween(rs, d) / len) * 100));
  /** Inverse of pos: the date under a screen x inside a track. */
  const dateAt = (clientX: number, t: { left: number; width: number }) =>
    shiftISO(rs, Math.floor(Math.min(Math.max((clientX - t.left) / t.width, 0), 0.99999) * len));

  const monthCols = Array.from({ length: months }, (_, i) => addMonths(from, i));
  const weeks = monthCols.flatMap((m) => weeksOf(m));
  const pxPerDay = (trackW || months * monthWidth) / len;
  const showDays = pxPerDay >= DAY_MIN_PX;
  const todayIn = today >= rs && today < re;
  const todayPct = ((daysBetween(rs, today) + 0.5) / len) * 100;
  let ri = 0; // stagger index across rows

  // ---------- drag ----------

  function onPointerDown(e: PointerEvent<HTMLElement>, agenda: Agenda, mode: Mode) {
    if (e.button !== 0) return;
    e.stopPropagation();
    const r = e.currentTarget.closest("[data-track]")!.getBoundingClientRect();
    const track = { left: r.left, width: r.width };
    e.currentTarget.setPointerCapture(e.pointerId);
    const d: Drag = { agenda, mode, anchor: dateAt(e.clientX, track), delta: 0, startX: e.clientX, moved: false, track };
    dragRef.current = d;
    setDrag(d);
  }

  function onPointerMove(e: PointerEvent) {
    const d = dragRef.current;
    if (!d) return;
    const moved = d.moved || Math.abs(e.clientX - d.startX) > 5;
    const delta = daysBetween(d.anchor, dateAt(e.clientX, d.track));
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
    const { start_date, end_date } = applyDrag(d.agenda, d.mode, d.delta);
    const range = fmtRange(start_date, end_date);
    const t = d.agenda.title;
    mutateAgendas((as) => as.map((x) => (x.id === d.agenda.id ? { ...x, start_date, end_date } : x)));
    run(
      api.updateAgenda(d.agenda.id, { start_date, end_date }),
      d.mode === "move" ? L(`"${t}" dipindah ke ${range}`, `"${t}" moved to ${range}`) : L(`Durasi "${t}" diubah: ${range}`, `"${t}" resized: ${range}`),
    );
  }

  /** Double-click on empty track adds an agenda for the project on that day. */
  const createAt = (projectId: string) =>
    editable
      ? {
          onDoubleClick: (e: MouseEvent<HTMLDivElement>) => {
            if (e.target !== e.currentTarget) return;
            const d = dateAt(e.clientX, e.currentTarget.getBoundingClientRect());
            newAgenda({ project_id: projectId, start_date: d, end_date: d });
          },
          title: L("Klik dua kali untuk tambah agenda di tanggal ini", "Double-click to add an agenda on this day"),
        }
      : {};

  async function removeProject(p: Project, agendaCount: number) {
    const ok = await askConfirm({
      title: L(`Hapus project "${p.name}"?`, `Delete project "${p.name}"?`),
      message: L(`${agendaCount} agenda beserta semua task-nya ikut terhapus.`, `${agendaCount} agenda(s) and all their tasks will be deleted too.`),
    });
    if (!ok) return;
    removeLater({ ids: [p.id], message: L(`Project "${p.name}" dihapus`, `Project "${p.name}" deleted`), commit: () => api.deleteProject(p.id) });
  }

  const toggle = (id: string) =>
    setExpanded((s) => {
      const n = new Set(s);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });

  /** Month and week lines + today line drawn behind a track (never catch the pointer). */
  const grid = (
    <>
      {weeks.slice(1).map((w) => (
        <span
          key={w.start}
          className={`pointer-events-none absolute inset-y-0 border-l ${w.n === 1 ? "border-line" : "border-dashed border-line/50"}`}
          style={{ left: `${pos(w.start)}%` }}
        />
      ))}
      {todayIn && <span className="pointer-events-none absolute inset-y-0 z-[4] w-0.5 -translate-x-1/2 bg-accent/70" style={{ left: `${todayPct}%` }} />}
    </>
  );

  return (
    <div className="overflow-x-auto">
      <div
        className={`flex flex-col gap-3 p-3 ${editable ? "select-none" : ""}`}
        style={{ minWidth: months * monthWidth + labelWidth + 24 }}
        onPointerMove={editable ? onPointerMove : undefined}
        onPointerUp={editable ? onPointerUp : undefined}
        onPointerCancel={editable ? onPointerUp : undefined}
      >
        {/* axis: months, then Week 1–4 of each month (proportional to its days), then day numbers when there is room */}
        <div className="sticky top-0 z-20 flex rounded-xl bg-surface-2/80 backdrop-blur">
          <div className="flex shrink-0 items-end px-3 py-2 text-[0.667rem] font-bold uppercase tracking-widest text-faint" style={{ width: labelWidth }}>
            {L("Project / agenda", "Project / agenda")}
          </div>
          <div ref={axisRef} className="relative flex-1">
            <div className="relative h-8">
              {monthCols.map((m, i) => (
                <div
                  key={m.toISOString()}
                  className="absolute inset-y-0 flex items-center border-l border-line pl-2 text-[0.733rem] font-extrabold uppercase tracking-wider text-muted"
                  style={{ left: `${pos(toISO(m))}%`, width: `${pos(toISO(addMonths(m, 1))) - pos(toISO(m))}%` }}
                >
                  <span className="truncate">{fmtDate(m, i === 0 || m.getMonth() === 0 ? "MMMM yyyy" : "MMMM")}</span>
                </div>
              ))}
              {todayIn && (
                <span
                  className="absolute top-1/2 z-10 -translate-x-1/2 -translate-y-1/2 whitespace-nowrap rounded-full bg-accent px-2 py-0.5 text-[0.667rem] font-bold text-on-accent shadow-md shadow-accent/40"
                  style={{ left: `${todayPct}%` }}
                >
                  {fmt(today, "d MMM")}
                </span>
              )}
            </div>
            <div className={`relative border-t border-line/70 ${showDays ? "h-12" : "h-7"}`}>
              {weeks.map((w) => {
                const px = pxPerDay * (w.b - w.a + 1);
                const now = todayIn && today >= w.start && today <= w.end;
                return (
                  <div
                    key={w.start}
                    title={`${L("Minggu", "Week")} ${w.n} · ${fmtRange(w.start, w.end)}`}
                    className={`absolute inset-y-0 overflow-hidden border-l ${w.n === 1 ? "border-line" : "border-dashed border-line/60"} ${now ? "bg-accent-soft/70 text-accent-ink" : "text-muted"}`}
                    style={{ left: `${pos(w.start)}%`, width: `${pos(shiftISO(w.end, 1)) - pos(w.start)}%` }}
                  >
                    <div className="flex items-baseline gap-1 whitespace-nowrap px-1.5 pt-1 text-[0.667rem] leading-tight">
                      <b className="font-bold">{px >= 96 ? `${L("Minggu", "Week")} ${w.n}` : `${L("M", "W")}${w.n}`}</b>
                      {px >= 56 && <span className="text-faint">{`${w.a}–${w.b}`}</span>}
                    </div>
                  </div>
                );
              })}
              {showDays &&
                Array.from({ length: len }, (_, k) => {
                  const d = shiftISO(rs, k);
                  const wd = toDate(d).getDay();
                  return (
                    <span
                      key={d}
                      title={fmt(d, "EEEE, d MMMM yyyy")}
                      className={`absolute bottom-1 grid place-items-center text-[0.6rem] font-bold ${wd === 0 || wd === 6 ? "text-faint" : "text-muted"}`}
                      style={{ left: `${pos(d)}%`, width: `${100 / len}%` }}
                    >
                      <span className={`grid h-[1.15rem] w-[1.15rem] place-items-center rounded-full ${d === today ? "bg-accent text-on-accent" : ""}`}>{Number(d.slice(8))}</span>
                    </span>
                  );
                })}
            </div>
          </div>
        </div>

        {projects.map((p, n) => {
          const all = agendas.filter((a) => a.project_id === p.id).sort((x, y) => x.start_date.localeCompare(y.start_date));
          const rows = all
            .filter((a) => a.start_date < re && a.end_date >= rs)
            .map((a) => (drag?.agenda.id === a.id ? applyDrag(a, drag.mode, drag.delta) : a));
          const outside = all.filter((a) => !(a.start_date < re && a.end_date >= rs));
          const c = taskCounts(all.flatMap((a) => a.tasks));
          const open = expanded.has(p.id);

          return (
            <section
              key={p.id}
              id={`project-${p.id}`}
              className={`appear scroll-mt-24 overflow-hidden rounded-2xl border bg-surface ${focusId === p.id ? "border-accent ring-2 ring-accent/40" : "border-line"}`}
              style={{ animationDelay: `${n * 60}ms` }}
            >
              {/* project header */}
              <div className="flex items-center gap-3 border-b border-line px-3 py-2.5" style={{ background: `${p.color}12` }}>
                <span
                  className="grid h-8 w-8 shrink-0 place-items-center rounded-full text-[0.8rem] font-extrabold shadow-sm"
                  style={{ background: p.color, color: readableText(p.color) }}
                >
                  {n + 1}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                    {editable ? (
                      <Link href={`/roadmap/projects/${p.id}`} className="truncate text-[0.933rem] font-extrabold hover:text-accent" title={L("Buka detail project", "Open project details")}>
                        {p.name}
                      </Link>
                    ) : (
                      <span className="truncate text-[0.933rem] font-extrabold">{p.name}</span>
                    )}
                    <UnitChips units={p.business_units} />
                  </div>
                  {p.description && <p className="truncate text-[0.733rem] text-muted">{p.description}</p>}
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <span className="hidden text-[0.733rem] text-muted sm:inline">
                    {all.length} agenda · {c.done}/{c.total} task{L("", c.total === 1 ? "" : "s")}
                  </span>
                  <span className="h-1.5 w-20 overflow-hidden rounded-full bg-track">
                    <span className="anim-width block h-full rounded-full" style={{ width: `${c.pct}%`, background: p.color }} />
                  </span>
                  <span className="w-9 text-right text-[0.8rem] font-extrabold">{c.pct}%</span>
                  {editable && (
                    <>
                      <IconButton label={L(`Edit ${p.name}`, `Edit ${p.name}`)} onClick={() => setEditing(p)} className="h-8 w-8">
                        <Icon.Pencil />
                      </IconButton>
                      <IconButton
                        label={L(`Hapus ${p.name}`, `Delete ${p.name}`)}
                        onClick={() => removeProject(p, all.length)}
                        className="h-8 w-8 hover:bg-red-500/10 hover:text-red-600"
                      >
                        <Icon.Trash />
                      </IconButton>
                      <Button className="h-8 px-2.5 text-[0.733rem]" onClick={() => newAgenda({ project_id: p.id })}>
                        <Icon.Plus className="h-3.5 w-3.5" /> Agenda
                      </Button>
                    </>
                  )}
                </div>
              </div>

              {/* one row per agenda */}
              {rows.map((a) => {
                const st = agendaState(a.tasks);
                const ac = taskCounts(a.tasks);
                const dl = deadlineOf(a, today);
                const contL = a.start_date < rs;
                const contR = a.end_date >= re;
                const left = pos(a.start_date);
                const right = pos(contR ? re : shiftISO(a.end_date, 1));
                const dragging = drag?.agenda.id === a.id;
                const i = ri++;
                return (
                  <div key={a.id} className="group flex border-b border-line/70 hover:bg-surface-2/70">
                    <button onClick={() => onOpen(a.id)} className="flex shrink-0 items-center gap-2 px-3 py-2 text-left" style={{ width: labelWidth }}>
                      <span className="w-16 shrink-0 text-[0.733rem] font-semibold capitalize text-muted">{fmt(a.start_date, "MMM yyyy")}</span>
                      <Icon.ChevronRight className="h-3 w-3 shrink-0 text-faint" />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[0.867rem] font-bold group-hover:text-accent">{a.title}</span>
                        {a.notes && <span className="block truncate text-[0.667rem] text-muted">{a.notes}</span>}
                      </span>
                      <span
                        className="grid h-5 w-5 shrink-0 place-items-center rounded-md border-2"
                        style={st === "default" ? { borderColor: "var(--faint)" } : { ...blockStyle(statusStyles[st].color) }}
                        title={statusStyles[st].label}
                      >
                        {st === "done" && <Icon.Check className="h-3 w-3" />}
                        {st === "pending" && <Icon.Minus className="h-3 w-3" />}
                      </span>
                    </button>

                    <div data-track className={`relative min-h-11 flex-1 ${editable ? "cursor-cell" : ""}`} {...createAt(p.id)}>
                      {grid}
                      <button
                        type="button"
                        data-block
                        onPointerDown={editable ? (e) => onPointerDown(e, a, "move") : undefined}
                        onClick={(e) => (!editable || e.detail === 0) && onOpen(a.id)}
                        title={`${a.title} · ${fmtRange(a.start_date, a.end_date)} · ${ac.done}/${ac.total} task${dl ? ` · ${dl.label}` : ""}`}
                        className={`grow-x absolute top-2 bottom-2 z-[5] flex items-center gap-1.5 overflow-hidden border px-2 text-[0.667rem] font-bold whitespace-nowrap shadow-sm transition-shadow hover:shadow-md ${
                          dragging
                            ? "z-10 cursor-grabbing opacity-90 ring-2 ring-accent"
                            : `${editable ? "cursor-grab" : ""} ${dl?.level === "overdue" ? "ring-2 ring-red-500/80" : dl ? "ring-2 ring-amber-400" : ""}`
                        }`}
                        style={{
                          ...blockStyle(statusStyles[st].color),
                          left: `${left}%`,
                          width: `max(1.75rem, ${right - left}%)`,
                          borderRadius: `${contL ? 0 : 8}px ${contR ? 0 : 8}px ${contR ? 0 : 8}px ${contL ? 0 : 8}px`,
                          ["--i" as string]: i,
                        }}
                      >
                        {editable && !contL && (
                          <span aria-hidden="true" onPointerDown={(e) => onPointerDown(e, a, "start")} className="absolute inset-y-0 left-0 z-[1] w-2 cursor-ew-resize" />
                        )}
                        {dl?.level === "overdue" && <span className="stripes pointer-events-none absolute inset-0" />}
                        <span className="relative truncate">
                          {contL && "‹ "}
                          {fmt(a.start_date, "d MMM")} – {fmt(a.end_date, "d MMM")}
                          {contR && " ›"}
                        </span>
                        <span className="relative ml-auto shrink-0 opacity-75">
                          {ac.done}/{ac.total}
                        </span>
                        <span className="pointer-events-none absolute bottom-0 left-0 h-[3px] bg-current opacity-40" style={{ width: `${ac.pct}%` }} />
                        {editable && !contR && (
                          <span aria-hidden="true" onPointerDown={(e) => onPointerDown(e, a, "end")} className="absolute inset-y-0 right-0 z-[1] w-2 cursor-ew-resize" />
                        )}
                      </button>
                      {dragging && drag.moved ? (
                        <span
                          className="pop pointer-events-none absolute top-1/2 z-20 ml-1.5 -translate-y-1/2 whitespace-nowrap rounded-md bg-ink px-2 py-1 text-[0.667rem] font-bold text-bg shadow-lg"
                          style={{ left: `${Math.min(right, 85)}%` }}
                        >
                          {fmtRange(a.start_date, a.end_date)}
                        </span>
                      ) : (
                        dl && (
                          <span
                            className={`pointer-events-none absolute top-1/2 z-[6] ml-1.5 -translate-y-1/2 rounded-full px-1.5 py-px text-[0.6rem] font-extrabold whitespace-nowrap shadow ${DEADLINE_CLS[dl.level]}`}
                            style={{ left: `${Math.min(right, 92)}%` }}
                          >
                            {dl.level === "overdue"
                              ? L(`${-dl.days}h telat`, `${-dl.days}d late`)
                              : dl.days === 0
                                ? T.today()
                                : L(`H-${dl.days}`, `${dl.days}d left`)}
                          </span>
                        )
                      )}
                    </div>
                  </div>
                );
              })}

              {/* last row: empty state / add area */}
              {(rows.length === 0 || editable) && (
                <div className="flex border-b border-line/70 last:border-b-0">
                  <div className="flex shrink-0 items-center gap-2 px-3 py-1.5 text-[0.733rem] text-faint" style={{ width: labelWidth }}>
                    {rows.length === 0 && <span className="flex-1">{L("Tidak ada agenda di rentang ini", "No agendas in this range")}</span>}
                    {editable && (
                      <button
                        onClick={() => newAgenda({ project_id: p.id })}
                        className="flex items-center gap-1 rounded-md px-1.5 py-1 font-semibold text-muted transition hover:bg-surface-2 hover:text-accent"
                      >
                        <Icon.Plus className="h-3.5 w-3.5" /> Agenda
                      </button>
                    )}
                  </div>
                  <div data-track className={`group/add relative min-h-9 flex-1 ${editable ? "cursor-cell" : ""}`} {...createAt(p.id)}>
                    {grid}
                    {editable && (
                      <span className="pointer-events-none absolute inset-0 grid place-items-center text-[0.667rem] text-faint opacity-0 transition group-hover/add:opacity-100">
                        {L("Klik dua kali untuk menambah agenda", "Double-click to add an agenda")}
                      </span>
                    )}
                  </div>
                </div>
              )}

              {/* agendas outside the range (replaces the old project detail list) */}
              {outside.length > 0 && (
                <>
                  <button
                    onClick={() => toggle(p.id)}
                    aria-expanded={open}
                    className="flex w-full items-center gap-1.5 px-3 py-1.5 text-left text-[0.667rem] font-semibold text-faint transition hover:text-ink"
                  >
                    <Icon.ChevronRight className={`h-3 w-3 transition-transform ${open ? "rotate-90" : ""}`} />
                    {L(`+${outside.length} agenda di luar rentang waktu`, `+${outside.length} agenda(s) outside this range`)}
                  </button>
                  {open && (
                    <ul className="fade-in divide-y divide-line/70 border-t border-line/70 bg-surface-2/40">
                      {outside.map((a) => {
                        const st = agendaState(a.tasks);
                        const ac = taskCounts(a.tasks);
                        const dl = deadlineOf(a, today);
                        return (
                          <li key={a.id}>
                            <button onClick={() => onOpen(a.id)} className="group flex w-full items-center gap-2.5 px-3 py-1.5 text-left hover:bg-surface-2">
                              <span className="h-3 w-3 shrink-0 rounded-[4px] border" style={blockStyle(statusStyles[st].color)} title={statusStyles[st].label} />
                              <span className="min-w-0 flex-1 truncate text-[0.8rem] font-semibold group-hover:text-accent">{a.title}</span>
                              {dl && <span className={`shrink-0 rounded-full px-1.5 py-px text-[0.6rem] font-bold ${DEADLINE_CLS[dl.level]}`}>{dl.label}</span>}
                              <span className="shrink-0 text-[0.733rem] text-muted">{fmtRange(a.start_date, a.end_date)}</span>
                              <span className="w-10 shrink-0 text-right text-[0.733rem] font-bold">
                                {ac.done}/{ac.total}
                              </span>
                            </button>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </>
              )}
            </section>
          );
        })}
      </div>
      {editing && <ProjectForm project={editing} onClose={() => setEditing(null)} />}
    </div>
  );
}

/** Roadmap range: the presets 1 / 3 / 6 / 12 months. */
export function MonthStepper({ value, onChange }: { value: number; onChange: (n: number) => void }) {
  return (
    <div className="flex rounded-full border border-line bg-surface-2 p-0.5" role="group" aria-label={L("Rentang waktu", "Time range")}>
      {MONTH_PRESETS.map((m) => (
        <button
          key={m}
          onClick={() => onChange(m)}
          aria-pressed={value === m}
          className={`h-7 rounded-full px-2.5 text-[0.733rem] font-bold transition ${value === m ? "bg-accent text-on-accent shadow" : "text-muted hover:text-ink"}`}
        >
          {T.months(m)}
        </button>
      ))}
    </div>
  );
}

export function RoadmapLegend() {
  const { statusStyles } = useTracker();
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[0.733rem] text-muted">
      {AGENDA_STATES.map((s) => (
        <span key={s} className="flex items-center gap-1.5">
          <span className="h-3 w-3 rounded-[4px] border" style={blockStyle(statusStyles[s].color)} />
          {statusStyles[s].label}
        </span>
      ))}
      <span className="flex items-center gap-1.5">
        <span className="h-3 w-3 rounded-[4px] ring-2 ring-amber-400" /> {T.soon()}
      </span>
      <span className="flex items-center gap-1.5">
        <span className="stripes h-3 w-3 rounded-[4px] ring-2 ring-red-500" /> {T.overdue()}
      </span>
      <span className="flex items-center gap-1.5">
        <span className="h-3 w-0.5 bg-accent" /> {T.today()}
      </span>
    </div>
  );
}
