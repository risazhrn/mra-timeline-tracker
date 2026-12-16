"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { differenceInCalendarMonths, startOfMonth } from "date-fns";
import { ProjectForm } from "@/components/ProjectForm";
import { Roadmap, RoadmapLegend } from "@/components/Roadmap";
import { useTracker } from "@/components/tracker-context";
import {
  askConfirm,
  Button,
  Card,
  Empty,
  Icon,
  IconButton,
  Loading,
  UnitChips,
} from "@/components/ui";
import { api } from "@/lib/api";
import { agendaState, taskCounts } from "@/lib/status";
import { blockStyle } from "@/lib/color";
import { fmtRange, toDate } from "@/lib/dates";
import { DEADLINE_CLS, deadlineOf } from "@/lib/deadline";
import { Ring } from "@/components/DashboardWidgets";
import { L } from "@/lib/i18n";
import { MONTHS_MAX } from "@/lib/prefs";

export function ProjectDetail({ id }: { id: string }) {
  const router = useRouter();
  const {
    loaded,
    today,
    projectById,
    agendas,
    statusStyles,
    openAgenda,
    newAgenda,
    removeLater,
  } = useTracker();
  const [editing, setEditing] = useState(false);

  if (!loaded || !today) return <Loading />;
  const project = projectById.get(id);
  if (!project) {
    return (
      <Empty>
        {L("Project tidak ditemukan.", "Project not found.")}{" "}
        <Link
          href="/roadmap?view=projects"
          className="font-semibold text-accent hover:underline"
        >
          {L("Kembali ke Project", "Back to Projects")}
        </Link>
      </Empty>
    );
  }

  const as = agendas.filter((a) => a.project_id === id);
  const c = taskCounts(as.flatMap((a) => a.tasks));

  // Roadmap window covers all of this project's agendas (3–24 months).
  const first = startOfMonth(toDate(as[0]?.start_date ?? today));
  const last = as.reduce(
    (m, a) => (a.end_date > m ? a.end_date : m),
    as[0]?.end_date ?? today,
  );
  const months = Math.min(
    MONTHS_MAX,
    Math.max(3, differenceInCalendarMonths(toDate(last), first) + 1),
  );

  async function removeProject() {
    if (
      !(await askConfirm({
        title: L(
          `Hapus project "${project!.name}"?`,
          `Delete project "${project!.name}"?`,
        ),
        message: L(
          `${as.length} agenda beserta semua task-nya ikut terhapus.`,
          `${as.length} agenda(s) and all their tasks will be deleted too.`,
        ),
      }))
    )
      return;
    router.push("/roadmap?view=projects");
    removeLater({
      ids: [id],
      message: L(
        `Project "${project!.name}" dihapus`,
        `Project "${project!.name}" deleted`,
      ),
      commit: () => api.deleteProject(id),
    });
  }

  async function removeAgenda(agendaId: string, title: string) {
    if (
      !(await askConfirm({
        title: L(`Hapus agenda "${title}"?`, `Delete agenda "${title}"?`),
        message: L(
          "Semua task di agenda ini ikut terhapus.",
          "All tasks in this agenda will be deleted too.",
        ),
      }))
    )
      return;
    removeLater({
      ids: [agendaId],
      message: L(`Agenda "${title}" dihapus`, `Agenda "${title}" deleted`),
      commit: () => api.deleteAgenda(agendaId),
    });
  }

  const dl = (a: (typeof as)[number]) => deadlineOf(a, today!);

  return (
    <div className="flex flex-col gap-4">
      <Link
        href="/roadmap?view=projects"
        className="fade-in inline-flex w-fit items-center gap-1 text-[0.8rem] font-semibold text-muted transition hover:text-accent"
      >
        <Icon.ChevronLeft /> {L("Project", "Projects")}
      </Link>

      {/* project header */}
      <section className="card fade-in overflow-hidden rounded-2xl border border-line bg-surface">
        <span className="block h-1" style={{ background: project.color }} />
        <div className="flex flex-wrap items-center gap-4 p-4">
          <Ring pct={c.pct} color={project.color} size={52} />
          <div className="min-w-0 flex-1">
            <h1 className="truncate text-lg font-extrabold tracking-tight">
              {project.name}
            </h1>
            {project.description && (
              <p className="line-clamp-2 text-[0.8rem] text-muted">
                {project.description}
              </p>
            )}
            <div className="mt-1.5 flex flex-wrap items-center gap-2 text-[0.733rem] text-muted">
              {project.business_units.length ? (
                <UnitChips units={project.business_units} />
              ) : (
                <span>
                  {L(
                    "Belum membantu unit mana pun",
                    "Not supporting any unit yet",
                  )}
                </span>
              )}
              <span>
                {as.length} agenda · {c.done}/{c.total} task
              </span>
            </div>
          </div>
          <div className="flex w-full items-center gap-1 sm:w-auto">
            <IconButton
              label={L("Edit project", "Edit project")}
              onClick={() => setEditing(true)}
            >
              <Icon.Pencil />
            </IconButton>
            <IconButton
              label={L("Hapus project", "Delete project")}
              onClick={removeProject}
              className="hover:bg-red-500/10 hover:text-red-600"
            >
              <Icon.Trash />
            </IconButton>
            <Button
              variant="primary"
              className="ml-auto sm:ml-1"
              onClick={() => newAgenda({ project_id: id })}
            >
              <Icon.Plus /> Agenda
            </Button>
          </div>
        </div>
      </section>

      {as.length > 0 && (
        <Card className="fade-in overflow-hidden">
          <div className="flex flex-wrap items-center gap-3 border-b border-line px-4 py-2.5">
            <h2 className="flex-1 text-[0.867rem] font-bold">Timeline</h2>
            <RoadmapLegend />
          </div>
          <Roadmap
            from={first}
            months={months}
            projects={[project]}
            agendas={as}
            today={today}
            onOpen={openAgenda}
            editable
          />
        </Card>
      )}

      <Card className="fade-in overflow-hidden">
        <div className="flex items-center gap-3 border-b border-line px-4 py-2.5">
          <h2 className="flex-1 text-[0.867rem] font-bold">Agenda</h2>
          <span className="text-[0.733rem] text-muted">{as.length}</span>
        </div>
        {as.length === 0 ? (
          <div className="p-4">
            <Empty>
              {L(
                'Belum ada agenda. Klik "+ Agenda" untuk menambahkan.',
                'No agendas yet. Click "+ Agenda" to add one.',
              )}
            </Empty>
          </div>
        ) : (
          <ul className="stagger divide-y divide-line">
            {as.map((a, i) => {
              const st = agendaState(a.tasks);
              const ac = taskCounts(a.tasks);
              const d = dl(a);
              return (
                <li
                  key={a.id}
                  style={{ ["--i" as string]: i }}
                  className="group flex items-center gap-3 px-4 py-2.5 transition-colors hover:bg-surface-2"
                >
                  <button
                    onClick={() => openAgenda(a.id)}
                    className="flex min-w-0 flex-1 items-center gap-3 text-left"
                  >
                    <span
                      className="h-8 w-1 shrink-0 rounded-full border"
                      style={blockStyle(statusStyles[st].color)}
                    />
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center gap-2">
                        <span className="truncate text-[0.867rem] font-semibold group-hover:text-accent">
                          {a.title}
                        </span>
                        {d && (
                          <span
                            className={`shrink-0 rounded-full px-1.5 py-px text-[0.6rem] font-bold ${DEADLINE_CLS[d.level]}`}
                          >
                            {d.label}
                          </span>
                        )}
                      </span>
                      <span className="block truncate text-[0.733rem] text-muted">
                        {fmtRange(a.start_date, a.end_date)}
                        {a.notes ? ` · ${a.notes}` : ""}
                        {a.escalate_to.length
                          ? ` · ${L("Eskalasi", "Escalate")}: ${a.escalate_to.join(", ")}`
                          : ""}
                      </span>
                    </span>
                  </button>
                  <span className="hidden w-24 shrink-0 sm:block">
                    <span className="mb-1 flex justify-between text-[0.667rem] text-muted">
                      <span>{statusStyles[st].label}</span>
                      <span className="font-bold text-ink">
                        {ac.done}/{ac.total}
                      </span>
                    </span>
                    <span className="block h-1 overflow-hidden rounded-full bg-track">
                      <span
                        className="anim-width block h-full rounded-full bg-emerald-500"
                        style={{ width: `${ac.pct}%` }}
                      />
                    </span>
                  </span>
                  <IconButton
                    label={L(`Hapus ${a.title}`, `Delete ${a.title}`)}
                    onClick={() => removeAgenda(a.id, a.title)}
                    className="h-8 w-8 text-faint hover:text-red-600 sm:opacity-0 sm:group-hover:opacity-100 sm:focus:opacity-100"
                  >
                    <Icon.Trash />
                  </IconButton>
                </li>
              );
            })}
          </ul>
        )}
      </Card>

      {editing && (
        <ProjectForm project={project} onClose={() => setEditing(false)} />
      )}
    </div>
  );
}
