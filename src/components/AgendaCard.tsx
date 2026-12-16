"use client";

import { useState } from "react";
import { api } from "@/lib/api";
import type { Agenda, Task } from "@/lib/types";
import { agendaState, nextTaskStatus, taskCounts } from "@/lib/status";
import { blockStyle } from "@/lib/color";
import { useTracker } from "./tracker-context";
import { TagInput } from "./TagInput";
import { TaskCheckbox } from "./TaskCheckbox";
import { askConfirm, Button, Field, Icon, IconButton, Modal, ProgressBar, SectionLabel, UnitChips, inputCls } from "./ui";
import { DEADLINE_CLS, deadlineOf } from "@/lib/deadline";
import { L, T } from "@/lib/i18n";

/**
 * Card shown when an agenda is clicked anywhere. Every field saves on its own
 * (on change for dates/project/checkboxes, on blur for text), with an optimistic local update.
 */
export function AgendaCard({ agenda, onClose }: { agenda: Agenda; onClose: () => void }) {
  const { projects, projectById, statusStyles, escalateAsList, today, run, removeLater, mutateAgendas } = useTracker();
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

  function saveAgenda(patch: Partial<Omit<Agenda, "id" | "tasks">>, message = L("Agenda diperbarui", "Agenda updated")) {
    patchLocal((a) => ({ ...a, ...patch }));
    return run(api.updateAgenda(agenda.id, patch), { message, key: `agenda-${agenda.id}` });
  }

  function saveText(field: "title" | "notes", value: string) {
    const v = value.trim();
    if (field === "title" && !v) return setTitle(agenda.title);
    if ((agenda[field] ?? "") === v) return;
    saveAgenda({ [field]: v || null }, field === "title" ? L("Judul agenda disimpan", "Agenda title saved") : L("Catatan disimpan", "Notes saved"));
  }

  function saveEscalation(names: string[]) {
    patchLocal((a) => ({ ...a, escalate_to: names }));
    return run(api.setEscalation(agenda.id, names, escalateAsList), { message: L("Daftar eskalasi diperbarui", "Escalation list updated"), key: `esc-${agenda.id}` });
  }

  function saveDate(field: "start_date" | "end_date", value: string) {
    if (!value) return;
    const start = field === "start_date" ? value : agenda.start_date;
    const end = field === "end_date" ? value : agenda.end_date;
    if (end < start) return setDateError(L("Tanggal selesai tidak boleh sebelum tanggal mulai.", "End date can't be before the start date."));
    setDateError(null);
    saveAgenda({ [field]: value }, L("Tanggal agenda diperbarui", "Agenda dates updated"));
  }

  const STATUS_MSG = { open: L("belum selesai", "open"), done: L("selesai", "done"), pending: "pending" };

  function patchTask(task: Task, patch: Partial<Task>) {
    patchLocal((a) => ({ ...a, tasks: a.tasks.map((t) => (t.id === task.id ? { ...t, ...patch } : t)) }));
    const message = patch.status
      ? L(`"${task.title}" ditandai ${STATUS_MSG[patch.status]}`, `"${task.title}" marked ${STATUS_MSG[patch.status]}`)
      : L("Task diperbarui", "Task updated");
    return run(api.updateTask(task.id, patch), { message, key: `task-${task.id}` });
  }

  async function addTask(e?: { preventDefault(): void }) {
    e?.preventDefault();
    const t = newTask.trim();
    if (!t) return;
    setNewTask("");
    const position = agenda.tasks.length ? Math.max(...agenda.tasks.map((x) => x.position)) + 1 : 0;
    await run(api.createTask(agenda.id, t, position), L(`Task "${t}" ditambahkan`, `Task "${t}" added`));
  }

  async function deleteTask(task: Task) {
    // Small and undoable, so no confirmation dialog.
    removeLater({ ids: [task.id], message: L(`Task "${task.title}" dihapus`, `Task "${task.title}" deleted`), commit: () => api.deleteTask(task.id) });
  }

  async function deleteAgenda() {
    if (!(await askConfirm({
          title: L(`Hapus agenda "${agenda.title}"?`, `Delete agenda "${agenda.title}"?`),
          message: L(`${total} task di agenda ini ikut terhapus.`, `${total} task(s) in this agenda will be deleted too.`),
        }))) return;
    onClose();
    removeLater({ ids: [agenda.id], message: L(`Agenda "${agenda.title}" dihapus`, `Agenda "${agenda.title}" deleted`), commit: () => api.deleteAgenda(agenda.id) });
  }

  const dl = today ? deadlineOf(agenda, today) : null;
  const st = statusStyles[state];

  const header = (
    <div className="relative px-5 pb-4 pt-3 sm:pt-4">
      <div className="flex items-center gap-2">
        <span className="rounded-full border px-2 py-0.5 text-[0.667rem] font-bold transition-colors" style={blockStyle(st.color)}>
          {st.label}
        </span>
        {dl && <span className={`rounded-full px-2 py-0.5 text-[0.667rem] font-bold ${DEADLINE_CLS[dl.level]}`}>{dl.label}</span>}
        <span className="flex min-w-0 items-center gap-1.5 text-[0.733rem] font-semibold text-muted">
          <span className="h-2 w-2 shrink-0 rounded-full" style={{ background: project?.color }} />
          <span className="truncate">{project?.name}</span>
        </span>
        <span className="flex-1" />
        <IconButton label={T.close()} onClick={onClose} className="-mr-2 h-8 w-8">
          <Icon.X />
        </IconButton>
      </div>
      <input
        aria-label={L("Judul agenda", "Agenda title")}
        className="-mx-1.5 mt-1 w-[calc(100%+0.75rem)] rounded-md bg-transparent px-1.5 py-0.5 text-lg font-extrabold outline-none transition hover:bg-surface-2 focus:bg-surface-2 focus:ring-2 focus:ring-accent/25"
        value={title}
        onChange={(e) => setTitle(e.target.value)}
        onBlur={() => saveText("title", title)}
        onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
      />
      {project && <UnitChips units={project.business_units} className="mt-1.5" />}
      <div className="mt-3 flex items-center gap-3">
        <ProgressBar pct={pct} color="linear-gradient(90deg,#22c55e,#4ade80)" className="h-1.5 flex-1" />
        <span className="text-xs font-extrabold">
          {done}/{total}
        </span>
      </div>
    </div>
  );

  return (
    <Modal
      title={agenda.title}
      onClose={onClose}
      header={header}
      size="lg"
      footer={
        <>
          <IconButton label={L("Hapus agenda", "Delete agenda")} onClick={deleteAgenda} className="hover:bg-red-500/10 hover:text-red-600">
            <Icon.Trash />
          </IconButton>
          <span className="flex flex-1 items-center gap-1.5 text-[0.733rem] text-muted">
            <Icon.Check className="h-3 w-3 text-emerald-500" /> {L("Tersimpan otomatis", "Saved automatically")}
          </span>
          <Button variant="primary" onClick={onClose}>
            {T.done()}
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-6 border-t border-line px-5 py-5">
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          <Field label={T.start()}>
            <input type="date" className={inputCls} value={agenda.start_date} onChange={(e) => saveDate("start_date", e.target.value)} />
          </Field>
          <Field label={T.end()}>
            <input
              type="date"
              className={inputCls}
              value={agenda.end_date}
              min={agenda.start_date}
              onChange={(e) => saveDate("end_date", e.target.value)}
            />
          </Field>
          <div className="col-span-2 sm:col-span-1">
            <Field label="Project">
              <select className={inputCls} value={agenda.project_id} onChange={(e) => saveAgenda({ project_id: e.target.value })}>
                {projects.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </Field>
          </div>
        </div>
        {dateError && <p className="-mt-4 text-[0.733rem] font-semibold text-red-600 dark:text-red-400">{dateError}</p>}

        <section>
          <SectionLabel extra={<span className="text-[0.667rem] text-faint" title={L("Klik kotak: kosong → ✓ selesai → – pending", "Click the box: empty → ✓ done → – pending")}>
              {L("Klik kotak untuk ganti status", "Click a box to change status")}
            </span>
          }
        >
          {L("Aksi", "Action")}
          </SectionLabel>
          <ul className="flex flex-col divide-y divide-line rounded-xl border border-line">
            {agenda.tasks.length === 0 && <li className="px-3 py-4 text-center text-xs text-muted">{L("Belum ada task.", "No tasks yet.")}</li>}
            {agenda.tasks.map((t) => (
              <li key={t.id} className="group flex items-center gap-2.5 px-3 py-1.5 transition-colors hover:bg-surface-2">
                <TaskCheckbox status={t.status} title={t.title} onClick={() => patchTask(t, { status: nextTaskStatus(t.status) })} />
                <input
                  key={t.title}
                  aria-label={L("Judul task", "Task title")}
                  defaultValue={t.title}
                  onBlur={(e) => {
                    const v = e.target.value.trim();
                    if (!v) e.target.value = t.title;
                    else if (v !== t.title) patchTask(t, { title: v });
                  }}
                  onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
                  className={`h-8 min-w-0 flex-1 rounded-md bg-transparent px-1.5 text-[0.867rem] outline-none focus:bg-surface focus:ring-1 focus:ring-line ${
                    t.status === "done" ? "text-muted line-through" : ""
                  }`}
                />
                {t.status === "pending" && (
                  <span className="rounded-full bg-orange-500/10 px-2 py-0.5 text-[0.667rem] font-bold text-orange-700 dark:text-orange-300">Pending</span>
                )}
                <IconButton
                  label={L(`Hapus task ${t.title}`, `Delete task ${t.title}`)}
                  onClick={() => deleteTask(t)}
                  className="h-7 w-7 text-faint hover:text-red-600 sm:opacity-0 sm:group-hover:opacity-100 sm:focus:opacity-100"
                >
                  <Icon.Trash className="h-3.5 w-3.5" />
                </IconButton>
              </li>
            ))}
            <li>
              <form onSubmit={addTask} className="flex items-center gap-2 px-3 py-1.5">
                <Icon.Plus className="h-4 w-4 shrink-0 text-faint" />
                <input
                  aria-label={L("Task baru", "New task")}
                  className="h-8 min-w-0 flex-1 bg-transparent px-1.5 text-[0.867rem] outline-none placeholder:text-faint"
                  placeholder={L("Tambah task, lalu Enter", "Add a task, then Enter")}
                  value={newTask}
                  onChange={(e) => setNewTask(e.target.value)}
                />
                {newTask.trim() && (
                  <Button type="submit" variant="primary" className="pop h-7 px-2.5 text-xs">
                    {L("Tambah", "Add")}
                  </Button>
                )}
              </form>
            </li>
          </ul>
        </section>

        {/* Not a <label>: a label would forward clicks to the first tag's remove button. */}
        <section>
          <SectionLabel>{T.escalate()}</SectionLabel>
          <TagInput label={T.escalate()} value={agenda.escalate_to} onChange={saveEscalation} placeholder={L("Ketik nama, lalu Enter", "Type a name, then Enter")} />
        </section>

        <Field label={T.notes()}>
          <textarea
            className="min-h-16 w-full resize-y rounded-lg border border-line bg-surface-2 px-3 py-2 text-[0.867rem] text-ink outline-none transition placeholder:text-faint focus:border-accent focus:ring-2 focus:ring-accent/25"
            rows={2}
            value={notes}
            placeholder={T.optional()}
            onChange={(e) => setNotes(e.target.value)}
            onBlur={() => saveText("notes", notes)}
          />
        </Field>
      </div>
    </Modal>
  );
}
