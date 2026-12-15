"use client";

import Link from "next/link";
import { useState } from "react";
import { ProjectForm } from "@/components/ProjectForm";
import { useTracker } from "@/components/tracker-context";
import { Button, Empty, Icon, IconButton, Loading, PageHeader, ProgressBar, UnitChips, UnitFilter } from "@/components/ui";
import { api } from "@/lib/api";
import { agendaState, taskCounts } from "@/lib/status";
import { fmt } from "@/lib/dates";
import type { Project } from "@/lib/types";

export default function ProjectsPage() {
  const { loaded, visibleProjects, agendas, run } = useTracker();
  const [editing, setEditing] = useState<Project | "new" | null>(null);

  async function remove(p: Project, agendaCount: number) {
    if (!confirm(`Hapus project "${p.name}" beserta ${agendaCount} agenda dan semua task-nya?`)) return;
    await run(api.deleteProject(p.id));
  }

  return (
    <div className="fade-in flex flex-col gap-6">
      <PageHeader
        title="Projects"
        subtitle="Project tim beserta unit bisnis yang dibantu"
        actions={
          <Button variant="primary" onClick={() => setEditing("new")}>
            <Icon.Plus /> Project
          </Button>
        }
      />
      <UnitFilter />

      {!loaded ? (
        <Loading />
      ) : visibleProjects.length === 0 ? (
        <Empty>Belum ada project. Klik &quot;+ Project&quot; untuk menambahkan.</Empty>
      ) : (
        <div className="stagger grid grid-cols-[repeat(auto-fill,minmax(280px,1fr))] gap-4">
          {visibleProjects.map((p, i) => {
            const as = agendas.filter((a) => a.project_id === p.id);
            const c = taskCounts(as.flatMap((a) => a.tasks));
            const next = as.find((a) => agendaState(a.tasks) !== "done");
            return (
              <div key={p.id} style={{ ["--i" as string]: i }} className="card lift flex flex-col gap-3 rounded-2xl border border-line bg-surface p-4">
                <div className="flex items-start gap-2.5">
                  <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg text-xs font-extrabold" style={{ background: `${p.color}22`, color: p.color }}>
                    {p.name.charAt(0).toUpperCase()}
                  </span>
                  <div className="min-w-0 flex-1">
                    <Link href={`/projects/${p.id}`} className="text-sm font-bold hover:text-accent">
                      {p.name}
                    </Link>
                    {p.description && <p className="mt-0.5 line-clamp-2 text-xs text-muted">{p.description}</p>}
                  </div>
                  <IconButton label={`Edit ${p.name}`} onClick={() => setEditing(p)} className="-mt-1.5 h-9 w-9">
                    <Icon.Pencil />
                  </IconButton>
                  <IconButton
                    label={`Hapus ${p.name}`}
                    onClick={() => remove(p, as.length)}
                    className="-mr-2 -mt-1.5 h-9 w-9 hover:text-red-600"
                  >
                    <Icon.Trash />
                  </IconButton>
                </div>
                <UnitChips units={p.business_units} />
                <ProgressBar pct={c.pct} color={p.color} className="h-1.5" />
                <div className="flex justify-between gap-3 text-[11px] text-muted">
                  <span className="shrink-0">
                    {as.length} agenda · {c.done}/{c.total} task
                  </span>
                  <span className="truncate">
                    {next ? `Berikutnya: ${next.title} · ${fmt(next.start_date, "d MMM")}` : as.length ? "Semua selesai" : ""}
                  </span>
                </div>
                <Link
                  href={`/projects/${p.id}`}
                  className="border-t border-line pt-2.5 text-[11px] font-semibold text-accent hover:underline"
                >
                  Lihat timeline →
                </Link>
              </div>
            );
          })}
        </div>
      )}

      {editing && <ProjectForm project={editing === "new" ? undefined : editing} onClose={() => setEditing(null)} />}
    </div>
  );
}
