"use client";

// Status color editor (team-wide, stored in status_styles). Rendered by the "Status agenda" tab.

import { useState } from "react";
import { useTracker } from "@/components/tracker-context";
import { Button, Card, Icon, inputCls } from "@/components/ui";
import { api } from "@/lib/api";
import { blockStyle, isHex, readableText, shade } from "@/lib/color";
import { AGENDA_STATES, DEFAULT_STATUS_STYLES } from "@/lib/status";
import type { AgendaState, StatusStyle } from "@/lib/types";
import { L, T } from "@/lib/i18n";

const RULE = (): Record<AgendaState, string> => ({
  default: L("Agenda yang task-nya belum semua selesai dan tidak ada yang pending (termasuk agenda tanpa task).", "Agendas whose tasks are not all done and none pending (including agendas without tasks)."),
  pending: L("Agenda yang punya minimal satu task berstatus pending (–).", "Agendas with at least one pending task (–)."),
  done: L("Agenda yang semua task-nya sudah dicentang (✓).", "Agendas whose tasks are all checked (✓)."),
});

const PRESETS = ["#ffffff", "#e2e8f0", "#fde68a", "#fdba74", "#fca5a5", "#f9a8d4", "#c4b5fd", "#93c5fd", "#67e8f9", "#86efac", "#22c55e", "#f97316"];

export function StatusColorEditor({
  initial,
  ready,
  setSaved,
}: {
  initial: Record<AgendaState, StatusStyle>;
  ready: boolean;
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
    const ok = await run(api.saveStatusStyles(AGENDA_STATES.map((s) => ({ ...form[s], label: form[s].label.trim() }))), L("Warna status disimpan untuk seluruh tim", "Status colors saved for the whole team"));
    setSaving(false);
    setSaved(ok);
  }

  return (
    <div className="flex flex-col gap-4">

      {!ready && (
        <div className="rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-[0.8rem] text-amber-900 dark:border-amber-800 dark:bg-amber-950 dark:text-amber-200">
          {L("Tabel ", "Table ")}<code>status_styles</code>{" "}
          {L("belum ada, jadi warna bawaan yang dipakai dan perubahan belum bisa disimpan. Jalankan", "is missing, so default colors are used and changes can't be saved yet. Run")}{" "}
          <code>supabase/migrations/002_tidy_and_status_colors.sql</code> {L("di SQL Editor Supabase.", "in the Supabase SQL Editor.")}
        </div>
      )}

      <Card className="divide-y divide-line">
        {AGENDA_STATES.map((s) => (
          <div key={s} className="flex flex-wrap gap-5 p-4">
            <div className="flex min-w-0 flex-[1_1_260px] flex-col gap-3">
              <label className="flex flex-col gap-1.5 text-[0.733rem] font-bold uppercase tracking-wider text-faint">
                Label
                <input
                  className={`${inputCls} normal-case tracking-normal`}
                  value={form[s].label}
                  onChange={(e) => {
                    setForm((f) => ({ ...f, [s]: { ...f[s], label: e.target.value } }));
                    setSaved(false);
                  }}
                />
              </label>
              <p className="text-[0.733rem] text-muted">{RULE()[s]}</p>
              <div className="flex flex-col gap-1.5 text-[0.733rem] font-bold uppercase tracking-wider text-faint">
                {L("Warna", "Color")}
                <div className="flex flex-wrap items-center gap-2">
                  {PRESETS.map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => setColor(s, c)}
                      aria-label={L(`Pilih warna ${c}`, `Pick color ${c}`)}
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
                  <label className="relative h-9 w-11 shrink-0 overflow-hidden rounded-lg border border-line" title={L("Pilih warna bebas", "Pick any color")}>
                    <span className="sr-only">{L("Pilih warna bebas", "Pick any color")}</span>
                    <input
                      type="color"
                      value={form[s].color}
                      onChange={(e) => setColor(s, e.target.value)}
                      className="absolute -inset-2 h-[calc(100%+1rem)] w-[calc(100%+1rem)] cursor-pointer"
                    />
                  </label>
                  <label className="w-32">
                    <span className="sr-only">{L("Kode warna hex", "Hex color code")}</span>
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
                    {L("Warna bawaan", "Default color")}
                  </Button>
                </div>
              </div>
            </div>

            <div className="flex min-w-0 flex-[1_1_220px] flex-col gap-2">
              <span className="text-[0.733rem] font-bold uppercase tracking-wider text-faint">{L("Pratinjau", "Preview")}</span>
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
                <Button
          onClick={() => {
            setForm(initial);
            setHexDraft({ default: initial.default.color, pending: initial.pending.color, done: initial.done.color });
          }}
          disabled={!dirty || saving}
        >
          {L("Batalkan perubahan", "Discard changes")}
        </Button>
        <Button variant="primary" onClick={save} disabled={!ready || !dirty || invalid || saving}>
          {saving ? T.saving() : T.save()}
        </Button>
      </div>
    </div>
  );
}
