"use client";

import { useState } from "react";
import { useTracker } from "@/components/tracker-context";
import { Button, Card, Icon, Loading, PageHeader, inputCls } from "@/components/ui";
import { api } from "@/lib/api";
import { blockStyle, isHex, readableText, shade } from "@/lib/color";
import { AGENDA_STATES, DEFAULT_STATUS_STYLES } from "@/lib/status";
import type { AgendaState, StatusStyle } from "@/lib/types";

const RULE: Record<AgendaState, string> = {
  default: "Agenda yang task-nya belum semua selesai dan tidak ada yang pending (termasuk agenda tanpa task).",
  pending: "Agenda yang punya minimal satu task berstatus pending (–).",
  done: "Agenda yang semua task-nya sudah dicentang (✓).",
};

const PRESETS = ["#ffffff", "#e2e8f0", "#fde68a", "#fdba74", "#fca5a5", "#f9a8d4", "#c4b5fd", "#93c5fd", "#67e8f9", "#86efac", "#22c55e", "#f97316"];

/** Team-wide color + label per agenda status (status_styles). */
export default function SettingsPage() {
  const { loaded, statusStyles, statusStylesReady } = useTracker();
  // Lives here so the confirmation survives the editor remount after saving.
  const [saved, setSaved] = useState(false);
  if (!loaded) {
    return (
      <>
        <PageHeader title="Pengaturan" />
        <Loading />
      </>
    );
  }
  // Remount the editor when saved values change so it starts from them.
  return (
    <StatusColorEditor
      key={JSON.stringify(statusStyles)}
      initial={statusStyles}
      ready={statusStylesReady}
      saved={saved}
      setSaved={setSaved}
    />
  );
}

