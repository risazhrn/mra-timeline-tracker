"use client";

import { useState } from "react";
import { api } from "@/lib/api";
import type { Project } from "@/lib/types";
import { useTracker } from "./tracker-context";
import { Button, ColorPicker, Field, Modal, PROJECT_COLORS, UnitPicker, inputCls } from "./ui";

/** Create (no `project`) or edit a project: name, description, color, and the units it helps. */
export function ProjectForm({ project, onClose }: { project?: Project; onClose: () => void }) {
  const { units, run } = useTracker();
  const prevUnitIds = project?.business_units.map((u) => u.id) ?? [];
  const [form, setForm] = useState({
    name: project?.name ?? "",
    description: project?.description ?? "",
    color: project?.color ?? PROJECT_COLORS[0],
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
    );
    setSaving(false);
    if (ok) onClose();
  }

  const toggle = (id: string) =>
    setForm((f) => ({ ...f, unitIds: f.unitIds.includes(id) ? f.unitIds.filter((x) => x !== id) : [...f.unitIds, id] }));

  return (
    <Modal title={project ? "Edit project" : "Project baru"} onClose={onClose}>
      <form onSubmit={submit} className="flex flex-col gap-4 px-5 py-5">
        <Field label="Nama project">
          <input
            className={inputCls}
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
            placeholder="mis. Data Warehouse"
            required
            autoFocus
          />
        </Field>
        <Field label="Deskripsi (opsional)">
          <textarea
            className={`${inputCls} h-auto py-2`}
            rows={2}
            value={form.description}
            onChange={(e) => setForm({ ...form, description: e.target.value })}
          />
        </Field>
        <div className="flex flex-col gap-1.5 text-sm font-medium">
          Membantu unit bisnis
          <UnitPicker units={units} selected={form.unitIds} onToggle={toggle} />
        </div>
        <div className="flex flex-col gap-1.5 text-sm font-medium">
          Warna
          <ColorPicker value={form.color} onChange={(color) => setForm({ ...form, color })} />
        </div>
        <div className="flex justify-end gap-2 pt-1">
          <Button onClick={onClose}>Batal</Button>
          <Button type="submit" variant="primary" disabled={saving}>
            {saving ? "Menyimpan…" : "Simpan"}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
