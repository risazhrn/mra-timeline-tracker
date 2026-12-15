"use client";

import { useState } from "react";
import { api } from "@/lib/api";
import { shiftISO, toISO } from "@/lib/dates";
import { useTracker, type AgendaDraft } from "./tracker-context";
import { Button, Field, Modal, inputCls } from "./ui";

/** "+ Agenda" form. On success the new agenda's card opens so tasks can be added right away. */
export function AgendaForm({
  draft,
  onClose,
  onCreated,
}: {
  draft: AgendaDraft;
  onClose: () => void;
  onCreated: (id: string) => void;
}) {
  const { projects, visibleProjects, today, run } = useTracker();
  const [form, setForm] = useState(() => {
    const start = draft.start_date ?? today ?? toISO(new Date());
    return {
      project_id: draft.project_id ?? visibleProjects[0]?.id ?? projects[0]?.id ?? "",
      title: "",
      start_date: start,
      end_date: draft.end_date ?? shiftISO(start, 6),
      notes: "",
    };
  });
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!form.project_id) return setError("Pilih project dulu (buat project di halaman Projects).");
    if (form.end_date < form.start_date) return setError("Tanggal selesai tidak boleh sebelum tanggal mulai.");
    setSaving(true);
    const res = await api.createAgenda({ ...form, title: form.title.trim(), notes: form.notes.trim() || null });
    setSaving(false);
    if (await run(Promise.resolve(res))) onCreated(res.data!.id);
  }

  return (
    <Modal title="Agenda baru" onClose={onClose}>
      <form onSubmit={submit} className="flex flex-col gap-4 px-5 py-5">
        <Field label="Project">
          <select
            className={inputCls}
            value={form.project_id}
            onChange={(e) => setForm({ ...form, project_id: e.target.value })}
            required
          >
            {projects.length === 0 && <option value="">Belum ada project</option>}
            {projects.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Judul agenda">
          <input
            className={inputCls}
            placeholder="mis. UAT, Go Live 1"
            value={form.title}
            onChange={(e) => setForm({ ...form, title: e.target.value })}
            required
            autoFocus
          />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Mulai">
            <input
              type="date"
              className={inputCls}
              value={form.start_date}
              onChange={(e) => setForm({ ...form, start_date: e.target.value })}
              required
            />
          </Field>
          <Field label="Selesai">
            <input
              type="date"
              className={inputCls}
              value={form.end_date}
              min={form.start_date}
              onChange={(e) => setForm({ ...form, end_date: e.target.value })}
              required
            />
          </Field>
        </div>
        <Field label="Catatan (opsional)">
          <input
            className={inputCls}
            placeholder="mis. Media + Retail"
            value={form.notes}
            onChange={(e) => setForm({ ...form, notes: e.target.value })}
          />
        </Field>
        {error && <p className="text-sm text-red-600 dark:text-red-400">{error}</p>}
        <div className="flex justify-end gap-2 pt-1">
          <Button onClick={onClose}>Batal</Button>
          <Button type="submit" variant="primary" disabled={saving}>
            {saving ? "Menyimpan…" : "Simpan & tambah task"}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
