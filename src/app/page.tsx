"use client";

import Link from "next/link";
import { useTracker } from "@/components/tracker-context";
import { Button, Card, Empty, Icon, Loading, PageHeader, UnitFilter } from "@/components/ui";
import { agendaState, taskCounts } from "@/lib/status";
import { blockStyle } from "@/lib/color";
import { deadlineOf, DEADLINE_CLS } from "@/lib/deadline";
import { fmt, fmtRange, overlaps, shiftISO, weekStartISO } from "@/lib/dates";

export default function DashboardPage() {
  const { loaded, today, visibleProjects, visibleAgendas, projectById, statusStyles, openAgenda, newAgenda } = useTracker();

  if (!loaded || !today) {
    return (
      <>
        <PageHeader title="Dashboard" />
        <Loading />
      </>
    );
  }

  const ws = weekStartISO(today);
  const we = shiftISO(ws, 6);
  const all = visibleAgendas.map((a) => ({ a, st: agendaState(a.tasks), c: taskCounts(a.tasks), dl: deadlineOf(a, today) }));
  const counts = taskCounts(visibleAgendas.flatMap((a) => a.tasks));
  const running = all.filter(({ a }) => a.start_date <= today && a.end_date >= today).length;
  const overdue = all.filter((x) => x.dl?.level === "overdue").length;
  const soon = all.filter((x) => x.dl?.level === "soon").length;
  const escalations = all.filter(({ a }) => a.escalate_to.length > 0);

  const stats = [
    { label: "Agenda berjalan", value: running, dot: "var(--accent)", ping: "" },
    { label: "Task selesai", value: `${counts.done}/${counts.total}`, dot: "#22c55e", ping: "" },
    { label: "Task pending", value: counts.pending, dot: "#f97316", ping: "" },
    { label: "Mendekati deadline", value: soon, dot: "#f59e0b", ping: soon ? "ping-amber" : "" },
    { label: "Terlambat", value: overdue, dot: "#ef4444", ping: overdue ? "ping-red" : "" },
  ];

  const week = all
    .filter((x) => overlaps(x.a.start_date, x.a.end_date, ws, we) || x.dl)
    .sort((x, y) => (x.dl?.days ?? 99) - (y.dl?.days ?? 99) || x.a.start_date.localeCompare(y.a.start_date));

  const projectRows = visibleProjects.map((p) => {
    const as = visibleAgendas.filter((a) => a.project_id === p.id);
    const c = taskCounts(as.flatMap((a) => a.tasks));
    const next = as.find((a) => agendaState(a.tasks) !== "done");
    const warn = as.some((a) => deadlineOf(a, today));
    return { p, c, next, warn };
  });

  return (
    <div className="flex flex-col gap-4">
      <PageHeader
        title="Dashboard"
        subtitle={fmt(today, "EEEE, d MMMM yyyy")}
        actions={
          <Button variant="primary" onClick={() => newAgenda()}>
            <Icon.Plus /> Agenda
          </Button>
        }
      />
      <UnitFilter />

      <Card className="stagger grid grid-cols-2 gap-px overflow-hidden bg-line sm:grid-cols-3 lg:grid-cols-5">
        {stats.map((s, i) => (
          <div key={s.label} className="flex flex-col gap-1 bg-surface px-4 py-3" style={{ ["--i" as string]: i }}>
            <span className="flex items-center gap-1.5 text-[11px] font-semibold text-muted">
              <span className={`h-2 w-2 rounded-full ${s.ping}`} style={{ background: s.dot }} />
              {s.label}
            </span>
            <span className="text-xl font-extrabold tracking-tight">{s.value}</span>
          </div>
        ))}
      </Card>

      <div className="flex flex-wrap gap-4">
        <Card className="fade-in min-w-0 flex-[2_1_480px] p-4">
          <div className="mb-2 flex items-baseline gap-2">
            <h2 className="text-[13px] font-bold">Minggu ini</h2>
            <span className="text-[11px] text-muted">{fmtRange(ws, we)}</span>
          </div>
          {week.length === 0 ? (
            <Empty>Tidak ada agenda minggu ini.</Empty>
          ) : (
            <div className="stagger flex flex-col">
              {week.map((x, i) => {
                const p = projectById.get(x.a.project_id);
                return (
                  <button
                    key={x.a.id}
                    onClick={() => openAgenda(x.a.id)}
                    style={{ ["--i" as string]: i }}
                    className="group flex w-full items-center gap-3 border-t border-line px-1 py-2.5 text-left transition first:border-t-0 hover:bg-surface-2"
                  >
                    <span className="h-7 w-1 shrink-0 rounded-full" style={{ background: p?.color }} />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[13px] font-semibold group-hover:text-accent">{x.a.title}</span>
                      <span className="block truncate text-[11px] text-muted">
                        {p?.name} · {fmtRange(x.a.start_date, x.a.end_date)}
                      </span>
                    </span>
                    {x.dl && <span className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold ${DEADLINE_CLS[x.dl.level]}`}>{x.dl.label}</span>}
                    <span className="hidden shrink-0 rounded-full border px-2 py-0.5 text-[10px] font-bold sm:inline" style={blockStyle(statusStyles[x.st].color)}>
                      {statusStyles[x.st].label}
                    </span>
                    <span className="w-8 shrink-0 text-right text-xs font-bold text-muted">
                      {x.c.done}/{x.c.total}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </Card>

        <Card className="fade-in min-w-0 flex-[1_1_260px] p-4">
          <div className="mb-2 flex items-center gap-2">
            <Icon.Flag className="h-3.5 w-3.5 text-orange-500" />
            <h2 className="text-[13px] font-bold">Perlu eskalasi</h2>
            <span className="ml-auto text-[11px] text-muted">{escalations.length}</span>
          </div>
          {escalations.length === 0 ? (
            <Empty>Tidak ada eskalasi.</Empty>
          ) : (
            <div className="stagger flex flex-col">
              {escalations.map(({ a }, i) => {
                const p = projectById.get(a.project_id);
                return (
                  <button
                    key={a.id}
                    onClick={() => openAgenda(a.id)}
                    style={{ ["--i" as string]: i }}
                    className="flex w-full flex-col gap-1 border-t border-line px-1 py-2.5 text-left transition first:border-t-0 hover:bg-surface-2"
                  >
                    <span className="flex flex-wrap gap-1">
                      {a.escalate_to.map((n) => (
                        <span key={n} className="rounded-md bg-accent-soft px-1.5 py-0.5 text-[11px] font-bold text-accent-ink">
                          {n}
                        </span>
                      ))}
                    </span>
                    <span className="truncate text-[11px] text-muted">
                      {p?.name} · {a.title}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </Card>
      </div>

      <Card className="fade-in p-4">
        <div className="mb-2 flex items-center">
          <h2 className="flex-1 text-[13px] font-bold">Progress project</h2>
          <Link href="/roadmap" className="text-[11px] font-semibold text-accent hover:underline">
            Lihat roadmap →
          </Link>
        </div>
        {projectRows.length === 0 ? (
          <Empty>
            Belum ada project.{" "}
            <Link href="/projects" className="font-semibold text-accent hover:underline">
              Buat project
            </Link>
          </Empty>
        ) : (
          <div className="stagger grid gap-x-8 md:grid-cols-2">
            {projectRows.map(({ p, c, next, warn }, i) => (
              <Link key={p.id} href={`/projects/${p.id}`} style={{ ["--i" as string]: i }} className="group flex items-center gap-3 py-2.5">
                <span
                  className="grid h-8 w-8 shrink-0 place-items-center rounded-lg text-xs font-extrabold transition group-hover:scale-110"
                  style={{ background: `${p.color}22`, color: p.color }}
                >
                  {p.name.charAt(0).toUpperCase()}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="flex items-baseline gap-2">
                    <span className="flex-1 truncate text-[13px] font-semibold group-hover:text-accent">{p.name}</span>
                    {warn && <Icon.Alert className="h-3 w-3 shrink-0 text-red-500" />}
                    <span className="text-xs font-bold">{c.pct}%</span>
                  </span>
                  <span className="mt-1.5 block h-1.5 overflow-hidden rounded-full bg-track">
                    <span
                      className="grow-x block h-full rounded-full"
                      style={{ width: `${c.pct}%`, background: `linear-gradient(90deg, ${p.color}, ${p.color}aa)`, ["--i" as string]: i }}
                    />
                  </span>
                  <span className="mt-1 block truncate text-[10px] text-muted">
                    {c.done}/{c.total} task · {next ? `Berikutnya ${next.title}, ${fmt(next.start_date, "d MMM")}` : "Semua agenda selesai"}
                  </span>
                </span>
              </Link>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}
