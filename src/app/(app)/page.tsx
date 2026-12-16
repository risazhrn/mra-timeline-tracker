"use client";

import Link from "next/link";
import { useTracker } from "@/components/tracker-context";
import {
  DeadlineTracker,
  MiniCalendar,
  MiniTimeline,
  Ring,
} from "@/components/DashboardWidgets";
import {
  Button,
  Empty,
  Icon,
  Loading,
  PageHeader,
  UnitFilter,
} from "@/components/ui";
import { agendaState, taskCounts } from "@/lib/status";
import { deadlineOf } from "@/lib/deadline";
import { fmt } from "@/lib/dates";
import { L, T } from "@/lib/i18n";

const UNIT_COLORS = [
  "#f59e0b",
  "#10b981",
  "#8b5cf6",
  "#0ea5e9",
  "#ec4899",
  "#64748b",
];

export default function DashboardPage() {
  const {
    loaded,
    today,
    units,
    projects,
    agendas,
    visibleProjects,
    visibleAgendas,
    projectById,
    openAgenda,
    newAgenda,
    prefs,
  } = useTracker();

  if (!loaded || !today) {
    return (
      <>
        <PageHeader title="Dashboard" />
        <Loading />
      </>
    );
  }

  const all = visibleAgendas.map((a) => ({ a, dl: deadlineOf(a, today) }));
  const counts = taskCounts(visibleAgendas.flatMap((a) => a.tasks));
  const running = visibleAgendas.filter(
    (a) => a.start_date <= today && a.end_date >= today,
  ).length;
  const overdue = all.filter((x) => x.dl?.level === "overdue").length;
  const soon = all.filter((x) => x.dl?.level === "soon").length;
  const escalations = visibleAgendas.filter((a) => a.escalate_to.length > 0);

  const stats = [
    {
      label: L("Agenda berjalan", "Running agendas"),
      value: running,
      dot: "var(--accent)",
      ping: "",
    },
    {
      label: L("Task selesai", "Tasks done"),
      value: `${counts.done}/${counts.total}`,
      dot: "#22c55e",
      ping: "",
    },
    { label: L("Task pending", "Tasks pending"), value: counts.pending, dot: "#f97316", ping: "" },
    {
      label: T.soon(),
      value: soon,
      dot: "#f59e0b",
      ping: soon ? "ping-amber" : "",
    },
    {
      label: T.overdue(),
      value: overdue,
      dot: "#ef4444",
      ping: overdue ? "ping-red" : "",
    },
  ];

  const projectRows = visibleProjects.map((p) => {
    const as = visibleAgendas.filter((a) => a.project_id === p.id);
    const c = taskCounts(as.flatMap((a) => a.tasks));
    const next = as.find((a) => agendaState(a.tasks) !== "done");
    const warn = as.some((a) => deadlineOf(a, today));
    return { p, c, next, warn, n: as.length };
  });

  // Units are not filtered (this widget compares all units).
  const unitRows = units.map((u, i) => {
    const ps = projects.filter((p) =>
      p.business_units.some((b) => b.id === u.id),
    );
    const ids = new Set(ps.map((p) => p.id));
    const c = taskCounts(
      agendas.filter((a) => ids.has(a.project_id)).flatMap((a) => a.tasks),
    );
    return {
      u,
      c,
      projects: ps.length,
      color: UNIT_COLORS[i % UNIT_COLORS.length],
    };
  });

  const show = prefs.dash;
  const side = show.units || show.escalation;
  const none = !Object.values(show).some(Boolean);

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

      {none && (
        <Empty>
          {L("Semua bagian dashboard disembunyikan.", "All dashboard sections are hidden.")}{" "}
          <Link
            href="/settings"
            className="font-semibold text-accent hover:underline"
          >
            {L("Atur di Pengaturan", "Change in Settings")}
          </Link>
        </Empty>
      )}

      {/* summary numbers */}
      {show.stats && (
        <div className="card stagger grid grid-cols-2 gap-px overflow-hidden rounded-2xl border border-line bg-line sm:grid-cols-3 lg:grid-cols-6">
          <div
            className="col-span-2 flex items-center gap-3 bg-surface px-4 py-3 sm:col-span-3 lg:col-span-1"
            style={{ ["--i" as string]: 0 }}
          >
            <Ring pct={counts.pct} color="var(--accent)" size={48} />
            <span className="text-[0.733rem] leading-tight text-muted">
              <span className="block text-xs font-bold text-ink">
                {L("Progress total", "Overall progress")}
              </span>
              {L(`${counts.done} dari ${counts.total} task`, `${counts.done} of ${counts.total} tasks`)}
            </span>
          </div>
          {stats.map((s, i) => (
            <div
              key={s.label}
              className="flex flex-col gap-1 bg-surface px-4 py-3"
              style={{ ["--i" as string]: i + 1 }}
            >
              <span className="flex items-center gap-1.5 text-[0.733rem] font-semibold text-muted">
                <span
                  className={`h-2 w-2 rounded-full ${s.ping}`}
                  style={{ background: s.dot }}
                />
                {s.label}
              </span>
              <span className="text-xl font-extrabold tracking-tight">
                {s.value}
              </span>
            </div>
          ))}
        </div>
      )}

      {show.deadline && (
        <DeadlineTracker agendas={visibleAgendas} today={today} />
      )}

      {(show.timeline || show.calendar) && (
        <div
          className={`grid gap-4 ${show.timeline && show.calendar ? "lg:grid-cols-[minmax(0,1fr)_280px]" : ""}`}
        >
          {show.timeline && (
            <MiniTimeline
              projects={visibleProjects}
              agendas={visibleAgendas}
              today={today}
              days={prefs.dashDays}
            />
          )}
          {show.calendar && (
            <div className={show.timeline ? "" : "max-w-sm"}>
              <MiniCalendar agendas={visibleAgendas} today={today} />
            </div>
          )}
        </div>
      )}

      {(show.projects || side) && (
        <div
          className={`grid gap-4 ${show.projects && side ? "lg:grid-cols-3" : side ? "lg:grid-cols-2" : ""}`}
        >
          {/* project progress with rings */}
          {show.projects && (
            <section
              className={`card fade-in rounded-2xl border border-line bg-surface p-4 ${side ? "lg:col-span-2" : ""}`}
            >
              <div className="mb-2 flex items-center">
                <h2 className="flex-1 text-[0.867rem] font-bold">
                  {L("Progress project", "Project progress")}
                </h2>
                <Link
                  href="/roadmap"
                  className="text-[0.733rem] font-semibold text-accent hover:underline"
                >
                  Roadmap →
                </Link>
              </div>
              {projectRows.length === 0 ? (
                <Empty>
                  {L("Belum ada project.", "No projects yet.")}{" "}
                  <Link
                    href="/roadmap?new=project"
                    className="font-semibold text-accent hover:underline"
                  >
                    {L("Buat project", "Create a project")}
                  </Link>
                </Empty>
              ) : (
                <div className="stagger grid gap-2 sm:grid-cols-2">
                  {projectRows.map(({ p, c, next, warn, n }, i) => (
                    <Link
                      key={p.id}
                      href={`/roadmap/projects/${p.id}`}
                      style={{ ["--i" as string]: i }}
                      className="lift group flex items-center gap-3 rounded-xl border border-line bg-surface-2 p-3"
                    >
                      <Ring pct={c.pct} color={p.color} />
                      <span className="min-w-0 flex-1">
                        <span className="flex items-center gap-1.5">
                          <span className="truncate text-[0.867rem] font-bold group-hover:text-accent">
                            {p.name}
                          </span>
                          {warn && (
                            <Icon.Alert className="h-3 w-3 shrink-0 text-red-500" />
                          )}
                        </span>
                        <span className="block text-[0.667rem] text-muted">
                          {n} agenda · {c.done}/{c.total} task
                          {c.pending ? ` · ${c.pending} pending` : ""}
                        </span>
                        <span className="mt-0.5 block truncate text-[0.667rem] text-faint">
                          {next
                            ? `${L("Berikutnya", "Next")}: ${next.title}, ${fmt(next.start_date, "d MMM")}`
                            : L("Semua agenda selesai", "All agendas done")}
                        </span>
                      </span>
                    </Link>
                  ))}
                </div>
              )}
            </section>
          )}

          {side && (
            <div
              className={`grid gap-4 ${show.projects ? "" : "sm:grid-cols-2 lg:col-span-2"} content-start`}
            >
              {/* progress per business unit */}
              {show.units && (
                <section className="card fade-in rounded-2xl border border-line bg-surface p-4">
                  <h2 className="mb-3 text-[0.867rem] font-bold">
                    {L("Progress per unit bisnis", "Progress per business unit")}
                  </h2>
                  {unitRows.length === 0 ? (
                    <Empty>{L("Belum ada unit bisnis.", "No business units yet.")}</Empty>
                  ) : (
                    <div className="stagger flex flex-col gap-3">
                      {unitRows.map(({ u, c, projects: np, color }, i) => (
                        <div key={u.id} style={{ ["--i" as string]: i }}>
                          <div className="mb-1 flex items-baseline gap-2 text-[0.733rem]">
                            <span
                              className="h-2 w-2 rounded-full"
                              style={{ background: color }}
                            />
                            <span className="flex-1 font-bold">{u.name}</span>
                            <span className="text-muted">{np} project</span>
                            <span className="w-8 text-right font-extrabold">
                              {c.pct}%
                            </span>
                          </div>
                          <div className="h-1.5 overflow-hidden rounded-full bg-track">
                            <div
                              className="grow-x h-full rounded-full"
                              style={{
                                width: `${c.pct}%`,
                                background: color,
                                ["--i" as string]: i,
                              }}
                            />
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </section>
              )}

              {/* escalations */}
              {show.escalation && (
                <section className="card fade-in rounded-2xl border border-line bg-surface p-4">
                  <div className="mb-2 flex items-center gap-2">
                    <Icon.Flag className="h-3.5 w-3.5 text-orange-500" />
                    <h2 className="flex-1 text-[0.867rem] font-bold">
                      {L("Perlu eskalasi", "Needs escalation")}
                    </h2>
                    <span className="text-[0.733rem] text-muted">
                      {escalations.length}
                    </span>
                  </div>
                  {escalations.length === 0 ? (
                    <Empty>{L("Tidak ada eskalasi.", "No escalations.")}</Empty>
                  ) : (
                    <div className="flex max-h-56 flex-col overflow-y-auto">
                      {escalations.map((a) => {
                        const p = projectById.get(a.project_id);
                        return (
                          <button
                            key={a.id}
                            onClick={() => openAgenda(a.id)}
                            className="flex w-full flex-col gap-1 border-t border-line px-1 py-2 text-left transition first:border-t-0 hover:bg-surface-2"
                          >
                            <span className="flex flex-wrap gap-1">
                              {a.escalate_to.map((n) => (
                                <span
                                  key={n}
                                  className="rounded-md bg-accent-soft px-1.5 py-0.5 text-[0.667rem] font-bold text-accent-ink"
                                >
                                  {n}
                                </span>
                              ))}
                            </span>
                            <span className="truncate text-[0.667rem] text-muted">
                              {p?.name} · {a.title}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </section>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
