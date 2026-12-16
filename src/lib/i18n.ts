import type { Lang } from "./prefs";

/**
 * UI language (per-device setting `lang`). Every UI string is written as an inline pair,
 * `L("Indonesian", "English")`, so both languages stay next to each other in the code.
 *
 * The active language is set by DataProvider while it renders (setActiveLang(prefs.lang)), and it
 * remounts the tree when it changes, so plain calls in render are enough. usePrefs() gives the default
 * ("id") during hydration, so the first client render matches the prerendered HTML.
 */
let active: Lang = "id";

export const setActiveLang = (lang: Lang) => {
  active = lang;
};

export const getLang = () => active;

export function L(id: string, en: string): string {
  return active === "en" ? en : id;
}

/** Terms used in several places; keep them identical everywhere. */
export const T = {
  soon: () => L("Hampir deadline", "Due Soon"),
  overdue: () => L("Terlambat", "Overdue"),
  attention: () => L("Perlu perhatian", "Attention"),
  today: () => L("Hari ini", "Today"),
  cancel: () => L("Batal", "Cancel"),
  save: () => L("Simpan", "Save"),
  saving: () => L("Menyimpan…", "Saving…"),
  delete: () => L("Hapus", "Delete"),
  edit: () => L("Edit", "Edit"),
  close: () => L("Tutup", "Close"),
  done: () => L("Selesai", "Done"),
  undo: () => L("Urungkan", "Undo"),
  optional: () => L("Opsional", "Optional"),
  start: () => L("Mulai", "Start"),
  end: () => L("Selesai", "End"),
  notes: () => L("Catatan", "Notes"),
  allUnits: () => L("Semua unit", "All units"),
  escalate: () => L("Perlu eskalasi ke", "Need to escalate to"),
  months: (n: number) => L(`${n} bln`, `${n} mo`),
};
