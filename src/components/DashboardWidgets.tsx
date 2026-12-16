"use client";

import { useState } from "react";
import { addMonths, getDaysInMonth, startOfMonth } from "date-fns";
import type { Agenda, Project } from "@/lib/types";
import { agendaState, taskCounts } from "@/lib/status";
import { blockStyle } from "@/lib/color";
import { deadlineOf } from "@/lib/deadline";
import { daysBetween, fmt, fmtDate, fmtRange, shiftISO, toDate, toISO, weekStartISO } from "@/lib/dates";
import { useTracker } from "./tracker-context";
import { Icon } from "./ui";
import { L, T } from "@/lib/i18n";

// ---------- Progress ring ----------

export function Ring({ pct, color, size = 44, stroke = 5, children }: { pct: number; color: string; size?: number; stroke?: number; children?: React.ReactNode }) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  return (
    <span className="relative inline-grid shrink-0 place-items-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90" aria-hidden="true">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--track)" strokeWidth={stroke} />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={color}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={c * (1 - pct / 100)}
          style={{ transition: "stroke-dashoffset .9s cubic-bezier(.2,.8,.2,1)" }}
        />
      </svg>
      <span className="absolute text-[0.667rem] font-extrabold">{children ?? `${pct}%`}</span>
    </span>
  );
}

// ---------- Deadline tracker ----------

type Bucket = { key: string; label: string; hint: string; tone: string; dot: string; items: Agenda[] };

