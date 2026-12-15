"use client";

import Link from "next/link";
import { addMonths, getDaysInMonth } from "date-fns";
import type { Agenda, Project } from "@/lib/types";
import { AGENDA_STATES, agendaState, taskCounts } from "@/lib/status";
import { blockStyle, shade } from "@/lib/color";
import { deadlineOf } from "@/lib/deadline";
import { useTracker } from "./tracker-context";
import { daysBetween, fmt, fmtDate, fmtRange, shiftISO, toISO } from "@/lib/dates";
import { Icon } from "./ui";

const LANE = 34; // px per stacked bar

/**
 * Swimlane roadmap: one lane per project across `months` months from `from`.
 * Agendas are bars colored by status; overlapping agendas stack. Unfinished agendas that are
 * overdue or near their deadline get a red/amber ring and a badge.
 */
export function Roadmap({
  from,
  months = 3,
  projects,
  agendas,
  today,
  onOpen,
  linkProjects = true,
}: {
  from: Date;
  months?: number;
  projects: Project[];
  agendas: Agenda[];
  today: string;
  onOpen: (id: string) => void;
  linkProjects?: boolean;
}) {
  const { statusStyles } = useTracker();
  const rs = toISO(from);
  const re = toISO(addMonths(from, months)); // exclusive
  const len = daysBetween(rs, re);
  const pos = (d: string) => Math.max(0, Math.min(100, (daysBetween(rs, d) / len) * 100));
  const monthCols = Array.from({ length: months }, (_, i) => addMonths(from, i));
  const todayIn = today >= rs && today < re;
  const todayPct = pos(today) + 50 / len;
  let bi = 0; // stagger index across all bars

  return (
    <div className="overflow-x-auto">
      <div className="relative" style={{ minWidth: Math.max(640, months * 220) }}>
        {/* today marker spans the header and all lanes */}
        {todayIn && (
          <div className="pointer-events-none absolute inset-y-0 left-36 right-0 z-0 sm:left-48">
            <div className="absolute bottom-0 top-7 border-l-2 border-dashed border-accent/50" style={{ left: `${todayPct}%` }} />
            <div
              className="absolute top-1.5 -translate-x-1/2 whitespace-nowrap rounded-full bg-accent px-2 py-0.5 text-[10px] font-bold text-on-accent shadow-md shadow-accent/30"
              style={{ left: `${todayPct}%` }}
            >
              {fmt(today, "d MMM")}
            </div>
            <div className="ping absolute top-[26px] h-2.5 w-2.5 -translate-x-1/2 rounded-full bg-accent" style={{ left: `${todayPct}%` }} />
          </div>
        )}

        <div className="flex h-12 border-b border-line">
          <div className="w-36 shrink-0 sm:w-48" />
          <div className="flex flex-1">
            {monthCols.map((m) => (
              <div
                key={m.toISOString()}
                className="min-w-0 border-l border-line px-2 pt-7 text-[10px] font-bold uppercase tracking-wider text-faint"
                style={{ flex: `${getDaysInMonth(m)} 1 0` }}
              >
                {fmtDate(m, m.getMonth() === 0 || m === monthCols[0] ? "MMM yyyy" : "MMM")}
              </div>
            ))}
          </div>
        </div>

        {projects.map((p) => {
          const as = agendas
            .filter((a) => a.project_id === p.id && a.start_date < re && a.end_date >= rs)
            .sort((x, y) => x.start_date.localeCompare(y.start_date));
          const all = taskCounts(agendas.filter((a) => a.project_id === p.id).flatMap((a) => a.tasks));
          const laneEnds: string[] = [];
          const bars = as.map((a) => {
            let lane = laneEnds.findIndex((end) => end < a.start_date);
            if (lane === -1) lane = laneEnds.push(a.end_date) - 1;
            else laneEnds[lane] = a.end_date;
            const left = pos(a.start_date);
            const right = pos(a.end_date >= re ? re : shiftISO(a.end_date, 1));
            return { a, lane, left, width: right - left, st: agendaState(a.tasks), c: taskCounts(a.tasks), dl: deadlineOf(a, today), i: bi++ };
          });
          const h = Math.max(1, laneEnds.length) * LANE + 14;

          return (
            <div key={p.id} className="group/lane relative flex border-b border-line transition-colors last:border-b-0 hover:bg-surface-2/60">
              <div className="flex w-36 shrink-0 items-center gap-2.5 px-3 py-2 sm:w-48 sm:px-4">
                <span
                  className="grid h-7 w-7 shrink-0 place-items-center rounded-lg text-[11px] font-extrabold"
                  style={{ background: `${p.color}22`, color: p.color }}
                >
                  {p.name.charAt(0).toUpperCase()}
                </span>
                <span className="min-w-0 flex-1">
                  {linkProjects ? (
                    <Link href={`/projects/${p.id}`} className="line-clamp-2 text-xs font-bold leading-tight hover:text-accent">
                      {p.name}
                    </Link>
                  ) : (
                    <span className="line-clamp-2 text-xs font-bold leading-tight">{p.name}</span>
                  )}
                  <span className="mt-1 flex items-center gap-1.5">
                    <span className="h-1 w-10 overflow-hidden rounded-full bg-track">
                      <span className="anim-width block h-full rounded-full" style={{ width: `${all.pct}%`, background: p.color }} />
                    </span>
                    <span className="text-[10px] font-semibold text-muted">{all.pct}%</span>
                  </span>
                </span>
              </div>

              <div className="relative z-10 flex-1" style={{ height: h }}>
                {monthCols.slice(1).map((m) => (
                  <div key={m.toISOString()} className="absolute inset-y-0 border-l border-line/70" style={{ left: `${pos(toISO(m))}%` }} />
                ))}
                {bars.map(({ a, lane, left, width, st, c, dl, i }) => (
                  <div
                    key={a.id}
                    className="absolute px-0.5"
                    style={{ left: `min(${left}%, calc(100% - 92px))`, width: `${width}%`, top: 9 + lane * LANE, height: LANE - 6, minWidth: 92 }}
                  >
                    <button
                      onClick={() => onOpen(a.id)}
                      title={`${a.title} · ${fmtRange(a.start_date, a.end_date)} · ${c.done}/${c.total} task${dl ? ` · ${dl.label}` : ""}`}
                      data-block
                      className={`grow-x relative flex h-full w-full items-center gap-1.5 overflow-hidden rounded-lg border px-2 text-left text-[11px] font-bold shadow-sm transition hover:-translate-y-px hover:shadow-md ${
                        dl?.level === "overdue" ? "ring-2 ring-red-500/80" : dl?.level === "soon" ? "ring-2 ring-amber-400" : ""
                      }`}
                      style={{ ...blockStyle(statusStyles[st].color), ["--i" as string]: i }}
                    >
                      {dl?.level === "overdue" && <span className="stripes absolute inset-0" />}
                      {st === "done" && <Icon.Check className="relative h-3 w-3 shrink-0" />}
                      <span className="relative truncate">{a.title}</span>
                      <span className="relative ml-auto hidden shrink-0 opacity-70 sm:inline">
                        {c.done}/{c.total}
                      </span>
                      <span
                        className="absolute bottom-0 left-0 h-[3px] rounded-r-full opacity-60"
                        style={{ width: `${c.pct}%`, background: shade(statusStyles[st].color, 0.45) }}
                      />
                    </button>
                    {dl && (
                      <span
                        className={`absolute -top-2 right-0 z-30 flex items-center gap-0.5 whitespace-nowrap rounded-full px-1.5 py-px text-[9px] leading-tight font-extrabold shadow ring-2 ring-surface ${
                          dl.level === "overdue" ? "ping-red bg-red-500 text-white" : "ping-amber bg-amber-400 text-amber-950"
                        }`}
                      >
                        {dl.level === "overdue" ? <Icon.Alert className="h-2.5 w-2.5" /> : <Icon.Clock className="h-2.5 w-2.5" />}
                        {dl.level === "overdue" ? `${-dl.days}h` : dl.days === 0 ? "H-0" : `H-${dl.days}`}
                      </span>
                    )}
                  </div>
                ))}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function RoadmapLegend() {
  const { statusStyles } = useTracker();
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-muted">
      {AGENDA_STATES.map((s) => (
        <span key={s} className="flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-[3px] border" style={blockStyle(statusStyles[s].color)} />
          {statusStyles[s].label}
        </span>
      ))}
      <span className="flex items-center gap-1.5">
        <span className="h-2.5 w-2.5 rounded-[3px] ring-2 ring-amber-400" /> Mendekati deadline
      </span>
      <span className="flex items-center gap-1.5">
        <span className="stripes h-2.5 w-2.5 rounded-[3px] ring-2 ring-red-500" /> Terlambat
      </span>
    </div>
  );
}
