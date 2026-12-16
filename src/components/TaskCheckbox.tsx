"use client";

import { readableText, shade } from "@/lib/color";
import type { TaskStatus } from "@/lib/types";
import { useTracker } from "./tracker-context";
import { Icon } from "./ui";
import { L } from "@/lib/i18n";

const label = (s: TaskStatus) => ({ open: L("belum", "open"), done: L("selesai", "done"), pending: "pending" })[s];

/**
 * Tri-state box: kosong (open), centang (done), strip (pending).
 * Done/pending boxes use the team's "Semua selesai" / "Ada pending" colors.
 */
export function TaskCheckbox({ status, title, onClick }: { status: TaskStatus; title: string; onClick: () => void }) {
  const { statusStyles } = useTracker();
  const fill = status === "open" ? null : statusStyles[status].color;
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={L(`${title}: ${label(status)}. Klik untuk ganti status`, `${title}: ${label(status)}. Click to change status`)}
      className={`grid h-5 w-5 shrink-0 place-items-center rounded-md border-2 transition active:scale-90 ${fill ? "" : "border-faint bg-transparent"}`}
      style={fill ? { background: fill, borderColor: shade(fill, 0.3), color: readableText(fill) } : undefined}
    >
      {status === "done" && <Icon.Check className="h-3.5 w-3.5" />}
      {status === "pending" && <Icon.Minus className="h-3.5 w-3.5" />}
    </button>
  );
}
