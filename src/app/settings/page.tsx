"use client";

import { useState, type ReactNode } from "react";
import { StatusColorEditor } from "@/components/StatusColorEditor";
import { setTheme, useTheme } from "@/components/ThemeToggle";
import { toast } from "@/components/Toast";
import { useTracker } from "@/components/tracker-context";
import { askConfirm, Button, Card, Icon, PageHeader } from "@/components/ui";
import { isHex, readableText } from "@/lib/color";
import { DEADLINE_CLS } from "@/lib/deadline";
import { DEFAULT_PREFS, resetPrefs, setPrefs, type DashSection, type Prefs } from "@/lib/prefs";
import { L, T } from "@/lib/i18n";

const TABS = () => [
  { id: "look", label: L("Tampilan", "Appearance"), icon: <Icon.Sun /> },
  { id: "status", label: L("Status agenda", "Agenda status"), icon: <Icon.Check /> },
  { id: "deadline", label: "Deadline", icon: <Icon.Clock /> },
  { id: "defaults", label: L("Default", "Defaults"), icon: <Icon.Calendar /> },
  { id: "dashboard", label: "Dashboard", icon: <Icon.Folder /> },
  { id: "sync", label: L("Sinkron & animasi", "Sync & motion"), icon: <Icon.Flag /> },
] as const;
type Tab = ReturnType<typeof TABS>[number]["id"];

const FONT_PRESETS = () => [
  { label: L("Kecil", "Small"), px: 13 },
  { label: "Normal", px: 15 },
  { label: L("Besar", "Large"), px: 17 },
];
const BG_LIGHT = ["#eef1f6", "#f5f5f4", "#eef6f2", "#f3f0fa", "#fbf5ec", "#eaf2fb", "#ffffff"];
const BG_DARK = ["#0a0e18", "#0c0a09", "#08130f", "#110c1b", "#0b1220", "#000000", "#18181b"];
const ACCENTS = ["#2563eb", "#4f46e5", "#7c3aed", "#db2777", "#e11d48", "#ea580c", "#059669", "#0891b2"];

const DASH_LABEL = (): Record<DashSection, string> => ({
  stats: L("Angka ringkasan", "Summary numbers"),
  deadline: L("Tracking deadline", "Deadline tracking"),
  timeline: L("Timeline mini", "Mini timeline"),
  calendar: L("Mini kalender", "Mini calendar"),
  projects: L("Progress project", "Project progress"),
  units: L("Progress per unit bisnis", "Progress per business unit"),
  escalation: L("Perlu eskalasi", "Needs escalation"),
});

/** Save a per-device preference and confirm with a (deduplicated) toast. */
function save(patch: Partial<Prefs>, message = L("Pengaturan disimpan di perangkat ini", "Settings saved on this device")) {
  setPrefs(patch);
  toast({ message, key: "prefs" });
}

export default function SettingsPage() {
  const [tab, setTab] = useState<Tab>("look");

  return (
    <div className="flex flex-col gap-4">
      <PageHeader title={L("Pengaturan", "Settings")} subtitle={L("Tampilan & perilaku aplikasi", "How the app looks and behaves")} />

      <div className="flex flex-col gap-4 lg:flex-row lg:items-start">
        {/* tabs: horizontal pills on mobile, vertical list on desktop */}
        <nav className="-mx-4 flex gap-1 overflow-x-auto px-4 pb-1 lg:sticky lg:top-6 lg:mx-0 lg:w-52 lg:shrink-0 lg:flex-col lg:px-0" aria-label={L("Kategori pengaturan", "Settings categories")}>
          {TABS().map((t) => (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              aria-current={tab === t.id ? "page" : undefined}
              className={`flex h-9 shrink-0 items-center gap-2.5 rounded-lg px-3 text-[0.867rem] font-semibold transition ${
                tab === t.id ? "bg-accent text-on-accent shadow-sm shadow-accent/30" : "text-muted hover:bg-surface hover:text-ink"
              }`}
            >
              {t.icon}
              {t.label}
            </button>
          ))}
        </nav>

        <div key={tab} className="fade-in min-w-0 flex-1">
          {tab === "look" && <LookTab />}
          {tab === "status" && <StatusTab />}
          {tab === "deadline" && <DeadlineTab />}
          {tab === "defaults" && <DefaultsTab />}
          {tab === "dashboard" && <DashboardTab />}
          {tab === "sync" && <SyncTab />}
        </div>
      </div>
    </div>
  );
}

