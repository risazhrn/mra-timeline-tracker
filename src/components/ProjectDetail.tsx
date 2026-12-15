"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { differenceInCalendarMonths, startOfMonth } from "date-fns";
import { ProjectForm } from "@/components/ProjectForm";
import { Roadmap, RoadmapLegend } from "@/components/Roadmap";
import { useTracker } from "@/components/tracker-context";
import { Button, Card, Empty, Icon, IconButton, Loading, UnitChips } from "@/components/ui";
import { api } from "@/lib/api";
import { agendaState, taskCounts } from "@/lib/status";
import { blockStyle } from "@/lib/color";
import { fmtRange, toDate } from "@/lib/dates";

export function ProjectDetail({ id }: { id: string }) {
  const router = useRouter();
  const { loaded, today, projectById, agendas, statusStyles, openAgenda, newAgenda, run } = useTracker();
  const [editing, setEditing] = useState(false);

  if (!loaded || !today) return <Loading />;
  const project = projectById.get(id);
  if (!project) {
    return (
      <Empty>
        Project tidak ditemukan.{" "}
        <Link href="/projects" className="font-semibold text-accent hover:underline">
          Kembali ke Projects
        </Link>
      </Empty>
    );
  }

  const as = agendas.filter((a) => a.project_id === id);
  const c = taskCounts(as.flatMap((a) => a.tasks));

  // Roadmap window covers all of this project's agendas (3–12 months).
  const first = startOfMonth(toDate(as[0]?.start_date ?? today));
  const last = as.reduce((m, a) => (a.end_date > m ? a.end_date : m), as[0]?.end_date ?? today);
  const months = Math.min(12, Math.max(3, differenceInCalendarMonths(toDate(last), first) + 1));

  async function removeProject() {
    if (!confirm(`Hapus project "${project!.name}" beserta ${as.length} agenda dan semua task-nya?`)) return;
    if (await run(api.deleteProject(id))) router.push("/projects");
  }

  async function removeAgenda(agendaId: string, title: string) {
    if (!confirm(`Hapus agenda "${title}" beserta semua task-nya?`)) return;
    await run(api.deleteAgenda(agendaId));
  }

  return (
    <div className="fade-in flex flex-col gap-6">
      <div>
        <Link href="/projects" className="inline-flex items-center gap-1 text-sm font-medium text-accent hover:underline">
          <Icon.ChevronLeft /> Projects
        </Link>
        <div className="mt-3 flex flex-wrap items-start gap-4">
          <div className="min-w-60 flex-1">
            <div className="flex items-center gap-3">
              <span className="h-4 w-4 rounded" style={{ background: project.color }} />
              <h1 className="text-lg font-extrabold tracking-tight">{project.name}</h1>
            </div>
            {project.description && <p className="mt-1 text-muted">{project.description}</p>}
            <div className="mt-2 flex flex-wrap items-center gap-2 text-[13px] text-muted">
              {project.business_units.length ? (
                <>
                  Membantu: <UnitChips units={project.business_units} />
                </>
              ) : (
                "Belum ditandai membantu unit bisnis mana"
              )}
              <span>· {c.pct}% selesai · {c.done}/{c.total} task</span>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button onClick={() => setEditing(true)}>
              <Icon.Pencil /> Edit project
            </Button>
            <Button variant="danger" onClick={removeProject}>
              <Icon.Trash /> Hapus
            </Button>
            <Button variant="primary" onClick={() => newAgenda({ project_id: id })}>
              <Icon.Plus /> Agenda
            </Button>
          </div>
        </div>
      </div>

      {as.length > 0 && (
        <Card className="overflow-hidden">
          <div className="flex flex-wrap items-center gap-3 border-b border-line px-4 py-3">
            <h2 className="flex-1 font-semibold">Timeline</h2>
            <RoadmapLegend />
          </div>
          <Roadmap
            from={first}
            months={months}
            projects={[project]}
            agendas={as}
            today={today}
            onOpen={openAgenda}
            linkProjects={false}
          />
        </Card>
      )}

      <Card className="overflow-hidden">
        <div className="flex items-center gap-3 border-b border-line px-5 py-3">
          <h2 className="flex-1 font-semibold">Agenda ({as.length})</h2>
        </div>
        {as.length === 0 ? (
          <div className="p-5">
            <Empty>Belum ada agenda. Klik &quot;+ Agenda&quot; untuk menambahkan.</Empty>
          </div>
        ) : (
          <ul className="divide-y divide-line">
            {as.map((a) => {
              const st = agendaState(a.tasks);
              const ac = taskCounts(a.tasks);
              return (
                <li key={a.id} className="flex flex-wrap items-center gap-3 px-5 py-3">
                  <span className="shrink-0 rounded-full border px-2.5 py-1 text-xs font-semibold" style={blockStyle(statusStyles[st].color)}>
                    {statusStyles[st].label}
                  </span>
                  <button onClick={() => openAgenda(a.id)} className="min-w-48 flex-1 text-left">
                    <span className="block font-semibold hover:underline">{a.title}</span>
                    <span className="block text-xs text-muted">
                      {fmtRange(a.start_date, a.end_date)}
                      {a.notes ? ` · ${a.notes}` : ""}
                    </span>
                  </button>
                  {a.escalate_to.length > 0 && (
                    <span className="flex items-center gap-1 text-xs font-medium text-orange-700 dark:text-orange-300">
                      <Icon.Flag className="h-3.5 w-3.5" /> {a.escalate_to.join(", ")}
                    </span>
                  )}
                  <span className="w-28 shrink-0">
                    <span className="mb-1 block text-right text-xs font-semibold">
                      Done {ac.done}/{ac.total}
                    </span>
                    <span className="block h-1.5 overflow-hidden rounded-full bg-track">
                      <span className="anim-width block h-full rounded-full bg-green-600" style={{ width: `${ac.pct}%` }} />
                    </span>
                  </span>
                  <IconButton label={`Edit ${a.title}`} onClick={() => openAgenda(a.id)}>
                    <Icon.Pencil />
                  </IconButton>
                  <IconButton label={`Hapus ${a.title}`} onClick={() => removeAgenda(a.id, a.title)} className="hover:text-red-600">
                    <Icon.Trash />
                  </IconButton>
                </li>
              );
            })}
          </ul>
        )}
      </Card>

      {editing && <ProjectForm project={project} onClose={() => setEditing(false)} />}
    </div>
  );
}

