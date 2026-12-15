"use client";

import { useState } from "react";
import { api } from "@/lib/api";
import { daysBetween, shiftISO, toISO } from "@/lib/dates";
import { useTracker, type AgendaDraft } from "./tracker-context";
import { Button, Field, Icon, Modal, inputCls } from "./ui";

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

  const project = projects.find((p) => p.id === form.project_id);
  const days = form.end_date >= form.start_date ? daysBetween(form.start_date, form.end_date) + 1 : 0;

  return (
    <Modal
      title="Agenda baru"
      subtitle="Task bisa ditambahkan setelah disimpan"
      icon={<Icon.Calendar />}
      onClose={onClose}
      footer={
        <>
          {error ? <p className="flex-1 text-[11px] font-semibold text-red-600 dark:text-red-400">{error}</p> : <span className="flex-1" />}
          <Button onClick={onClose}>Batal</Button>
          <Button type="submit" form="agenda-form" variant="primary" disabled={saving || !form.title.trim()}>
            {saving ? "Menyimpan…" : "Simpan"}
          </Button>
        </>
      }
    >
      <form id="agenda-form" onSubmit={submit} className="flex flex-col gap-4 px-5 pb-5 pt-1">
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
        <Field label="Project">
          <span className="relative block">
            <span
              className="pointer-events-none absolute left-3 top-1/2 h-2.5 w-2.5 -translate-y-1/2 rounded-full"
              style={{ background: project?.color ?? "var(--faint)" }}
            />
            <select
              className={`${inputCls} pl-8`}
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
          </span>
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
        {days > 0 && <p className="-mt-2 text-[11px] text-muted">Durasi {days} hari</p>}
        <Field label="Catatan">
          <input
            className={inputCls}
            placeholder="Opsional, mis. Media + Retail"
            value={form.notes}
            onChange={(e) => setForm({ ...form, notes: e.target.value })}
          />
        </Field>
      </form>
    </Modal>
  );
}