// ---------- building blocks ----------

function Section({ title, desc, children, onReset }: { title: string; desc?: string; children: ReactNode; onReset?: () => void }) {
  return (
    <Card className="divide-y divide-line">
      <div className="flex items-start gap-3 px-4 py-3">
        <div className="min-w-0 flex-1">
          <h2 className="text-[0.933rem] font-extrabold">{title}</h2>
          {desc && <p className="text-[0.733rem] text-muted">{desc}</p>}
        </div>
        {onReset && (
          <Button variant="ghost" className="h-8 text-[0.733rem]" onClick={onReset}>
            {L("Reset", "Reset")}
          </Button>
        )}
      </div>
      {children}
    </Card>
  );
}

function Row({ label, hint, children }: { label: string; hint?: ReactNode; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-2 px-4 py-3 sm:flex-row sm:items-center sm:gap-6">
      <div className="min-w-0 sm:w-48 sm:shrink-0">
        <div className="text-[0.867rem] font-semibold">{label}</div>
        {hint && <div className="text-[0.733rem] text-muted">{hint}</div>}
      </div>
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  );
}

function Seg<T extends string | number>({ options, value, onChange }: { options: { value: T; label: string }[]; value: T; onChange: (v: T) => void }) {
  return (
    <div className="inline-flex max-w-full flex-wrap gap-0.5 rounded-xl border border-line bg-surface-2 p-0.5" role="radiogroup">
      {options.map((o) => (
        <button
          key={String(o.value)}
          role="radio"
          aria-checked={value === o.value}
          onClick={() => onChange(o.value)}
          className={`h-8 rounded-lg px-3 text-[0.8rem] font-bold transition ${value === o.value ? "bg-surface text-accent-ink shadow-sm ring-1 ring-line" : "text-muted hover:text-ink"}`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

function Switch({ on, onChange, label }: { on: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <button
      role="switch"
      aria-checked={on}
      aria-label={label}
      onClick={() => onChange(!on)}
      className={`relative h-6 w-11 shrink-0 rounded-full transition-colors ${on ? "bg-accent" : "bg-faint/50"}`}
    >
      <span className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all ${on ? "left-[1.375rem]" : "left-0.5"}`} />
    </button>
  );
}

/** Preset swatches + free color picker + "default" swatch. `value` null = theme default. */
function ColorChoice({ value, presets, onChange, defaultLabel = L("Bawaan", "Default") }: { value: string | null; presets: string[]; onChange: (c: string | null) => void; defaultLabel?: string }) {
  const [hex, setHex] = useState(value ?? "");
  const pick = (c: string | null) => {
    setHex(c ?? "");
    onChange(c);
  };
  return (
    <div className="flex flex-wrap items-center gap-2">
      <button
        onClick={() => pick(null)}
        aria-pressed={value === null}
        className={`h-8 rounded-full border border-dashed border-faint px-3 text-[0.733rem] font-bold transition ${value === null ? "ring-2 ring-accent ring-offset-2 ring-offset-surface" : "text-muted hover:text-ink"}`}
      >
        {defaultLabel}
      </button>
      {presets.map((c) => (
        <button
          key={c}
          onClick={() => pick(c)}
          aria-label={L(`Warna ${c}`, `Color ${c}`)}
          aria-pressed={value === c}
          className={`grid h-8 w-8 place-items-center rounded-full border border-black/10 transition hover:scale-110 ${value === c ? "scale-110 ring-2 ring-accent ring-offset-2 ring-offset-surface" : ""}`}
          style={{ background: c, color: readableText(c) }}
        >
          {value === c && <Icon.Check className="h-3.5 w-3.5" />}
        </button>
      ))}
      <span className="flex items-center gap-1.5">
        <label className="relative h-8 w-8 overflow-hidden rounded-full border border-line" title={L("Warna bebas", "Any color")} style={{ background: "conic-gradient(red, yellow, lime, cyan, blue, magenta, red)" }}>
          <span className="sr-only">{L("Pilih warna bebas", "Pick any color")}</span>
          <input type="color" value={value ?? "#2563eb"} onChange={(e) => pick(e.target.value)} className="absolute inset-0 h-full w-full cursor-pointer opacity-0" />
        </label>
        <input
          aria-label={L("Kode warna hex", "Hex color code")}
          value={hex}
          placeholder="#rrggbb"
          maxLength={7}
          onChange={(e) => {
            const v = e.target.value.startsWith("#") || !e.target.value ? e.target.value : `#${e.target.value}`;
            setHex(v);
            if (isHex(v)) onChange(v.toLowerCase());
          }}
          className="h-8 w-24 rounded-lg border border-line bg-surface-2 px-2 font-mono text-[0.733rem] uppercase outline-none focus:border-accent"
        />
      </span>
    </div>
  );
}

// ---------- tabs ----------

function LookTab() {
  const { prefs } = useTracker();
  const theme = useTheme();
  return (
    <div className="stagger flex flex-col gap-4">
      <Section title={L("Bahasa", "Language")} desc={L("Semua menu, judul, tombol dan notifikasi. Tersimpan di perangkat ini.", "All menus, titles, buttons and notifications. Saved on this device.")}>
        <Row label={L("Bahasa tampilan", "Display language")}>
          <Seg
            options={[
              { value: "id" as const, label: "Bahasa Indonesia" },
              { value: "en" as const, label: "English" },
            ]}
            value={prefs.lang}
            onChange={(v) => save({ lang: v }, v === "en" ? "Language set to English" : "Bahasa diganti ke Indonesia")}
          />
        </Row>
      </Section>

      <Section title={L("Tema", "Theme")} desc={L("Tersimpan di perangkat ini.", "Saved on this device.")}>
        <div className="grid grid-cols-2 gap-3 p-4 sm:max-w-md">
          {(["light", "dark"] as const).map((t) => (
            <button
              key={t}
              onClick={() => {
                setTheme(t);
                toast({ message: t === "dark" ? L("Mode gelap aktif", "Dark mode on") : L("Mode terang aktif", "Light mode on"), key: "prefs" });
              }}
              aria-pressed={theme === t}
              className={`lift rounded-xl border-2 p-2 text-left transition ${theme === t ? "border-accent" : "border-line"}`}
            >
              <div className={`flex h-16 gap-1.5 rounded-lg p-1.5 ${t === "dark" ? "bg-[#0a0e18]" : "bg-[#eef1f6]"}`}>
                <div className={`w-1/3 rounded-md ${t === "dark" ? "bg-[#111827]" : "bg-white"}`} />
                <div className="flex flex-1 flex-col gap-1">
                  <div className={`h-2 rounded ${t === "dark" ? "bg-[#222c42]" : "bg-[#d5dbe5]"}`} />
                  <div className="h-2 w-2/3 rounded bg-accent" />
                  <div className={`flex-1 rounded ${t === "dark" ? "bg-[#111827]" : "bg-white"}`} />
                </div>
              </div>
              <div className="mt-2 flex items-center gap-1.5 text-[0.8rem] font-bold">
                {t === "dark" ? <Icon.Moon /> : <Icon.Sun />} {t === "dark" ? L("Gelap", "Dark") : L("Terang", "Light")}
              </div>
            </button>
          ))}
        </div>
      </Section>

      <Section
        title={L("Ukuran teks", "Text size")}
        desc={L("Semua teks dan jarak ikut menyesuaikan.", "All text and spacing scale with it.")}
        onReset={() => save({ fontSize: DEFAULT_PREFS.fontSize }, L("Ukuran teks direset", "Text size reset"))}
      >
        <Row label="Preset">
          <Seg options={FONT_PRESETS().map((f) => ({ value: f.px, label: f.label }))} value={prefs.fontSize} onChange={(px) => save({ fontSize: px }, L("Ukuran teks diperbarui", "Text size updated"))} />
        </Row>
        <Row label={L("Atur bebas", "Custom")} hint={`${prefs.fontSize}px`}>
          <input
            type="range"
            min={12}
            max={20}
            step={0.5}
            value={prefs.fontSize}
            onChange={(e) => save({ fontSize: Number(e.target.value) }, L("Ukuran teks diperbarui", "Text size updated"))}
            className="w-full max-w-sm accent-[var(--accent)]"
            aria-label={L("Ukuran teks", "Text size")}
          />
        </Row>
        <div className="px-4 py-3">
          <div className="rounded-xl border border-line bg-bg p-3">
            <div className="text-[0.867rem] font-bold">Data Warehouse · UAT</div>
            <div className="text-[0.733rem] text-muted">{L("Contoh teks dengan ukuran saat ini · 2/3 task selesai", "Sample text at the current size · 2/3 tasks done")}</div>
          </div>
        </div>
      </Section>

      <Section
        title={L("Warna", "Colors")}
        desc={L("Background halaman dan warna aksen (tombol, menu aktif, sorotan).", "Page background and accent color (buttons, active menu, highlights).")}
        onReset={() => {
          resetPrefs(["bgLight", "bgDark", "accent"]);
          toast({ message: L("Warna kembali ke bawaan", "Colors reset to default"), key: "prefs" });
        }}
      >
        <Row label={L("Aksen", "Accent")}>
          <ColorChoice key={prefs.accent ?? "-"} value={prefs.accent} presets={ACCENTS} onChange={(c) => save({ accent: c }, L("Warna aksen diperbarui", "Accent color updated"))} />
        </Row>
        <Row label={L("Background terang", "Light background")} hint={L("Dipakai di mode terang", "Used in light mode")}>
          <ColorChoice key={prefs.bgLight ?? "-"} value={prefs.bgLight} presets={BG_LIGHT} onChange={(c) => save({ bgLight: c }, L("Background diperbarui", "Background updated"))} />
        </Row>
        <Row label={L("Background gelap", "Dark background")} hint={L("Dipakai di mode gelap", "Used in dark mode")}>
          <ColorChoice key={prefs.bgDark ?? "-"} value={prefs.bgDark} presets={BG_DARK} onChange={(c) => save({ bgDark: c }, L("Background diperbarui", "Background updated"))} />
        </Row>
      </Section>
    </div>
  );
}

function StatusTab() {
  const { loaded, statusStyles, statusStylesReady } = useTracker();
  if (!loaded) return <div className="skeleton h-80 rounded-2xl" />;
  return (
    <div className="flex flex-col gap-3">
      <p className="text-[0.733rem] text-muted">
        {L(
          "Warna & label block agenda di Kalender, Roadmap, Dashboard dan card. Berlaku untuk seluruh tim.",
          "Colors & labels of agenda blocks in Calendar, Roadmap, Dashboard and cards. Applies to the whole team.",
        )}
      </p>
      {/* Remount when saved values change so the editor starts from them. */}
      <StatusColorEditor key={JSON.stringify(statusStyles)} initial={statusStyles} ready={statusStylesReady} setSaved={() => {}} />
    </div>
  );
}

function DeadlineTab() {
  const { prefs } = useTracker();
  const n = prefs.soonDays;
  return (
    <Section
      title={L("Peringatan deadline", "Deadline warnings")}
      desc={L("Hanya untuk agenda yang belum selesai semua task-nya.", "Only for agendas whose tasks aren't all done.")}
      onReset={() => save({ soonDays: DEFAULT_PREFS.soonDays }, L("Aturan deadline direset", "Deadline rule reset"))}
    >
      <Row label={T.soon()} hint={L(`${n} hari sebelum tanggal selesai`, `${n} day${n === 1 ? "" : "s"} before the end date`)}>
        <div className="flex items-center gap-3">
          <input
            type="range"
            min={1}
            max={14}
            value={n}
            onChange={(e) => save({ soonDays: Number(e.target.value) }, L("Aturan deadline diperbarui", "Deadline rule updated"))}
            className="w-full max-w-sm accent-[var(--accent)]"
            aria-label={L("Hari sebelum deadline", "Days before deadline")}
          />
          <span className="w-14 shrink-0 text-right text-[0.867rem] font-extrabold">{L(`${n} hari`, `${n} day${n === 1 ? "" : "s"}`)}</span>
        </div>
      </Row>
      <div className="px-4 py-3">
        <div className="mb-2 text-[0.733rem] font-bold uppercase tracking-wider text-faint">{L("Contoh", "Example")}</div>
        <div className="flex flex-wrap gap-2 text-[0.733rem]">
          <span className={`rounded-full px-2 py-0.5 font-bold ${DEADLINE_CLS.overdue}`}>{L("Telat 2 hari", "2d overdue")}</span>
          <span className={`rounded-full px-2 py-0.5 font-bold ${DEADLINE_CLS.soon}`}>{L("Deadline hari ini", "Due today")}</span>
          <span className={`rounded-full px-2 py-0.5 font-bold ${DEADLINE_CLS.soon}`}>{L(`H-${n}`, `${n}d left`)}</span>
          <span className="rounded-full border border-line px-2 py-0.5 text-muted">{L(`H-${n + 1}: belum ditandai`, `${n + 1}d left: not flagged`)}</span>
        </div>
      </div>
    </Section>
  );
}

function DefaultsTab() {
  const { prefs } = useTracker();
  return (
    <Section
      title={L("Tampilan default", "Default views")}
      desc={L("Dipakai saat halaman dibuka.", "Used when a page opens.")}
      onReset={() => {
        resetPrefs(["startPage", "roadmapMonths", "weekStartsOn", "dashDays"]);
        toast({ message: L("Default direset", "Defaults reset"), key: "prefs" });
      }}
    >
      <Row label={L("Halaman pembuka", "Start page")} hint={L("Saat aplikasi dibuka", "When the app opens")}>
        <Seg
          options={[
            { value: "/", label: "Dashboard" },
            { value: "/calendar", label: L("Kalender", "Calendar") },
            { value: "/roadmap", label: "Roadmap" },
            { value: "/projects", label: L("Project", "Projects") },
          ]}
          value={prefs.startPage}
          onChange={(v) => save({ startPage: v })}
        />
      </Row>
      <Row label={L("Rentang roadmap", "Roadmap range")}>
        <Seg options={[1, 3, 6, 12].map((m) => ({ value: m, label: L(`${m} bulan`, `${m} month${m === 1 ? "" : "s"}`) }))} value={prefs.roadmapMonths} onChange={(v) => save({ roadmapMonths: v })} />
      </Row>
      <Row label={L("Timeline dashboard", "Dashboard timeline")}>
        <Seg options={[14, 21, 28].map((d) => ({ value: d, label: L(`${d / 7} minggu`, `${d / 7} weeks`) }))} value={prefs.dashDays} onChange={(v) => save({ dashDays: v })} />
      </Row>
      <Row label={L("Awal minggu", "Week starts on")} hint={L("Dashboard & mini kalender", "Dashboard & mini calendar")}>
        <Seg
          options={[
            { value: 1, label: L("Senin", "Monday") },
            { value: 0, label: L("Minggu", "Sunday") },
          ]}
          value={prefs.weekStartsOn}
          onChange={(v) => save({ weekStartsOn: v as 0 | 1 })}
        />
      </Row>
    </Section>
  );
}

function DashboardTab() {
  const { prefs } = useTracker();
  const labels = DASH_LABEL();
  return (
    <Section
      title={L("Bagian dashboard", "Dashboard sections")}
      desc={L("Pilih bagian yang ditampilkan.", "Choose which sections are shown.")}
      onReset={() => save({ dash: DEFAULT_PREFS.dash }, L("Bagian dashboard direset", "Dashboard sections reset"))}
    >
      {(Object.keys(labels) as DashSection[]).map((k) => (
        <label key={k} className="flex cursor-pointer items-center gap-3 px-4 py-3 transition-colors hover:bg-surface-2">
          <span className="flex-1 text-[0.867rem] font-semibold">{labels[k]}</span>
          <Switch
            on={prefs.dash[k]}
            label={labels[k]}
            onChange={(v) => save({ dash: { ...prefs.dash, [k]: v } }, v ? L(`${labels[k]} ditampilkan`, `${labels[k]} shown`) : L(`${labels[k]} disembunyikan`, `${labels[k]} hidden`))}
          />
        </label>
      ))}
    </Section>
  );
}

function SyncTab() {
  const { prefs, reload } = useTracker();
  return (
    <div className="stagger flex flex-col gap-4">
      <Section
        title={L("Sinkron otomatis", "Auto sync")}
        desc={L("Mengambil perubahan dari anggota tim lain.", "Fetches changes made by other team members.")}
        onReset={() => save({ syncSeconds: DEFAULT_PREFS.syncSeconds }, L("Sinkron direset", "Sync reset"))}
      >
        <Row label="Interval" hint={L("Tetap sinkron saat tab dibuka kembali", "Also syncs when you return to the tab")}>
          <Seg
            options={[
              { value: 0, label: L("Mati", "Off") },
              { value: 15, label: L("15 dtk", "15s") },
              { value: 30, label: L("30 dtk", "30s") },
              { value: 60, label: L("1 mnt", "1 min") },
              { value: 300, label: L("5 mnt", "5 min") },
            ]}
            value={prefs.syncSeconds}
            onChange={(v) => save({ syncSeconds: v }, v ? L("Interval sinkron diperbarui", "Sync interval updated") : L("Sinkron otomatis dimatikan", "Auto sync turned off"))}
          />
        </Row>
        <Row label={L("Sinkron sekarang", "Sync now")}>
          <Button
            onClick={() => {
              reload();
              toast({ message: L("Data diperbarui", "Data refreshed"), tone: "info", key: "sync" });
            }}
          >
            {L("Ambil data terbaru", "Fetch latest data")}
          </Button>
        </Row>
      </Section>

      <Section
        title={L("Animasi", "Motion")}
        desc={L("Sistem 'kurangi gerakan' di perangkat selalu diikuti.", "The device's 'reduce motion' setting is always respected.")}
        onReset={() => save({ motion: "full" }, L("Animasi direset", "Motion reset"))}
      >
        <Row label={L("Tingkat animasi", "Motion level")}>
          <Seg
            options={[
              { value: "full", label: L("Penuh", "Full") },
              { value: "reduced", label: L("Dikurangi", "Reduced") },
              { value: "off", label: L("Mati", "Off") },
            ]}
            value={prefs.motion}
            onChange={(v) => save({ motion: v }, L("Pengaturan animasi diperbarui", "Motion setting updated"))}
          />
        </Row>
      </Section>

      <Card className="flex flex-wrap items-center gap-3 border-red-500/30 p-4">
        <div className="min-w-0 flex-1">
          <div className="text-[0.867rem] font-bold">{L("Reset semua pengaturan perangkat", "Reset all device settings")}</div>
          <div className="text-[0.733rem] text-muted">
            {L(
              "Bahasa, tampilan, deadline, default, dashboard, sinkron & animasi. Warna status tim tidak berubah.",
              "Language, appearance, deadline, defaults, dashboard, sync & motion. Team status colors stay the same.",
            )}
          </div>
        </div>
        <Button
          variant="danger"
          onClick={async () => {
            if (!(await askConfirm({
                title: L("Reset semua pengaturan?", "Reset all settings?"),
                message: L("Semua pengaturan di perangkat ini kembali ke bawaan.", "All settings on this device go back to default."),
                confirmLabel: L("Reset", "Reset"),
              }))) return;
            resetPrefs();
            toast({ message: DEFAULT_PREFS.lang === "en" ? "All settings reset" : "Semua pengaturan direset", key: "prefs" });
          }}
        >
          {L("Reset semua", "Reset all")}
        </Button>
      </Card>
    </div>
  );
}