export function DeadlineTracker({ agendas, today }: { agendas: Agenda[]; today: string }) {
  const { projectById, openAgenda, prefs } = useTracker();
  const n = prefs.soonDays;
  const open = agendas.filter((a) => agendaState(a.tasks) !== "done");
  const by = (f: (d: number) => boolean) =>
    open.filter((a) => f(daysBetween(today, a.end_date))).sort((x, y) => x.end_date.localeCompare(y.end_date));
  const buckets: Bucket[] = [
    { key: "late", label: T.overdue(), hint: L("lewat deadline", "past deadline"), tone: "text-red-600 dark:text-red-400", dot: "bg-red-500", items: by((d) => d < 0) },
    { key: "today", label: T.today(), hint: fmt(today, "d MMM"), tone: "text-orange-600 dark:text-orange-400", dot: "bg-orange-500", items: by((d) => d === 0) },
    { key: "soon", label: n > 1 ? L(`1–${n} hari lagi`, `In 1–${n} days`) : L("Besok", "Tomorrow"), hint: L("segera", "soon"), tone: "text-amber-600 dark:text-amber-400", dot: "bg-amber-400", items: by((d) => d >= 1 && d <= n) },
    { key: "week", label: L(`${n + 1}–${n + 7} hari lagi`, `In ${n + 1}–${n + 7} days`), hint: L("berikutnya", "next"), tone: "text-accent-ink", dot: "bg-accent", items: by((d) => d > n && d <= n + 7) },
  ];
  const total = buckets.reduce((n, b) => n + b.items.length, 0);

  return (
    <section className="card fade-in overflow-hidden rounded-2xl border border-line bg-surface">
      <div className="flex items-center gap-2 border-b border-line px-4 py-3">
        <span className="grid h-7 w-7 place-items-center rounded-lg bg-red-500/10 text-red-600 dark:text-red-400">
          <Icon.Clock className="h-4 w-4" />
        </span>
        <h2 className="flex-1 text-[0.867rem] font-bold">{L("Tracking deadline", "Deadline tracking")}</h2>
        <span className="text-[0.733rem] text-muted">{total ? L(`${total} agenda perlu perhatian`, `${total} agenda(s) need attention`) : L("Semua aman", "All clear")}</span>
      </div>
      <div className="grid divide-y divide-line sm:grid-cols-2 sm:divide-x lg:grid-cols-4 lg:divide-y-0">
        {buckets.map((b) => (
          <div key={b.key} className="flex min-w-0 flex-col gap-2 p-3">
            <div className="flex items-center gap-2 px-1">
              <span className={`h-2 w-2 rounded-full ${b.dot} ${b.key === "late" && b.items.length ? "ping-red" : ""}`} />
              <span className={`text-xs font-bold ${b.tone}`}>{b.label}</span>
              <span className="text-[0.667rem] text-faint">{b.hint}</span>
              <span className="ml-auto text-lg font-extrabold leading-none">{b.items.length}</span>
            </div>
            <div className="stagger flex max-h-44 flex-col gap-1.5 overflow-y-auto">
              {b.items.length === 0 && <div className="rounded-lg border border-dashed border-line py-3 text-center text-[0.733rem] text-faint">{L("Tidak ada", "None")}</div>}
              {b.items.map((a, i) => {
                const p = projectById.get(a.project_id);
                const c = taskCounts(a.tasks);
                const d = daysBetween(today, a.end_date);
                return (
                  <button
                    key={a.id}
                    onClick={() => openAgenda(a.id)}
                    style={{ ["--i" as string]: i }}
                    className="group flex items-center gap-2 rounded-lg border border-line bg-surface-2 px-2.5 py-2 text-left transition hover:border-faint hover:bg-surface"
                  >
                    <span className="h-6 w-1 shrink-0 rounded-full" style={{ background: p?.color }} />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-xs font-semibold group-hover:text-accent">{a.title}</span>
                      <span className="block truncate text-[0.667rem] text-muted">
                        {p?.name} · {c.done}/{c.total} task
                      </span>
                    </span>
                    <span className={`shrink-0 text-[0.667rem] font-bold ${b.tone}`}>{d < 0 ? L(`${-d}h telat`, `${-d}d late`) : d === 0 ? T.today() : L(`H-${d}`, `${d}d left`)}</span>
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}

// ---------- Mini timeline (3 weeks from this week's Monday) ----------

export function MiniTimeline({ projects, agendas, today, days: DAYS = 21 }: { projects: Project[]; agendas: Agenda[]; today: string; days?: number }) {
  const { statusStyles, openAgenda, prefs } = useTracker();
  const start = weekStartISO(today);
  const end = shiftISO(start, DAYS - 1);
  const days = Array.from({ length: DAYS }, (_, i) => shiftISO(start, i));
  const pct = (d: string) => (Math.max(0, Math.min(DAYS, daysBetween(start, d))) / DAYS) * 100;
  const rows = projects
    .map((p) => {
      const lanes: string[] = [];
      const bars = agendas
        .filter((a) => a.project_id === p.id && a.start_date <= end && a.end_date >= start)
        .sort((x, y) => x.start_date.localeCompare(y.start_date))
        .map((a) => {
          let lane = lanes.findIndex((e) => e < a.start_date);
          if (lane === -1) lane = lanes.push(a.end_date) - 1;
          else lanes[lane] = a.end_date;
          const l = pct(a.start_date);
          return { a, lane, left: l, width: pct(shiftISO(a.end_date, 1)) - l };
        });
      return { p, bars, lanes: Math.max(1, lanes.length) };
    })
    .filter((r) => r.bars.length);

  return (
    <section className="card fade-in flex min-w-0 flex-col overflow-hidden rounded-2xl border border-line bg-surface">
      <div className="flex items-center gap-2 px-4 py-3">
        <h2 className="flex-1 text-[0.867rem] font-bold">{L(`Timeline ${DAYS / 7} minggu`, `${DAYS / 7}-week timeline`)}</h2>
        <span className="text-[0.733rem] text-muted">{fmtRange(start, end)}</span>
      </div>
      <div className="overflow-x-auto">
        <div className="min-w-[560px]">
          <div className="flex border-y border-line">
            <div className="w-28 shrink-0" />
            <div className="grid flex-1" style={{ gridTemplateColumns: `repeat(${DAYS}, 1fr)` }}>
              {days.map((d) => {
                const wd = toDate(d).getDay();
                const isT = d === today;
                const weekStart = wd === (prefs.weekStartsOn === 1 ? 1 : 0);
                return (
                  <div key={d} className={`py-1 text-center text-[0.6rem] leading-tight ${weekStart && d !== start ? "border-l border-line" : ""} ${isT ? "font-extrabold text-accent" : wd === 0 || wd === 6 ? "text-faint" : "text-muted"}`}>
                    <div>{fmt(d, "EEEEE")}</div>
                    <div className={`mx-auto mt-0.5 grid h-4 w-4 place-items-center rounded-full ${isT ? "bg-accent text-on-accent" : ""}`}>{Number(d.slice(8))}</div>
                  </div>
                );
              })}
            </div>
          </div>
          {rows.length === 0 && <div className="py-8 text-center text-xs text-muted">{L(`Tidak ada agenda dalam ${DAYS / 7} minggu ini.`, `No agendas in these ${DAYS / 7} weeks.`)}</div>}
          {rows.map(({ p, bars, lanes }) => (
            <div key={p.id} className="flex border-b border-line last:border-b-0">
              <div className="flex w-28 shrink-0 items-center gap-1.5 px-3 py-2">
                <span className="h-2 w-2 shrink-0 rounded-full" style={{ background: p.color }} />
                <span className="truncate text-[0.733rem] font-bold" title={p.name}>
                  {p.name}
                </span>
              </div>
              <div className="relative flex-1" style={{ height: lanes * 28 + 10 }}>
                {/* weekend shading + today column */}
                {days.map((d, i) => {
                  const wd = toDate(d).getDay();
                  if (d !== today && wd !== 0 && wd !== 6) return null;
                  return (
                    <div
                      key={d}
                      className={`absolute inset-y-0 ${d === today ? "bg-accent-soft" : "bg-surface-2"}`}
                      style={{ left: `${(i / DAYS) * 100}%`, width: `${100 / DAYS}%` }}
                    />
                  );
                })}
                {bars.map(({ a, lane, left, width }, i) => {
                  const st = agendaState(a.tasks);
                  const dl = deadlineOf(a, today);
                  return (
                    <button
                      key={a.id}
                      data-block
                      onClick={() => openAgenda(a.id)}
                      title={`${a.title} · ${fmtRange(a.start_date, a.end_date)}${dl ? ` · ${dl.label}` : ""}`}
                      className={`grow-x absolute flex items-center gap-1 overflow-hidden whitespace-nowrap rounded-md border px-1.5 text-[0.667rem] font-bold transition hover:-translate-y-px hover:shadow-md ${
                        dl?.level === "overdue" ? "ring-2 ring-red-500/80" : dl ? "ring-2 ring-amber-400" : ""
                      }`}
                      style={{ ...blockStyle(statusStyles[st].color), left: `calc(${left}% + 1px)`, width: `calc(${width}% - 2px)`, top: 5 + lane * 28, height: 22, ["--i" as string]: i }}
                    >
                      <span className="truncate">
                        {a.start_date < start && "‹ "}
                        {a.title}
                        {a.end_date > end && " ›"}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

// ---------- Mini calendar ----------

export function MiniCalendar({ agendas, today }: { agendas: Agenda[]; today: string }) {
  const { projectById, statusStyles, openAgenda, prefs } = useTracker();
  const ws = prefs.weekStartsOn;
  const [month, setMonth] = useState(() => startOfMonth(toDate(today)));
  const [sel, setSel] = useState(today);
  const first = toISO(month);
  const offset = (month.getDay() - ws + 7) % 7;
  const dim = getDaysInMonth(month);
  const cells = Array.from({ length: Math.ceil((offset + dim) / 7) * 7 }, (_, i) => shiftISO(first, i - offset));
  const ends = (d: string) => agendas.filter((a) => a.end_date === d);
  const active = agendas.filter((a) => a.start_date <= sel && a.end_date >= sel);

  return (
    <section className="card fade-in flex flex-col rounded-2xl border border-line bg-surface p-3">
      <div className="mb-1 flex items-center">
        <button onClick={() => setMonth(addMonths(month, -1))} aria-label={L("Bulan sebelumnya", "Previous month")} className="grid h-7 w-7 place-items-center rounded-full text-muted hover:bg-surface-2">
          <Icon.ChevronLeft />
        </button>
        <div className="flex-1 text-center text-xs font-extrabold capitalize">{fmtDate(month, "MMMM yyyy")}</div>
        <button onClick={() => setMonth(addMonths(month, 1))} aria-label={L("Bulan berikutnya", "Next month")} className="grid h-7 w-7 place-items-center rounded-full text-muted hover:bg-surface-2">
          <Icon.ChevronRight />
        </button>
      </div>
      <div className="grid grid-cols-7 text-center">
        {(ws === 1 ? L("SSRKJSM", "MTWTFSS") : L("MSSRKJS", "SMTWTFS")).split("").map((d, i) => (
          <div key={i} className="py-1 text-[0.6rem] font-bold text-faint">
            {d}
          </div>
        ))}
        {cells.map((d) => {
          const inM = d.slice(0, 7) === first.slice(0, 7);
          const isT = d === today;
          const isS = d === sel;
          const e = ends(d);
          const late = e.some((a) => deadlineOf(a, today)?.level === "overdue");
          return (
            <button
              key={d}
              onClick={() => setSel(d)}
              className={`flex flex-col items-center gap-0.5 rounded-lg py-1 transition hover:bg-surface-2 ${isS ? "bg-accent-soft" : ""}`}
            >
              <span
                className={`grid h-6 w-6 place-items-center rounded-full text-[0.733rem] ${
                  isT ? "bg-accent font-extrabold text-on-accent" : inM ? "font-semibold" : "text-faint"
                }`}
              >
                {Number(d.slice(8))}
              </span>
              <span className="flex h-1.5 gap-0.5">
                {e.slice(0, 3).map((a) => (
                  <span key={a.id} className={`h-1.5 w-1.5 rounded-full ${late ? "bg-red-500" : ""}`} style={late ? undefined : { background: projectById.get(a.project_id)?.color }} />
                ))}
              </span>
            </button>
          );
        })}
      </div>
      <div className="mt-2 border-t border-line pt-2">
        <div className="mb-1.5 px-1 text-[0.667rem] font-bold uppercase tracking-wider text-faint">{sel === today ? T.today() : fmt(sel, "EEEE, d MMM")}</div>
        <div className="flex max-h-32 flex-col gap-1 overflow-y-auto">
          {active.length === 0 && <div className="px-1 py-2 text-[0.733rem] text-faint">{L("Tidak ada agenda.", "No agendas.")}</div>}
          {active.map((a) => {
            const st = agendaState(a.tasks);
            return (
              <button key={a.id} onClick={() => openAgenda(a.id)} className="flex items-center gap-2 rounded-md px-1 py-1 text-left hover:bg-surface-2">
                <span className="h-2.5 w-2.5 shrink-0 rounded-[3px] border" style={blockStyle(statusStyles[st].color)} />
                <span className="min-w-0 flex-1 truncate text-[0.733rem] font-semibold">{a.title}</span>
                <span className="shrink-0 text-[0.667rem] text-muted">{a.end_date === sel ? "deadline" : L(`s/d ${fmt(a.end_date, "d MMM")}`, `until ${fmt(a.end_date, "d MMM")}`)}</span>
              </button>
            );
          })}
        </div>
      </div>
    </section>
  );
}
