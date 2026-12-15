"use client";

import { useState } from "react";
import { addMonths, startOfMonth } from "date-fns";
import { Roadmap, RoadmapLegend } from "@/components/Roadmap";
import { useTracker } from "@/components/tracker-context";
import { Button, Card, Empty, Icon, IconButton, Loading, PageHeader, UnitFilter } from "@/components/ui";
import { deadlineOf } from "@/lib/deadline";
import { taskCounts } from "@/lib/status";
import { fmt, fmtDate, toDate } from "@/lib/dates";

const ZOOMS = [1, 3, 6, 12];

export default function RoadmapPage() {
  const { loaded, today, visibleProjects, visibleAgendas, projectById, openAgenda, newAgenda } = useTracker();
  const [picked, setPicked] = useState<Date | null>(null);
  const [months, setMonths] = useState(3);

  if (!loaded || !today) {
    return (
      <>
        <PageHeader title="Roadmap" />
        <Loading />
      </>
    );
  }
  // Default window: starts one month before the current month (so recent history stays visible).
  const from = picked ?? startOfMonth(addMonths(toDate(today), months >= 3 ? -1 : 0));
  const to = addMonths(from, months - 1);

  const warnings = visibleAgendas
    .map((a) => ({ a, dl: deadlineOf(a, today), c: taskCounts(a.tasks) }))
    .filter((x): x is typeof x & { dl: NonNullable<typeof x.dl> } => x.dl !== null)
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
        <section className="fade-in">
          <div className="mb-2 flex items-center gap-2 text-xs font-bold">
            <Icon.Alert className="h-3.5 w-3.5 text-red-500" />
            Perlu perhatian
            {overdue > 0 && <span className="rounded-full bg-red-500/10 px-2 py-0.5 text-[10px] text-red-600 dark:text-red-400">{overdue} terlambat</span>}
            {soon > 0 && <span className="rounded-full bg-amber-400/15 px-2 py-0.5 text-[10px] text-amber-700 dark:text-amber-300">{soon} mendekati deadline</span>}
          </div>
          <div className="stagger -mx-4 flex gap-2.5 overflow-x-auto px-4 pb-1 sm:mx-0 sm:px-0">
            {warnings.map(({ a, dl, c }, i) => {
              const p = projectById.get(a.project_id);
              const red = dl.level === "overdue";
              return (
                <button
                  key={a.id}
                  onClick={() => openAgenda(a.id)}
                  style={{ ["--i" as string]: i }}
                  className={`card lift relative flex w-56 shrink-0 flex-col gap-1.5 overflow-hidden rounded-xl border bg-surface p-3 text-left ${
                    red ? "border-red-500/40" : "border-amber-400/50"
                  }`}
                >
                  <span className={`absolute inset-y-0 left-0 w-1 ${red ? "bg-red-500" : "bg-amber-400"}`} />
                  <span className="flex items-center gap-1.5 text-[10px] font-semibold text-muted">
                    <span className="h-1.5 w-1.5 rounded-full" style={{ background: p?.color }} />
                    <span className="truncate">{p?.name}</span>
                  </span>
                  <span className="truncate text-[13px] font-bold">{a.title}</span>
                  <span className="flex items-center gap-2 text-[11px]">
                    <span className={`rounded-full px-1.5 py-px font-bold ${red ? "bg-red-500 text-white" : "bg-amber-400 text-amber-950"}`}>{dl.label}</span>
                    <span className="text-muted">{fmt(a.end_date, "d MMM")}</span>
                    <span className="ml-auto font-semibold text-muted">
                      {c.done}/{c.total}
                    </span>
                  </span>
                </button>
              );
            })}
          </div>
        </section>
      )}

      <Card className="fade-in overflow-hidden">
        <div className="flex flex-wrap items-center gap-2 border-b border-line px-3 py-2.5 sm:px-4">
          <IconButton label="Mundur 1 bulan" onClick={() => setPicked(addMonths(from, -1))}>
            <Icon.ChevronLeft />
          </IconButton>
          <IconButton label="Maju 1 bulan" onClick={() => setPicked(addMonths(from, 1))}>
            <Icon.ChevronRight />
          </IconButton>
          <div className="min-w-0 text-[13px] font-extrabold">
            {fmtDate(from, "MMM yyyy")}
            {months > 1 && ` – ${fmtDate(to, "MMM yyyy")}`}
          </div>
          <button onClick={() => setPicked(null)} className="h-7 rounded-full border border-line px-2.5 text-[11px] font-semibold text-muted transition hover:text-ink">
            Hari ini
          </button>
          <div className="flex-1" />
          <div className="flex rounded-full border border-line bg-surface-2 p-0.5" role="group" aria-label="Rentang waktu">
            {ZOOMS.map((z) => (
              <button
                key={z}
                onClick={() => setMonths(z)}
                aria-pressed={months === z}
                className={`h-7 rounded-full px-2.5 text-[11px] font-bold transition ${months === z ? "bg-accent text-on-accent shadow" : "text-muted hover:text-ink"}`}
              >
                {z} bln
              </button>
            ))}
          </div>
        </div>
        {visibleProjects.length === 0 ? (
          <div className="p-6">
            <Empty>Belum ada project untuk filter ini.</Empty>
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
    </div>
  );
}
