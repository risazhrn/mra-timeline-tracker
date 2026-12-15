"use client";

import { useState } from "react";
import { useTracker } from "@/components/tracker-context";
import { askConfirm, Button, Card, Empty, Icon, IconButton, Loading, PageHeader, inputCls } from "@/components/ui";
import { api } from "@/lib/api";
import type { BusinessUnit } from "@/lib/types";

/** Master data: business units (tambah, rename, hapus). */
export default function UnitsPage() {
  const { loaded, units, projects, run } = useTracker();
  const [name, setName] = useState("");
  const [editId, setEditId] = useState<string | null>(null);
  const [editName, setEditName] = useState("");

  const usedBy = (u: BusinessUnit) => projects.filter((p) => p.business_units.some((x) => x.id === u.id));

  async function add(e: React.FormEvent) {
    e.preventDefault();
    const n = name.trim();
    if (!n) return;
    if (await run(api.createUnit(n))) setName("");
  }

  async function rename(e: React.FormEvent, u: BusinessUnit) {
    e.preventDefault();
    const n = editName.trim();
    if (!n || n === u.name) return setEditId(null);
    if (await run(api.renameUnit(u.id, n))) setEditId(null);
  }

  async function remove(u: BusinessUnit) {
    const ps = usedBy(u);
    const ok = await askConfirm({
      title: `Hapus unit "${u.name}"?`,
      message: ps.length
        ? `Masih dipakai di ${ps.length} project (${ps.map((p) => p.name).join(", ")}). Unit akan dilepas dari project tersebut.`
        : "Unit ini belum dipakai project mana pun.",
    });
    if (!ok) return;
    await run(api.deleteUnit(u.id));
  }

  return (
    <div className="fade-in flex max-w-3xl flex-col gap-6">
      <PageHeader title="Unit Bisnis" subtitle="Unit bisnis MRA Group yang dibantu oleh project tim" />

      <Card className="p-5">
        <form onSubmit={add} className="flex flex-wrap gap-2">
          <label className="min-w-60 flex-1">
            <span className="sr-only">Nama unit bisnis baru</span>
            <input className={inputCls} placeholder="Nama unit bisnis baru, mis. F&B" value={name} onChange={(e) => setName(e.target.value)} />
          </label>
          <Button type="submit" variant="primary" disabled={!name.trim()}>
            <Icon.Plus /> Tambah unit
          </Button>
        </form>
      </Card>

      {!loaded ? (
        <Loading />
      ) : units.length === 0 ? (
        <Empty>Belum ada unit bisnis.</Empty>
      ) : (
        <Card className="overflow-hidden">
          <ul className="divide-y divide-line">
            {units.map((u) => {
              const ps = usedBy(u);
              return (
                <li key={u.id} className="flex flex-wrap items-center gap-3 px-5 py-3">
                  {editId === u.id ? (
                    <form onSubmit={(e) => rename(e, u)} className="flex flex-1 flex-wrap gap-2">
                      <label className="min-w-48 flex-1">
                        <span className="sr-only">Nama unit</span>
                        <input
                          className={inputCls}
                          value={editName}
                          onChange={(e) => setEditName(e.target.value)}
                          onKeyDown={(e) => e.key === "Escape" && setEditId(null)}
                          autoFocus
                        />
                      </label>
                      <Button type="submit" variant="primary">
                        Simpan
                      </Button>
                      <Button onClick={() => setEditId(null)}>Batal</Button>
                    </form>
                  ) : (
                    <>
                      <div className="min-w-0 flex-1">
                        <div className="font-semibold">{u.name}</div>
                        <div className="truncate text-xs text-muted">
                          {ps.length ? `Dibantu oleh ${ps.length} project: ${ps.map((p) => p.name).join(", ")}` : "Belum ada project"}
                        </div>
                      </div>
                      <IconButton
                        label={`Rename ${u.name}`}
                        onClick={() => {
                          setEditId(u.id);
                          setEditName(u.name);
                        }}
                      >
                        <Icon.Pencil />
                      </IconButton>
                      <IconButton label={`Hapus ${u.name}`} onClick={() => remove(u)} className="hover:text-red-600">
                        <Icon.Trash />
                      </IconButton>
                    </>
                  )}
                </li>
              );
            })}
          </ul>
        </Card>
      )}
    </div>
  );
}
