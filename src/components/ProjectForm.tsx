"use client";

import { useState } from "react";
import { api } from "@/lib/api";
import type { Project } from "@/lib/types";
import { useTracker } from "./tracker-context";
import { Button, ColorPicker, Icon, Modal, PROJECT_COLORS, UnitPicker } from "./ui";
import { L, T } from "@/lib/i18n";

/** Create (no `project`) or edit a project: name, description, color, and the units it helps. */
export function ProjectForm({ project, onClose }: { project?: Project; onClose: () => void }) {
  const { units, projects, run } = useTracker();
  const prevUnitIds = project?.business_units.map((u) => u.id) ?? [];
  const [form, setForm] = useState({
    name: project?.name ?? "",
    description: project?.description ?? "",
    // new projects start with a color no other project uses yet, so their roadmap rails differ
    color: project?.color ?? PROJECT_COLORS.find((c) => !projects.some((p) => p.color.toLowerCase() === c)) ?? PROJECT_COLORS[0],
    unitIds: prevUnitIds,
  });
  const [saving, setSaving] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const p = { name: form.name.trim(), description: form.description.trim() || null, color: form.color };
    if (!p.name) return;
    setSaving(true);
    const ok = await run(
      project ? api.updateProject(project.id, p, form.unitIds, prevUnitIds) : api.createProject(p, form.unitIds),
      project ? L(`Project "${p.name}" diperbarui`, `Project "${p.name}" updated`) : L(`Project "${p.name}" dibuat`, `Project "${p.name}" created`),
    );
    setSaving(false);
    if (ok) onClose();
  }

  const toggle = (id: string) =>
    setForm((f) => ({ ...f, unitIds: f.unitIds.includes(id) ? f.unitIds.filter((x) => x !== id) : [...f.unitIds, id] }));

  const name = form.name.trim();
  const label = "text-[0.733rem] font-bold uppercase tracking-wider text-faint";

  return (
    <Modal
      title={project ? L("Edit project", "Edit project") : L("Project baru", "New project")}
      icon={<Icon.Folder />}
      onClose={onClose}
      footer={
        <>
          <span className="flex-1" />
          <Button onClick={onClose}>{T.cancel()}</Button>
          <Button type="submit" form="project-form" variant="primary" disabled={saving || !name}>
            {saving ? T.saving() : project ? T.save() : L("Buat project", "Create project")}
          </Button>
        </>
      }
    >
      <form id="project-form" onSubmit={submit} className="flex flex-col">
        {/* live preview */}
        <div className="flex items-center gap-3 border-b border-line px-5 py-4" style={{ background: `${form.color}14` }}>
          <span
            className="grid h-11 w-11 shrink-0 place-items-center rounded-xl text-base font-extrabold text-white shadow-md transition-colors"
            style={{ background: form.color }}
          >
            {(name.charAt(0) || "P").toUpperCase()}
          </span>
          <div className="min-w-0 flex-1">
            <input
              className="w-full rounded-md bg-transparent text-[1rem] font-extrabold outline-none placeholder:text-faint"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              placeholder={L("Nama project", "Project name")}
              aria-label={L("Nama project", "Project name")}
              required
              autoFocus
            />
            <div className="truncate text-[0.733rem] text-muted">
              {form.unitIds.length
                ? `${L("Membantu", "Supports")} ${units.filter((u) => form.unitIds.includes(u.id)).map((u) => u.name).join(", ")}`
                : L("Belum memilih unit", "No unit selected")}
            </div>
          </div>
        </div>

        <div className="flex flex-col gap-5 px-5 py-5">
          <label className="flex flex-col gap-1.5">
            <span className={label}>{L("Deskripsi", "Description")}</span>
            <textarea
              className="min-h-16 w-full resize-y rounded-lg border border-line bg-surface-2 px-3 py-2 text-[0.867rem] text-ink outline-none transition placeholder:text-faint focus:border-accent focus:ring-2 focus:ring-accent/25"
              rows={2}
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              placeholder={T.optional()}
            />
          </label>
          <div className="flex flex-col gap-2">
            <span className={label}>{L("Membantu unit bisnis", "Supports business units")}</span>
            <UnitPicker units={units} selected={form.unitIds} onToggle={toggle} />
          </div>
          <div className="flex flex-col gap-2">
            <span className={label}>{L("Warna", "Color")}</span>
            <ColorPicker value={form.color} onChange={(color) => setForm({ ...form, color })} />
          </div>
        </div>
      </form>
    </Modal>
  );
}
