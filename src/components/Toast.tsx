"use client";

import { useEffect, useSyncExternalStore } from "react";
import { Icon } from "./ui";
import { L } from "@/lib/i18n";

export type ToastTone = "success" | "error" | "info";

export interface ToastOpts {
  message: string;
  tone?: ToastTone;
  /** e.g. "Urungkan" */
  action?: { label: string; onClick: () => void };
  /** ms; 0 keeps it until dismissed. Default 3s (6s for errors, 5s with an action). */
  duration?: number;
  /** a toast with the same key replaces the previous one (e.g. repeated autosaves) */
  key?: string;
}

interface ToastItem extends Required<Pick<ToastOpts, "message" | "tone" | "duration">> {
  id: number;
  key?: string;
  action?: ToastOpts["action"];
}

let items: ToastItem[] = [];
let nextId = 1;
const subs = new Set<() => void>();
const emit = () => subs.forEach((f) => f());

export function dismissToast(id: number) {
  items = items.filter((t) => t.id !== id);
  emit();
}

/** Show a toast; returns its id. */
export function toast(opts: ToastOpts | string): number {
  const o = typeof opts === "string" ? { message: opts } : opts;
  const tone = o.tone ?? "success";
  const item: ToastItem = {
    id: nextId++,
    key: o.key,
    message: o.message,
    tone,
    action: o.action,
    duration: o.duration ?? (tone === "error" ? 6000 : o.action ? 5000 : 3000),
  };
  items = [...items.filter((t) => !(o.key && t.key === o.key)), item].slice(-4);
  emit();
  return item.id;
}

const TONE: Record<ToastTone, { icon: React.ReactNode; cls: string }> = {
  success: { icon: <Icon.Check className="h-3.5 w-3.5" />, cls: "bg-emerald-500 text-white" },
  error: { icon: <Icon.Alert className="h-3.5 w-3.5" />, cls: "bg-red-500 text-white" },
  info: { icon: <Icon.Clock className="h-3.5 w-3.5" />, cls: "bg-accent text-on-accent" },
};

function ToastView({ t }: { t: ToastItem }) {
  useEffect(() => {
    if (!t.duration) return;
    const timer = window.setTimeout(() => dismissToast(t.id), t.duration);
    return () => window.clearTimeout(timer);
  }, [t.id, t.duration]);

  return (
    <div
      role={t.tone === "error" ? "alert" : "status"}
      className="pop pointer-events-auto relative flex w-full items-center gap-2.5 overflow-hidden rounded-xl border border-line bg-surface py-2.5 pl-2.5 pr-2 text-ink shadow-xl sm:w-80"
    >
      <span className={`grid h-6 w-6 shrink-0 place-items-center rounded-full ${TONE[t.tone].cls}`}>{TONE[t.tone].icon}</span>
      <span className="min-w-0 flex-1 text-[0.867rem] font-medium leading-snug">{t.message}</span>
      {t.action && (
        <button
          onClick={() => {
            t.action!.onClick();
            dismissToast(t.id);
          }}
          className="shrink-0 rounded-lg px-2 py-1 text-[0.8rem] font-bold text-accent transition hover:bg-accent-soft"
        >
          {t.action.label}
        </button>
      )}
      <button onClick={() => dismissToast(t.id)} aria-label={L("Tutup notifikasi", "Dismiss notification")} className="grid h-6 w-6 shrink-0 place-items-center rounded-md text-faint hover:text-ink">
        <Icon.X className="h-3.5 w-3.5" />
      </button>
      {t.duration > 0 && (
        <span
          className="toast-timer absolute bottom-0 left-0 h-0.5 w-full origin-left bg-accent/50"
          style={{ animationDuration: `${t.duration}ms` }}
        />
      )}
    </div>
  );
}

/** Mounted once (DataProvider). Bottom-right on desktop, above the bottom nav on mobile. */
export function ToastHost() {
  const list = useSyncExternalStore(
    (cb) => {
      subs.add(cb);
      return () => subs.delete(cb);
    },
    () => items,
    () => items,
  );
  return (
    <div
      aria-live="polite"
      className="pointer-events-none fixed inset-x-3 bottom-20 z-[70] flex flex-col items-stretch gap-2 sm:inset-x-auto sm:right-4 sm:items-end lg:bottom-4"
    >
      {list.map((t) => (
        <ToastView key={t.id} t={t} />
      ))}
    </div>
  );
}
