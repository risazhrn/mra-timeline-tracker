"use client";

import Link from "next/link";
import { addMonths } from "date-fns";
import type { Agenda, Project } from "@/lib/types";
import { AGENDA_STATES, agendaState, taskCounts } from "@/lib/status";
import { blockStyle, readableText } from "@/lib/color";
import { deadlineOf, DEADLINE_CLS } from "@/lib/deadline";
import { useTracker } from "./tracker-context";
import {
  daysBetween,
  fmt,
  fmtDate,
  fmtRange,
  shiftISO,
  toISO,
} from "@/lib/dates";
import { Icon, UnitChips } from "./ui";
import { L, T } from "@/lib/i18n";

/** px per month at minimum; the timeline stretches wider when there is room. */
const MONTH_W = 200;

/**
 * Roadmap as in the client's sketch: every project is its own numbered block, and every agenda
 * is its own row inside it ("Januari 2027 → UAT (Media + Retail) ✓"), with a bar on a shared
 * month axis to the right. Nothing is merged onto a shared line.
 */
export function Roadmap({
  from,
  months = 3,
  projects,
  agendas,
  today,
  onOpen,
  linkProjects = true,
  monthWidth = MONTH_W,
  labelWidth = 280,
}: {
  from: Date;
  months?: number;
  projects: Project[];
  agendas: Agenda[];
  today: string;
  onOpen: (id: string) => void;
  linkProjects?: boolean;
  /** px per month (minimum) */
  monthWidth?: number;
  /** px of the agenda label column */
  labelWidth?: number;
}) {
  const { statusStyles } = useTracker();
  const rs = toISO(from);
  const re = toISO(addMonths(from, months)); // exclusive
  const len = daysBetween(rs, re);
  const pos = (d: string) =>
    Math.max(0, Math.min(100, (daysBetween(rs, d) / len) * 100));
  const monthCols = Array.from({ length: months }, (_, i) =>
    addMonths(from, i),
  );
  const todayIn = today >= rs && today < re;
  const todayPct = ((daysBetween(rs, today) + 0.5) / len) * 100;
  let ri = 0; // stagger index across rows

  /** Month ticks + today line drawn behind a timeline cell. */
  const grid = (
    <>
      {monthCols.slice(1).map((m) => (
        <span
          key={m.toISOString()}
          className="absolute inset-y-0 border-l border-dashed border-line"
          style={{ left: `${pos(toISO(m))}%` }}
        />
      ))}
      {todayIn && (
        <span
          className="absolute inset-y-0 z-10 w-0.5 -translate-x-1/2 bg-accent/70"
          style={{ left: `${todayPct}%` }}
        />
      )}
    </>
  );

  return (
    <div className="overflow-x-auto">
      <div
        className="flex flex-col gap-3 p-3"
        style={{ minWidth: months * monthWidth + labelWidth + 24 }}
      >
        {/* month axis */}
        <div className="sticky top-0 z-20 flex rounded-xl bg-surface-2/80 backdrop-blur">
          <div
            className="shrink-0 px-3 py-2 text-[0.667rem] font-bold uppercase tracking-widest text-faint"
            style={{ width: labelWidth }}
          >
            {L("Project / agenda", "Project / agenda")}
          </div>
          <div className="relative h-9 flex-1">
            {monthCols.map((m, i) => (
              <div
                key={m.toISOString()}
                className="absolute inset-y-0 flex items-center border-l border-line pl-2 text-[0.733rem] font-extrabold uppercase tracking-wider text-muted"
                style={{
                  left: `${pos(toISO(m))}%`,
                  width: `${pos(toISO(addMonths(m, 1))) - pos(toISO(m))}%`,
                }}
              >
                <span className="truncate">
                  {fmtDate(
                    m,
                    i === 0 || m.getMonth() === 0 ? "MMMM yyyy" : "MMMM",
                  )}
                </span>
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
        </div>

        {projects.map((p, n) => {
          const all = agendas
            .filter((a) => a.project_id === p.id)
            .sort((x, y) => x.start_date.localeCompare(y.start_date));
          const rows = all.filter((a) => a.start_date < re && a.end_date >= rs);
          const c = taskCounts(all.flatMap((a) => a.tasks));
          const hiddenCount = all.length - rows.length;

          return (
            <section
              key={p.id}
              className="appear overflow-hidden rounded-2xl border border-line bg-surface"
              style={{ animationDelay: `${n * 60}ms` }}
            >
              {/* project header */}
              <div
                className="flex items-center gap-3 border-b border-line px-3 py-2.5"
                style={{ background: `${p.color}12` }}
              >
                <span
                  className="grid h-8 w-8 shrink-0 place-items-center rounded-full text-[0.8rem] font-extrabold shadow-sm"
                  style={{ background: p.color, color: readableText(p.color) }}
                >
                  {n + 1}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                    {linkProjects ? (
                      <Link
                        href={`/projects/${p.id}`}
                        className="truncate text-[0.933rem] font-extrabold hover:text-accent"
                      >
                        {p.name}
                      </Link>
                    ) : (
                      <span className="truncate text-[0.933rem] font-extrabold">
                        {p.name}
                      </span>
                    )}
                    <UnitChips units={p.business_units} />
                  </div>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <span className="hidden text-[0.733rem] text-muted sm:inline">
                    {c.done}/{c.total} task{L("", c.total === 1 ? "" : "s")}
                  </span>
                  <span className="h-1.5 w-20 overflow-hidden rounded-full bg-track">
                    <span
                      className="anim-width block h-full rounded-full"
                      style={{ width: `${c.pct}%`, background: p.color }}
                    />
                  </span>
                  <span className="w-9 text-right text-[0.8rem] font-extrabold">
                    {c.pct}%
                  </span>
                </div>
              </div>

              {/* one row per agenda */}
              {rows.map((a) => {
                const st = agendaState(a.tasks);
                const ac = taskCounts(a.tasks);
                const dl = deadlineOf(a, today);
                const left = pos(a.start_date);
                const right = pos(
                  a.end_date >= re ? re : shiftISO(a.end_date, 1),
                );
                const i = ri++;
                return (
                  <div
                    key={a.id}
                    className="group flex border-b border-line/70 last:border-b-0 hover:bg-surface-2/70"
                  >
                    <button
                      onClick={() => onOpen(a.id)}
                      className="flex shrink-0 items-center gap-2 px-3 py-2 text-left"
                      style={{ width: labelWidth }}
                    >
                      <span className="w-16 shrink-0 text-[0.733rem] font-semibold capitalize text-muted">
                        {fmt(a.start_date, "MMM yyyy")}
                      </span>
                      <Icon.ChevronRight className="h-3 w-3 shrink-0 text-faint" />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[0.867rem] font-bold group-hover:text-accent">
                          {a.title}
                        </span>
                        {a.notes && (
                          <span className="block truncate text-[0.667rem] text-muted">
                            {a.notes}
                          </span>
                        )}
                      </span>
                      <span
                        className="grid h-5 w-5 shrink-0 place-items-center rounded-md border-2"
                        style={
                          st === "default"
                            ? { borderColor: "var(--faint)" }
                            : { ...blockStyle(statusStyles[st].color) }
                        }
                        title={statusStyles[st].label}
                      >
                        {st === "done" && <Icon.Check className="h-3 w-3" />}
                        {st === "pending" && <Icon.Minus className="h-3 w-3" />}
                      </span>
                    </button>

                    <div className="relative min-h-11 flex-1">
                      {grid}
                      <button
                        onClick={() => onOpen(a.id)}
                        title={`${a.title} · ${fmtRange(a.start_date, a.end_date)} · ${ac.done}/${ac.total} task${dl ? ` · ${dl.label}` : ""}`}
                        className={`grow-x absolute top-2 bottom-2 z-[5] flex items-center gap-1.5 overflow-hidden rounded-lg border px-2 text-[0.667rem] font-bold whitespace-nowrap shadow-sm transition hover:shadow-md ${
                          dl?.level === "overdue"
                            ? "ring-2 ring-red-500/80"
                            : dl
                              ? "ring-2 ring-amber-400"
                              : ""
                        }`}
                        style={{
                          ...blockStyle(statusStyles[st].color),
                          left: `${left}%`,
                          width: `max(1.75rem, ${right - left}%)`,
                          ["--i" as string]: i,
                        }}
                      >
                        {dl?.level === "overdue" && (
                          <span className="stripes absolute inset-0" />
                        )}
                        <span className="relative truncate">
                          {a.start_date < rs && "‹ "}
                          {fmt(a.start_date, "d MMM")} –{" "}
                          {fmt(a.end_date, "d MMM")}
                          {a.end_date >= re && " ›"}
                        </span>
                        <span className="relative ml-auto shrink-0 opacity-75">
                          {ac.done}/{ac.total}
                        </span>
                        <span
                          className="absolute bottom-0 left-0 h-[3px] bg-current opacity-40"
                          style={{ width: `${ac.pct}%` }}
                        />
                      </button>
                      {dl && (
                        <span
                          className={`absolute top-1/2 z-[6] ml-1.5 -translate-y-1/2 rounded-full px-1.5 py-px text-[0.6rem] font-extrabold whitespace-nowrap shadow ${DEADLINE_CLS[dl.level]}`}
                          style={{ left: `${Math.min(right, 92)}%` }}
                        >
                          {dl.level === "overdue"
                            ? L(`${-dl.days}h telat`, `${-dl.days}d late`)
                            : dl.days === 0
                              ? T.today()
                              : L(`H-${dl.days}`, `${dl.days}d left`)}
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}

              {rows.length === 0 && (
                <div className="flex">
                  <div
                    className="shrink-0 px-3 py-3 text-[0.733rem] text-faint"
                    style={{ width: labelWidth }}
                  >
                    {L("Tidak ada agenda di rentang ini", "No agendas in this range")}
                  </div>
                  <div className="relative min-h-10 flex-1">{grid}</div>
                </div>
              )}
              {hiddenCount > 0 && rows.length > 0 && (
                <div className="px-3 py-1.5 text-[0.667rem] text-faint">
                  {L(`+${hiddenCount} agenda di luar rentang waktu`, `+${hiddenCount} agenda(s) outside this range`)}
                </div>
              )}
            </section>
          );
        })}
      </div>
    </div>
  );
}

export function RoadmapLegend() {
  const { statusStyles } = useTracker();
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[0.733rem] text-muted">
      {AGENDA_STATES.map((s) => (
        <span key={s} className="flex items-center gap-1.5">
          <span
            className="h-3 w-3 rounded-[4px] border"
            style={blockStyle(statusStyles[s].color)}
          />
          {statusStyles[s].label}
        </span>
      ))}
      <span className="flex items-center gap-1.5">
        <span className="h-3 w-3 rounded-[4px] ring-2 ring-amber-400" />{" "}
        {T.soon()}
      </span>
      <span className="flex items-center gap-1.5">
        <span className="stripes h-3 w-3 rounded-[4px] ring-2 ring-red-500" />{" "}
        {T.overdue()}
      </span>
      <span className="flex items-center gap-1.5">
        <span className="h-3 w-0.5 bg-accent" /> {T.today()}
      </span>
    </div>
  );
}
