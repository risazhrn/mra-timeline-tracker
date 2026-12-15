"use client";

import { useState } from "react";
import { api } from "@/lib/api";
import type { Agenda, Task } from "@/lib/types";
import { agendaState, nextTaskStatus, taskCounts } from "@/lib/status";
import { blockStyle } from "@/lib/color";
import { useTracker } from "./tracker-context";
import { TagInput } from "./TagInput";
import { TaskCheckbox } from "./TaskCheckbox";
import { Button, Field, Icon, IconButton, Modal, ProgressBar, UnitChips, inputCls } from "./ui";

/**
 * Card shown when an agenda is clicked anywhere. Every field saves on its own
 * (on change for dates/project/checkboxes, on blur for text), with an optimistic local update.
 */
export function AgendaCard({ agenda, onClose }: { agenda: Agenda; onClose: () => void }) {
  const { projects, projectById, statusStyles, escalateAsList, run, mutateAgendas } = useTracker();
  const project = projectById.get(agenda.project_id);
  const [title, setTitle] = useState(agenda.title);
  const [notes, setNotes] = useState(agenda.notes ?? "");
  const [newTask, setNewTask] = useState("");
  const [dateError, setDateError] = useState<string | null>(null);

  const state = agendaState(agenda.tasks);
  const { done, total, pct } = taskCounts(agenda.tasks);

  function patchLocal(fn: (a: Agenda) => Agenda) {
    mutateAgendas((as) => as.map((a) => (a.id === agenda.id ? fn(a) : a)));
  }

  function saveAgenda(patch: Partial<Omit<Agenda, "id" | "tasks">>) {
    patchLocal((a) => ({ ...a, ...patch }));
    return run(api.updateAgenda(agenda.id, patch));
  }

  function saveText(field: "title" | "notes", value: string) {
    const v = value.trim();
    if (field === "title" && !v) return setTitle(agenda.title);
    if ((agenda[field] ?? "") === v) return;
    saveAgenda({ [field]: v || null });
  }

  function saveEscalation(names: string[]) {
    patchLocal((a) => ({ ...a, escalate_to: names }));
    return run(api.setEscalation(agenda.id, names, escalateAsList));
  }

  function saveDate(field: "start_date" | "end_date", value: string) {
    if (!value) return;
    const start = field === "start_date" ? value : agenda.start_date;
    const end = field === "end_date" ? value : agenda.end_date;
    if (end < start) return setDateError("Tanggal selesai tidak boleh sebelum tanggal mulai.");
    setDateError(null);
    saveAgenda({ [field]: value });
  }

  function patchTask(task: Task, patch: Partial<Task>) {
    patchLocal((a) => ({ ...a, tasks: a.tasks.map((t) => (t.id === task.id ? { ...t, ...patch } : t)) }));
    return run(api.updateTask(task.id, patch));
  }

  async function addTask(e?: { preventDefault(): void }) {
    e?.preventDefault();
    const t = newTask.trim();
    if (!t) return;
    setNewTask("");
    const position = agenda.tasks.length ? Math.max(...agenda.tasks.map((x) => x.position)) + 1 : 0;
    await run(api.createTask(agenda.id, t, position));
  }

  async function deleteTask(task: Task) {
    if (!confirm(`Hapus task "${task.title}"?`)) return;
    patchLocal((a) => ({ ...a, tasks: a.tasks.filter((t) => t.id !== task.id) }));
    await run(api.deleteTask(task.id));
  }

  async function deleteAgenda() {
    if (!confirm(`Hapus agenda "${agenda.title}" beserta ${total} task-nya?`)) return;
    if (await run(api.deleteAgenda(agenda.id))) onClose();
  }

  const header = (
    <div className="flex items-start gap-3 border-b px-5 py-4 transition-colors" style={blockStyle(statusStyles[state].color)}>
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2 text-xs font-semibold opacity-90">
          <span className="h-2 w-2 rounded-full" style={{ background: project?.color }} />
          {project?.name}
        </div>
        <input
          aria-label="Judul agenda"
          className="mt-1 w-full rounded-md bg-transparent px-1 -mx-1 text-base font-extrabold outline-none focus:bg-black/5 dark:focus:bg-white/10"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          onBlur={() => saveText("title", title)}
          onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
        />
        {project && <UnitChips units={project.business_units} className="mt-2" />}
      </div>
      <div className="shrink-0 text-right">
        <div className="text-xs font-semibold opacity-80">Done</div>
        <div className="text-lg font-extrabold">
          {done} / {total}
        </div>
      </div>
      <IconButton label="Tutup" onClick={onClose} className="-mr-2 -mt-1 text-current hover:bg-black/5 dark:hover:bg-white/10">
        <Icon.X />
      </IconButton>
    </div>
  );

  return (
    <Modal
      title={agenda.title}
      onClose={onClose}
      header={header}
      footer={
        <>
          <Button variant="danger" onClick={deleteAgenda}>
            <Icon.Trash /> Hapus agenda
          </Button>
          <span className="flex-1 text-right text-xs text-muted">Tersimpan otomatis · {statusStyles[state].label}</span>
          <Button variant="primary" onClick={onClose}>
            Selesai
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-5 px-5 py-5">
        <ProgressBar pct={pct} color="#16a34a" />

        <div className="grid gap-3 sm:grid-cols-3">
          <Field label="Mulai">
            <input
              type="date"
              className={inputCls}
              value={agenda.start_date}
              onChange={(e) => saveDate("start_date", e.target.value)}
            />
          </Field>
          <Field label="Selesai">
            <input
              type="date"
              className={inputCls}
              value={agenda.end_date}
              min={agenda.start_date}
              onChange={(e) => saveDate("end_date", e.target.value)}
            />
          </Field>
          <Field label="Project">
            <select
              className={inputCls}
              value={agenda.project_id}
              onChange={(e) => saveAgenda({ project_id: e.target.value })}
            >
              {projects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </Field>
        </div>
        {dateError && <p className="-mt-3 text-sm text-red-600 dark:text-red-400">{dateError}</p>}

        <section>
          <h3 className="mb-2 text-sm font-semibold">Action:</h3>
          {agenda.tasks.length === 0 && <p className="py-2 text-sm text-muted">Belum ada task.</p>}
          <ul className="flex flex-col">
            {agenda.tasks.map((t) => (
              <li key={t.id} className="group flex min-h-11 items-center gap-3">
                <TaskCheckbox status={t.status} title={t.title} onClick={() => patchTask(t, { status: nextTaskStatus(t.status) })} />
                <input
                  key={t.title}
                  aria-label="Judul task"
                  defaultValue={t.title}
                  onBlur={(e) => {
                    const v = e.target.value.trim();
                    if (!v) e.target.value = t.title;
                    else if (v !== t.title) patchTask(t, { title: v });
                  }}
                  onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
                  className={`h-9 min-w-0 flex-1 rounded-md bg-transparent px-2 text-sm outline-none focus:bg-surface-2 focus:ring-1 focus:ring-line ${
                    t.status === "done" ? "text-muted line-through" : ""
                  }`}
                />
                {t.status !== "open" && (
                  <span
                    className={`text-xs font-semibold ${
                      t.status === "pending" ? "text-orange-700 dark:text-orange-300" : "text-green-700 dark:text-green-300"
                    }`}
                  >
                    {t.status === "pending" ? "Pending" : "Selesai"}
                  </span>
                )}
                <IconButton
                  label={`Hapus task ${t.title}`}
                  onClick={() => deleteTask(t)}
                  className="h-9 w-9 opacity-60 hover:text-red-600 group-hover:opacity-100"
                >
                  <Icon.Trash />
                </IconButton>
              </li>
            ))}
          </ul>
          <form onSubmit={addTask} className="mt-2 flex gap-2">
            <input
              aria-label="Task baru"
              className={inputCls}
              placeholder="Tambah task…"
              value={newTask}
              onChange={(e) => setNewTask(e.target.value)}
            />
            <Button type="submit" variant="primary" disabled={!newTask.trim()}>
              <Icon.Plus /> Tambah
            </Button>
          </form>
          <p className="mt-2 text-xs text-muted">Klik kotak: kosong → ✓ selesai → – pending → kosong</p>
        </section>

        {/* Not a <label>: a label would forward clicks to the first tag's remove button. */}
        <div className="flex flex-col gap-1.5 text-sm font-medium">
          Need to escalate to
          <TagInput
            label="Need to escalate to"
            value={agenda.escalate_to}
            onChange={saveEscalation}
            placeholder="Ketik nama Bapak / Ibu, lalu Enter"
          />
          <span className="text-xs font-normal text-muted">Enter atau koma untuk menambah orang · × untuk menghapus</span>
        </div>

        <Field label="Catatan">
          <textarea
            className={`${inputCls} h-auto py-2`}
            rows={2}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            onBlur={() => saveText("notes", notes)}
          />
        </Field>
      </div>
    </Modal>
  );
}