function StatusColorEditor({
  initial,
  ready,
  saved,
  setSaved,
}: {
  initial: Record<AgendaState, StatusStyle>;
  ready: boolean;
  saved: boolean;
  setSaved: (v: boolean) => void;
}) {
  const { run } = useTracker();
  const [form, setForm] = useState(initial);
  const [hexDraft, setHexDraft] = useState<Record<AgendaState, string>>({
    default: initial.default.color,
    pending: initial.pending.color,
    done: initial.done.color,
  });
  const [saving, setSaving] = useState(false);

  const dirty = AGENDA_STATES.some((s) => form[s].label !== initial[s].label || form[s].color !== initial[s].color);
  const invalid = AGENDA_STATES.some((s) => !form[s].label.trim());

  function setColor(s: AgendaState, color: string) {
    setForm((f) => ({ ...f, [s]: { ...f[s], color } }));
    setHexDraft((h) => ({ ...h, [s]: color }));
    setSaved(false);
  }

  async function save() {
    setSaving(true);
    const ok = await run(api.saveStatusStyles(AGENDA_STATES.map((s) => ({ ...form[s], label: form[s].label.trim() }))));
    setSaving(false);
    setSaved(ok);
  }

  return (
    <div className="fade-in flex max-w-4xl flex-col gap-6">
      <PageHeader
        title="Pengaturan"
        subtitle="Warna & label block agenda di Calendar, Roadmap, Dashboard, dan card. Berlaku untuk seluruh tim."
      />

      {!ready && (
        <div className="rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900 dark:border-amber-800 dark:bg-amber-950 dark:text-amber-200">
          Tabel <code>status_styles</code> belum ada, jadi warna bawaan yang dipakai dan perubahan belum bisa disimpan.
          Jalankan <code>supabase/migrations/002_tidy_and_status_colors.sql</code> di SQL Editor Supabase.
        </div>
      )}

      <Card className="divide-y divide-line">
        {AGENDA_STATES.map((s) => (
          <div key={s} className="flex flex-wrap gap-5 p-5">
            <div className="flex min-w-64 flex-1 flex-col gap-3">
              <label className="flex flex-col gap-1.5 text-sm font-medium">
                Label
                <input
                  className={inputCls}
                  value={form[s].label}
                  onChange={(e) => {
                    setForm((f) => ({ ...f, [s]: { ...f[s], label: e.target.value } }));
                    setSaved(false);
                  }}
                />
              </label>
              <p className="text-xs text-muted">{RULE[s]}</p>
              <div className="flex flex-col gap-1.5 text-sm font-medium">
                Warna
                <div className="flex flex-wrap items-center gap-2">
                  {PRESETS.map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => setColor(s, c)}
                      aria-label={`Pilih warna ${c}`}
                      aria-pressed={form[s].color === c}
                      className={`grid h-8 w-8 place-items-center rounded-full border transition ${
                        form[s].color === c ? "ring-2 ring-ink ring-offset-2 ring-offset-surface" : ""
                      }`}
                      style={{ background: c, borderColor: shade(c, 0.2), color: readableText(c) }}
                    >
                      {form[s].color === c && <Icon.Check className="h-3.5 w-3.5" />}
                    </button>
                  ))}
                </div>
                <div className="flex items-center gap-2">
                  <label className="relative h-10 w-12 shrink-0 overflow-hidden rounded-lg border border-line" title="Pilih warna bebas">
                    <span className="sr-only">Pilih warna bebas</span>
                    <input
                      type="color"
                      value={form[s].color}
                      onChange={(e) => setColor(s, e.target.value)}
                      className="absolute -inset-2 h-[calc(100%+1rem)] w-[calc(100%+1rem)] cursor-pointer"
                    />
                  </label>
                  <label className="w-32">
                    <span className="sr-only">Kode warna hex</span>
                    <input
                      className={`${inputCls} font-mono uppercase`}
                      value={hexDraft[s]}
                      maxLength={7}
                      onChange={(e) => {
                        const v = e.target.value.startsWith("#") ? e.target.value : `#${e.target.value}`;
                        setHexDraft((h) => ({ ...h, [s]: v }));
                        if (isHex(v)) setColor(s, v.toLowerCase());
                      }}
                      onBlur={() => setHexDraft((h) => ({ ...h, [s]: form[s].color }))}
                    />
                  </label>
                  <Button
                    variant="ghost"
                    onClick={() => setColor(s, DEFAULT_STATUS_STYLES[s].color)}
                    disabled={form[s].color === DEFAULT_STATUS_STYLES[s].color}
                  >
                    Warna bawaan
                  </Button>
                </div>
              </div>
            </div>

            <div className="flex w-72 flex-col gap-2">
              <span className="text-sm font-medium">Pratinjau</span>
              <div className="flex flex-col gap-2 rounded-xl border border-line bg-bg p-3">
                <div
                  className="flex h-8 items-center gap-1.5 rounded-lg border px-2 text-xs font-semibold"
                  style={blockStyle(form[s].color)}
                >
                  <span className="h-2 w-2 rounded-full bg-indigo-500" />
                  <span className="flex-1 truncate">Data Warehouse · UAT</span>
                  <span className="opacity-80">2/3</span>
                </div>
                <span
                  className="self-start rounded-full border px-2.5 py-1 text-xs font-semibold"
                  style={blockStyle(form[s].color)}
                >
                  {form[s].label || "—"}
                </span>
              </div>
            </div>
          </div>
        ))}
      </Card>

      <div className="flex flex-wrap items-center justify-end gap-3">
        {saved && !dirty && <span className="text-sm text-green-700 dark:text-green-300">Tersimpan untuk seluruh tim.</span>}
        <Button
          onClick={() => {
            setForm(initial);
            setHexDraft({ default: initial.default.color, pending: initial.pending.color, done: initial.done.color });
          }}
          disabled={!dirty || saving}
        >
          Batalkan perubahan
        </Button>
        <Button variant="primary" onClick={save} disabled={!ready || !dirty || invalid || saving}>
          {saving ? "Menyimpan…" : "Simpan"}
        </Button>
      </div>
    </div>
  );
}
