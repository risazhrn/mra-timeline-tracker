"use client";

import { useCallback, useState } from "react";
import { addMonths, startOfMonth } from "date-fns";
import { Roadmap, RoadmapLegend } from "@/components/Roadmap";
import { RoadmapPresentation } from "@/components/RoadmapPresentation";
import { useTracker } from "@/components/tracker-context";
import {
  Button,
  Card,
  Empty,
  Icon,
  IconButton,
  Loading,
  PageHeader,
  UnitFilter,
} from "@/components/ui";
import { deadlineOf } from "@/lib/deadline";
import { getPrefs } from "@/lib/prefs";
import { taskCounts } from "@/lib/status";
import { fmt, fmtDate, toDate } from "@/lib/dates";
import { L, T } from "@/lib/i18n";

const ZOOMS = [1, 3, 6, 12];

export default function RoadmapPage() {
  const {
    loaded,
    today,
    visibleProjects,
    visibleAgendas,
    projectById,
    openAgenda,
    newAgenda,
  } = useTracker();
  const [months, setMonths] = useState(() => getPrefs().roadmapMonths);
  const [present, setPresent] = useState(false);
  const closePresent = useCallback(() => setPresent(false), []);
  // months shifted from the default window (which starts one month before today)
  const [shift, setShift] = useState(0);
  const onShift = useCallback((d: number) => setShift((x) => x + d), []);

  if (!loaded || !today) {
    return (
      <>
        <PageHeader title="Roadmap" />
        <Loading />
      </>
    );
  }
  // Default window: starts one month before the current month (so recent history stays visible).
  const from = addMonths(
    startOfMonth(addMonths(toDate(today), months >= 3 ? -1 : 0)),
    shift,
  );
  const to = addMonths(from, months - 1);

  const warnings = visibleAgendas
    .map((a) => ({ a, dl: deadlineOf(a, today), c: taskCounts(a.tasks) }))
    .filter(
      (x): x is typeof x & { dl: NonNullable<typeof x.dl> } => x.dl !== null,
    )
    .sort((x, y) => x.dl.days - y.dl.days);
  const overdue = warnings.filter((w) => w.dl.level === "overdue").length;
  const soon = warnings.length - overdue;

  return (
    <div className="flex flex-col gap-4">
      <PageHeader
        title="Roadmap"
        subtitle={fmt(today, "EEEE, d MMMM yyyy")}
        actions={
          <Button variant="primary" onClick={() => newAgenda()}>
            <Icon.Plus /> Agenda
          </Button>
        }
      />
      <UnitFilter />

      {warnings.length > 0 && (
        <section className="fade-in flex flex-col gap-2">
          <div className="flex items-center gap-2 text-xs font-bold">
            <Icon.Alert className="h-3.5 w-3.5 text-red-500" />
            {T.attention()}
            {overdue > 0 && (
              <span className="rounded-full bg-red-500/10 px-2 py-0.5 text-[0.667rem] text-red-600 dark:text-red-400">
                {overdue} {T.overdue()}
              </span>
            )}
            {soon > 0 && (
              <span className="rounded-full bg-amber-400/15 px-2 py-0.5 text-[0.667rem] text-amber-700 dark:text-amber-300">
                {soon} {T.soon()}
              </span>
            )}
          </div>
          <div className="stagger -mx-4 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:px-0">
            {warnings.map(({ a, dl, c }, i) => {
              const p = projectById.get(a.project_id);
              const red = dl.level === "overdue";
              return (
                <button
                  key={a.id}
                  onClick={() => openAgenda(a.id)}
                  style={{ ["--i" as string]: i }}
                  title={`${a.title} · ${p?.name} · deadline ${fmt(a.end_date, "d MMM yyyy")} · ${c.done}/${c.total} task`}
                  className={`card lift flex max-w-xs shrink-0 items-center gap-2.5 rounded-xl border bg-surface py-1.5 pl-1.5 pr-3 text-left ${
                    red ? "border-red-500/40" : "border-amber-400/50"
                  }`}
                >
                  <span
                    className={`grid h-8 min-w-10 shrink-0 place-items-center rounded-lg px-1.5 text-[0.733rem] font-extrabold ${
                      red
                        ? "bg-red-500 text-white"
                        : "bg-amber-400 text-amber-950"
                    }`}
                  >
                    {red
                      ? L(`+${-dl.days}h`, `+${-dl.days}d`)
                      : L(`H-${dl.days}`, `${dl.days}d`)}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[0.8rem] font-bold">
                      {a.title}
                    </span>
                    <span className="flex items-center gap-1 text-[0.667rem] text-muted">
                      <span
                        className="h-1.5 w-1.5 shrink-0 rounded-full"
                        style={{ background: p?.color }}
                      />
                      <span className="truncate">{p?.name}</span>
                      <span className="shrink-0">
                        · {fmt(a.end_date, "d MMM")}
                      </span>
                    </span>
                  </span>
                  <span className="shrink-0 text-[0.733rem] font-bold text-muted">
                    {c.done}/{c.total}
                  </span>
                </button>
              );
            })}
          </div>
        </section>
      )}

      <Card className="fade-in overflow-hidden">
        <div className="flex flex-wrap items-center gap-2 border-b border-line px-3 py-2.5 sm:px-4">
          <IconButton label={L("Mundur 1 bulan", "Back 1 month")} onClick={() => onShift(-1)}>
            <Icon.ChevronLeft />
          </IconButton>
          <IconButton label={L("Maju 1 bulan", "Forward 1 month")} onClick={() => onShift(1)}>
            <Icon.ChevronRight />
          </IconButton>
          <div className="min-w-0 text-[0.867rem] font-extrabold">
            {fmtDate(from, "MMM yyyy")}
            {months > 1 && ` – ${fmtDate(to, "MMM yyyy")}`}
          </div>
          <button
            onClick={() => setShift(0)}
            className="h-7 rounded-full border border-line px-2.5 text-[0.733rem] font-semibold text-muted transition hover:text-ink"
          >
            {T.today()}
          </button>
          <div className="flex-1" />
          <Button
            onClick={() => setPresent(true)}
            disabled={visibleProjects.length === 0}
            title={L("Tampilkan layar penuh untuk presentasi", "Show full screen for presenting")}
          >
            <svg
              className="h-4 w-4"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth={2}
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M8 3H5a2 2 0 0 0-2 2v3M21 8V5a2 2 0 0 0-2-2h-3M3 16v3a2 2 0 0 0 2 2h3M16 21h3a2 2 0 0 0 2-2v-3" />
            </svg>
          </Button>
          <div
            className="flex rounded-full border border-line bg-surface-2 p-0.5"
            role="group"
            aria-label={L("Rentang waktu", "Time range")}
          >
            {ZOOMS.map((z) => (
              <button
                key={z}
                onClick={() => setMonths(z)}
                aria-pressed={months === z}
                className={`h-7 rounded-full px-2.5 text-[0.733rem] font-bold transition ${months === z ? "bg-accent text-on-accent shadow" : "text-muted hover:text-ink"}`}
              >
                {T.months(z)}
              </button>
            ))}
          </div>
        </div>
        {visibleProjects.length === 0 ? (
          <div className="p-6">
            <Empty>{L("Belum ada project untuk filter ini.", "No projects for this filter.")}</Empty>
          </div>
        ) : (
          <Roadmap
            key={`${from.toISOString()}-${months}`}
            from={from}
            months={months}
            projects={visibleProjects}
            agendas={visibleAgendas}
            today={today}
            onOpen={openAgenda}
          />
        )}
        <div className="border-t border-line px-4 py-2.5">
          <RoadmapLegend />
        </div>
      </Card>

      {present && (
        <RoadmapPresentation
          from={from}
          months={months}
          onShift={onShift}
          onMonths={setMonths}
          projects={visibleProjects}
          agendas={visibleAgendas}
          today={today}
          onOpen={openAgenda}
          onClose={closePresent}
        />
      )}
    </div>
  );
}
