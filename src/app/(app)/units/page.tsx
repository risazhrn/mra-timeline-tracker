"use client";

import { useState } from "react";
import { useTracker } from "@/components/tracker-context";
import { askConfirm, Button, Card, Empty, Icon, IconButton, PageHeader, inputCls } from "@/components/ui";
import { api } from "@/lib/api";
import type { BusinessUnit } from "@/lib/types";
import { L, T } from "@/lib/i18n";

/** Master data: business units (tambah, rename, hapus). */
export default function UnitsPage() {
  const { loaded, units, projects, run, removeLater } = useTracker();
  const [name, setName] = useState("");
  const [editId, setEditId] = useState<string | null>(null);
  const [editName, setEditName] = useState("");

  const usedBy = (u: BusinessUnit) => projects.filter((p) => p.business_units.some((x) => x.id === u.id));

  async function add(e: React.FormEvent) {
    e.preventDefault();
    const n = name.trim();
    if (!n) return;
    if (await run(api.createUnit(n), L(`Unit "${n}" ditambahkan`, `Unit "${n}" added`))) setName("");
  }

  async function rename(e: React.FormEvent, u: BusinessUnit) {
    e.preventDefault();
    const n = editName.trim();
    if (!n || n === u.name) return setEditId(null);
    if (await run(api.renameUnit(u.id, n), L(`Unit diganti nama menjadi "${n}"`, `Unit renamed to "${n}"`))) setEditId(null);
  }

  async function remove(u: BusinessUnit) {
    const ps = usedBy(u);
    const ok = await askConfirm({
      title: L(`Hapus unit "${u.name}"?`, `Delete unit "${u.name}"?`),
      message: ps.length
        ? L(
            `Masih dipakai di ${ps.length} project (${ps.map((p) => p.name).join(", ")}). Unit akan dilepas dari project tersebut.`,
            `Still used by ${ps.length} project(s) (${ps.map((p) => p.name).join(", ")}). The unit will be removed from them.`,
          )
        : L("Unit ini belum dipakai project mana pun.", "This unit isn't used by any project."),
    });
    if (!ok) return;
    removeLater({ ids: [u.id], message: L(`Unit "${u.name}" dihapus`, `Unit "${u.name}" deleted`), commit: () => api.deleteUnit(u.id) });
  }

  return (
    <div className="flex max-w-3xl flex-col gap-4">
      <PageHeader title={L("Unit Bisnis", "Business units")} subtitle={L(`${units.length} unit · dibantu oleh project tim`, `${units.length} unit${units.length === 1 ? "" : "s"} · supported by the team's projects`)} />

      <Card className="fade-in overflow-hidden">
        <form onSubmit={add} className="flex items-center gap-2 border-b border-line p-3">
          <label className="min-w-0 flex-1">
            <span className="sr-only">{L("Nama unit bisnis baru", "New business unit name")}</span>
            <input className={inputCls} placeholder={L("Nama unit baru, mis. F&B", "New unit name, e.g. F&B")} value={name} onChange={(e) => setName(e.target.value)} />
          </label>
          <Button type="submit" variant="primary" disabled={!name.trim()}>
            <Icon.Plus /> <span className="hidden sm:inline">{L("Tambah", "Add")}</span>
          </Button>
        </form>

        {!loaded ? (
          <div className="p-3">
            <div className="skeleton h-24 rounded-xl" />
          </div>
        ) : units.length === 0 ? (
          <div className="p-4">
            <Empty>{L("Belum ada unit bisnis.", "No business units yet.")}</Empty>
          </div>
        ) : (
          <ul className="stagger divide-y divide-line">
            {units.map((u, i) => {
              const ps = usedBy(u);
              return (
                <li key={u.id} style={{ ["--i" as string]: i }} className="group flex items-center gap-3 px-4 py-2.5 transition-colors hover:bg-surface-2">
                  {editId === u.id ? (
                    <form onSubmit={(e) => rename(e, u)} className="flex flex-1 items-center gap-2">
                      <label className="min-w-0 flex-1">
                        <span className="sr-only">{L("Nama unit", "Unit name")}</span>
                        <input
                          className={inputCls}
                          value={editName}
                          onChange={(e) => setEditName(e.target.value)}
                          onKeyDown={(e) => e.key === "Escape" && setEditId(null)}
                          autoFocus
                        />
                      </label>
                      <Button type="submit" variant="primary">
                        {T.save()}
                      </Button>
                      <Button variant="ghost" onClick={() => setEditId(null)}>
                        {T.cancel()}
                      </Button>
                    </form>
                  ) : (
                    <>
                      <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-accent-soft text-[0.8rem] font-extrabold text-accent-ink">
                        {u.name.charAt(0).toUpperCase()}
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="text-[0.867rem] font-bold">{u.name}</div>
                        <div className="truncate text-[0.733rem] text-muted">
                          {ps.length ? `${ps.length} project: ${ps.map((p) => p.name).join(", ")}` : L("Belum ada project", "No projects yet")}
                        </div>
                      </div>
                      <div className="flex shrink-0 transition sm:opacity-0 sm:group-hover:opacity-100 sm:focus-within:opacity-100">
                        <IconButton
                          label={L(`Ganti nama ${u.name}`, `Rename ${u.name}`)}
                          className="h-8 w-8"
                          onClick={() => {
                            setEditId(u.id);
                            setEditName(u.name);
                          }}
                        >
                          <Icon.Pencil />
                        </IconButton>
                        <IconButton label={L(`Hapus ${u.name}`, `Delete ${u.name}`)} onClick={() => remove(u)} className="h-8 w-8 hover:text-red-600">
                          <Icon.Trash />
                        </IconButton>
                      </div>
                    </>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </Card>
    </div>
  );
}
