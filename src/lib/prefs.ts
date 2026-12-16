import { useSyncExternalStore } from "react";
import { readableText } from "./color";

/**
 * Per-device preferences (localStorage "prefs"). Appearance is applied to <html> by applyPrefs()
 * and, before first paint, by prefsInitScript. Everything else is read with usePrefs()/getPrefs().
 */
export type DashSection = "stats" | "deadline" | "timeline" | "calendar" | "projects" | "units" | "escalation";
export type Motion = "full" | "reduced" | "off";
export type Lang = "id" | "en";

export interface Prefs {
  /** UI language */
  lang: Lang;
  /** root font size in px; every rem-based size scales with it */
  fontSize: number;
  /** custom page background per theme (null = theme default) */
  bgLight: string | null;
  bgDark: string | null;
  /** custom accent color (null = theme default) */
  accent: string | null;
  /** unfinished agendas ending within this many days count as "near deadline" */
  soonDays: number;
  roadmapMonths: number;
  /** page opened when the app is started on "/" */
  startPage: string;
  /** length of the dashboard mini timeline in days */
  dashDays: number;
  /** 1 = Monday, 0 = Sunday */
  weekStartsOn: 0 | 1;
  dash: Record<DashSection, boolean>;
  /** auto refresh interval; 0 = off (still refreshes when the tab regains focus) */
  syncSeconds: number;
  motion: Motion;
}

export const DEFAULT_PREFS: Prefs = {
  lang: "id",
  fontSize: 15,
  bgLight: null,
  bgDark: null,
  accent: null,
  soonDays: 3,
  roadmapMonths: 3,
  startPage: "/",
  dashDays: 21,
  weekStartsOn: 1,
  dash: { stats: true, deadline: true, timeline: true, calendar: true, projects: true, units: true, escalation: true },
  syncSeconds: 30,
  motion: "full",
};

/** Roadmap range limits (months). The UI offers MONTH_PRESETS; the detail page may pick up to MONTHS_MAX. */
export const MONTH_PRESETS = [1, 3, 6, 12];
export const MONTHS_MIN = 1;
export const MONTHS_MAX = 24;
export const clampMonths = (n: number) => Math.max(MONTHS_MIN, Math.min(MONTHS_MAX, Math.round(n) || MONTHS_MIN));

/** Pages that can be the start page; older values (/calendar, /projects) fall back to the default. */
export const START_PAGES = ["/", "/roadmap", "/units", "/settings"];

export const PREFS_KEY = "prefs";
const KEY = PREFS_KEY;
const EVENT = "prefschange";
let cache: Prefs | null = null;

function load(): Prefs {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? "{}") as Partial<Prefs>;
    const p = { ...DEFAULT_PREFS, ...raw, dash: { ...DEFAULT_PREFS.dash, ...raw.dash } };
    if (!START_PAGES.includes(p.startPage)) p.startPage = DEFAULT_PREFS.startPage;
    if (!MONTH_PRESETS.includes(p.roadmapMonths)) p.roadmapMonths = DEFAULT_PREFS.roadmapMonths;
    return p;
  } catch {
    return DEFAULT_PREFS;
  }
}

/** Current preferences (defaults on the server). */
export function getPrefs(): Prefs {
  if (typeof window === "undefined") return DEFAULT_PREFS;
  return (cache ??= load());
}

export function setPrefs(patch: Partial<Prefs>) {
  const next = { ...getPrefs(), ...patch };
  cache = next;
  localStorage.setItem(KEY, JSON.stringify(next));
  applyPrefs(next);
  window.dispatchEvent(new Event(EVENT));
}

export function resetPrefs(keys?: (keyof Prefs)[]) {
  if (!keys) return setPrefs(DEFAULT_PREFS);
  setPrefs(Object.fromEntries(keys.map((k) => [k, DEFAULT_PREFS[k]])) as Partial<Prefs>);
}

const subscribe = (cb: () => void) => {
  window.addEventListener(EVENT, cb);
  return () => window.removeEventListener(EVENT, cb);
};

export function usePrefs(): Prefs {
  return useSyncExternalStore(subscribe, getPrefs, () => DEFAULT_PREFS);
}

/** Writes appearance preferences onto <html> (CSS in globals.css picks them up). */
export function applyPrefs(p: Prefs) {
  const d = document.documentElement;
  d.style.fontSize = `${p.fontSize}px`;
  const set = (attr: string, prop: string, v: string | null) => {
    if (v) {
      d.setAttribute(attr, "");
      d.style.setProperty(prop, v);
    } else {
      d.removeAttribute(attr);
      d.style.removeProperty(prop);
    }
  };
  set("data-bg-light", "--user-bg-light", p.bgLight);
  set("data-bg-dark", "--user-bg-dark", p.bgDark);
  set("data-accent", "--user-accent", p.accent);
  if (p.accent) d.style.setProperty("--user-on-accent", readableText(p.accent));
  d.dataset.motion = p.motion;
  d.lang = p.lang;
}
