"use client";

import { useState } from "react";
import { Icon } from "./ui";
import { L } from "@/lib/i18n";

/**
 * Names as removable tags. Enter or comma adds the typed name, × removes one,
 * Backspace in the empty field removes the last. Calls onChange with the full list.
 */
export function TagInput({
  value,
  onChange,
  placeholder,
  label,
}: {
  value: string[];
  onChange: (next: string[]) => void;
  placeholder?: string;
  label: string;
}) {
  const [draft, setDraft] = useState("");

  function commit(text = draft) {
    const names = text
      .split(/[,;]/)
      .map((s) => s.trim())
      .filter(Boolean)
      .filter((n, i, arr) => arr.findIndex((x) => x.toLowerCase() === n.toLowerCase()) === i)
      .filter((n) => !value.some((v) => v.toLowerCase() === n.toLowerCase()));
    setDraft("");
    if (names.length) onChange([...value, ...names]);
  }

  return (
    <div className="flex min-h-9 flex-wrap items-center gap-1.5 rounded-lg border border-line bg-surface-2 px-2 py-1.5 transition focus-within:border-accent focus-within:ring-2 focus-within:ring-accent/25">
      {value.map((name) => (
        <span
          key={name}
          className="pop inline-flex items-center gap-1 rounded-md bg-accent-soft py-0.5 pl-2 pr-0.5 text-[0.8rem] font-semibold text-accent-ink"
        >
          {name}
          <button
            type="button"
            onClick={() => onChange(value.filter((v) => v !== name))}
            aria-label={L(`Hapus ${name}`, `Remove ${name}`)}
            className="grid h-6 w-6 place-items-center rounded opacity-70 hover:bg-black/10 hover:opacity-100 dark:hover:bg-white/10"
          >
            <Icon.X className="h-3.5 w-3.5" />
          </button>
        </span>
      ))}
      <input
        aria-label={label}
        className="h-7 min-w-32 flex-1 bg-transparent px-1 text-[0.867rem] outline-none placeholder:text-faint"
        placeholder={value.length ? L("Tambah nama…", "Add name…") : placeholder}
        value={draft}
        onChange={(e) => {
          const v = e.target.value;
          if (/[,;]/.test(v)) commit(v);
          else setDraft(v);
        }}
        onKeyDown={(e) => {
          if (e.key === "Enter") {
            e.preventDefault();
            commit();
          } else if (e.key === "Backspace" && !draft && value.length) {
            onChange(value.slice(0, -1));
          }
        }}
        onBlur={() => commit()}
      />
    </div>
  );
}
