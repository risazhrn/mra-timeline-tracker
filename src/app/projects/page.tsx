"use client";

import Link from "next/link";
import { useState } from "react";
import { ProjectForm } from "@/components/ProjectForm";
import { useTracker } from "@/components/tracker-context";
import { askConfirm, Button, Empty, Icon, IconButton, Loading, PageHeader, ProgressBar, UnitChips, UnitFilter } from "@/components/ui";
import { api } from "@/lib/api";
import { agendaState, taskCounts } from "@/lib/status";
import { fmt } from "@/lib/dates";
import type { Project } from "@/lib/types";

export default function ProjectsPage() {
  const { loaded, visibleProjects, agendas, run } = useTracker();
  const [editing, setEditing] = useState<Project | "new" | null>(null);

  async function remove(p: Project, agendaCount: number) {
    if (!(await askConfirm({ title: `Hapus project "${p.name}"?`, message: `${agendaCount} agenda beserta semua task-nya ikut terhapus.` }))) return;
    await run(api.deleteProject(p.id));
  }

  return (
    <div className="flex flex-col gap-4">
      <PageHeader
        title="Projects"
        subtitle={`${visibleProjects.length} project`}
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
        <div className="stagger grid grid-cols-[repeat(auto-fill,minmax(260px,1fr))] gap-4">
          {visibleProjects.map((p, i) => {
            const as = agendas.filter((a) => a.project_id === p.id);
            const c = taskCounts(as.flatMap((a) => a.tasks));
            const next = as.find((a) => agendaState(a.tasks) !== "done");
            return (
              <div
                key={p.id}
                style={{ ["--i" as string]: i }}
                className="card lift group relative flex h-full flex-col overflow-hidden rounded-2xl border border-line bg-surface"
              >
                <span className="h-1 w-full" style={{ background: p.color }} />
                <div className="flex flex-1 flex-col gap-3 p-4">
                  <div className="flex items-center gap-3">
                    <span
                      className="grid h-9 w-9 shrink-0 place-items-center rounded-xl text-sm font-extrabold"
                      style={{ background: `${p.color}22`, color: p.color }}
                    >
                      {p.name.charAt(0).toUpperCase()}
                    </span>
                    <Link href={`/projects/${p.id}`} className="min-w-0 flex-1 truncate text-sm font-bold hover:text-accent" title={p.name}>
                      {p.name}
                    </Link>
                    <div className="flex shrink-0 gap-0.5 transition lg:opacity-0 lg:group-hover:opacity-100 lg:focus-within:opacity-100">
                      <IconButton label={`Edit ${p.name}`} onClick={() => setEditing(p)} className="h-8 w-8">
                        <Icon.Pencil />
                      </IconButton>
                      <IconButton label={`Hapus ${p.name}`} onClick={() => remove(p, as.length)} className="h-8 w-8 hover:text-red-600">
                        <Icon.Trash />
                      </IconButton>
                    </div>
                  </div>
                  <p className="line-clamp-2 min-h-[2lh] text-xs text-muted">{p.description || "Tanpa deskripsi"}</p>
                  <UnitChips units={p.business_units} />
                  <div className="mt-auto flex flex-col gap-1.5">
                    <div className="flex items-baseline justify-between text-[11px] text-muted">
                      <span>
                        {as.length} agenda · {c.done}/{c.total} task
                      </span>
                      <span className="text-xs font-extrabold text-ink">{c.pct}%</span>
                    </div>
                    <ProgressBar pct={c.pct} color={p.color} className="h-1.5" />
                  </div>
                </div>
                <Link
                  href={`/projects/${p.id}`}
                  className="flex items-center gap-2 border-t border-line bg-surface-2 px-4 py-2.5 text-[11px] transition hover:bg-accent-soft"
                >
                  <span className="min-w-0 flex-1 truncate text-muted">
                    {next ? `Berikutnya: ${next.title} · ${fmt(next.start_date, "d MMM")}` : as.length ? "Semua agenda selesai" : "Belum ada agenda"}
                  </span>
                  <span className="shrink-0 font-bold text-accent">Timeline →</span>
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
