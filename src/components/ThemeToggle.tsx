"use client";

import { useSyncExternalStore } from "react";
import { Icon } from "./ui";

type Theme = "light" | "dark";
const EVENT = "themechange";

const subscribe = (cb: () => void) => {
  window.addEventListener(EVENT, cb);
  return () => window.removeEventListener(EVENT, cb);
};
const read = (): Theme => (document.documentElement.dataset.theme === "dark" ? "dark" : "light");

/** Runs before paint (inlined in <head>) so the saved theme applies without a flash. */
export const themeInitScript = `try{var t=localStorage.getItem('theme')||(matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light');document.documentElement.dataset.theme=t}catch(e){}`;

export function ThemeToggle({ compact = false }: { compact?: boolean }) {
  const theme = useSyncExternalStore(subscribe, read, () => "light" as Theme);
  const dark = theme === "dark";
  const toggle = () => {
    const next: Theme = dark ? "light" : "dark";
    document.documentElement.dataset.theme = next;
    localStorage.setItem("theme", next);
    window.dispatchEvent(new Event(EVENT));
  };
  const label = dark ? "Ganti ke mode terang" : "Ganti ke mode gelap";

  if (compact) {
    return (
      <button onClick={toggle} aria-label={label} className="grid h-9 w-9 place-items-center rounded-full border border-line bg-surface-2 transition hover:rotate-12">
        {dark ? <Icon.Sun /> : <Icon.Moon />}
      </button>
    );
  }
  return (
    <button
      onClick={toggle}
      aria-label={label}
      className="flex h-9 items-center gap-2.5 rounded-lg border border-line bg-surface-2 px-3 text-[13px] font-semibold transition hover:border-faint"
    >
      {dark ? <Icon.Moon /> : <Icon.Sun />}
      <span className="flex-1 text-left">{dark ? "Gelap" : "Terang"}</span>
      <span className={`relative h-4 w-7 rounded-full transition-colors ${dark ? "bg-accent" : "bg-faint/60"}`}>
        <span className={`absolute top-0.5 h-3 w-3 rounded-full bg-white shadow transition-all ${dark ? "left-3.5" : "left-0.5"}`} />
      </span>
    </button>
  );
}
