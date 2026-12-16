"use client";

import { useEffect, useId, useSyncExternalStore, type ButtonHTMLAttributes, type ReactNode } from "react";
import type { BusinessUnit } from "@/lib/types";
import { useTracker } from "./tracker-context";
import { L, T } from "@/lib/i18n";

// ---------- Buttons ----------

const variants = {
  primary: "bg-accent text-on-accent shadow-sm shadow-accent/30 hover:brightness-110",
  secondary: "border border-line bg-surface-2 text-ink hover:bg-track/60",
  ghost: "text-muted hover:bg-surface-2 hover:text-ink",
  danger: "text-red-600 hover:bg-red-500/10 dark:text-red-400",
};

type BtnProps = ButtonHTMLAttributes<HTMLButtonElement> & { variant?: keyof typeof variants };

export function Button({ variant = "secondary", className = "", type = "button", ...props }: BtnProps) {
  return (
    <button
      type={type}
      className={`inline-flex h-9 items-center justify-center gap-1.5 rounded-lg px-3.5 text-[0.867rem] font-semibold transition active:scale-[.97] disabled:opacity-50 ${variants[variant]} ${className}`}
      {...props}
    />
  );
}

export function IconButton({
  label,
  variant = "ghost",
  className = "",
  ...props
}: BtnProps & { label: string }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      className={`inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg transition active:scale-95 ${variants[variant]} ${className}`}
      {...props}
    />
  );
}

// ---------- Layout ----------

export function Card({ className = "", children }: { className?: string; children: ReactNode }) {
  return <div className={`card rounded-2xl border border-line bg-surface ${className}`}>{children}</div>;
}

export function PageHeader({
  title,
  subtitle,
  actions,
}: {
  title: string;
  subtitle?: ReactNode;
  actions?: ReactNode;
}) {
  return (
    <div className="fade-in flex flex-wrap items-center gap-3">
      <div className="min-w-0 flex-1">
        <h1 className="text-lg font-extrabold tracking-tight">{title}</h1>
        {subtitle && <div className="text-xs text-muted">{subtitle}</div>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

/** ids of open modals, oldest first */
const modalStack: string[] = [];

export function Modal({
  title,
  subtitle,
  icon,
  onClose,
  children,
  footer,
  header,
  size = "md",
}: {
  title?: string;
  subtitle?: ReactNode;
  icon?: ReactNode;
  onClose: () => void;
  children: ReactNode;
  footer?: ReactNode;
  /** replaces the default title bar */
  header?: ReactNode;
  size?: "sm" | "md" | "lg";
}) {
  const id = useId();
  useEffect(() => {
    modalStack.push(id);
    // Only the top-most modal reacts to Escape (e.g. a confirm dialog over the agenda card).
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && modalStack[modalStack.length - 1] === id && onClose();
    window.addEventListener("keydown", onKey);
    // keep the page behind from scrolling while the modal is open
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      modalStack.splice(modalStack.indexOf(id), 1);
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [onClose, id]);

  const width = { sm: "sm:max-w-sm", md: "sm:max-w-lg", lg: "sm:max-w-2xl" }[size];

  return (
    <div
      className="backdrop fixed inset-0 z-50 flex items-end justify-center bg-slate-950/50 backdrop-blur-sm sm:items-center sm:p-4"
      onMouseDown={(e) => e.target === e.currentTarget && onClose()}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className={`pop flex max-h-[92dvh] w-full flex-col overflow-hidden rounded-t-3xl border border-line bg-surface text-ink shadow-2xl sm:max-h-[calc(100dvh-2rem)] sm:rounded-2xl ${width}`}
      >
        {/* grab handle on mobile sheets */}
        <span className="mx-auto mt-2 h-1 w-10 shrink-0 rounded-full bg-line sm:hidden" aria-hidden="true" />
        {header ?? (
          <div className="flex items-center gap-3 px-5 pb-3 pt-3 sm:pt-4">
            {icon && <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-accent-soft text-accent-ink">{icon}</span>}
            <div className="min-w-0 flex-1">
              <h2 className="truncate text-[1rem] font-extrabold">{title}</h2>
              {subtitle && <div className="truncate text-[0.733rem] text-muted">{subtitle}</div>}
            </div>
            <IconButton label={T.close()} onClick={onClose} className="-mr-2 h-8 w-8">
              <Icon.X />
            </IconButton>
          </div>
        )}
        <div className="min-h-0 flex-1 overflow-y-auto">{children}</div>
        {footer && (
          <div className="flex items-center gap-2 border-t border-line bg-surface-2/60 px-5 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
}

// ---------- Confirm dialog (replaces window.confirm) ----------

interface ConfirmReq {
  title: string;
  message?: ReactNode;
  confirmLabel?: string;
  danger?: boolean;
  resolve: (ok: boolean) => void;
}
let confirmReq: ConfirmReq | null = null;
const confirmSubs = new Set<() => void>();
const emitConfirm = () => confirmSubs.forEach((f) => f());

/** Promise-based confirmation, rendered by <ConfirmHost/> (mounted once in DataProvider). */
export function askConfirm(opts: Omit<ConfirmReq, "resolve">): Promise<boolean> {
  return new Promise((resolve) => {
    confirmReq?.resolve(false);
    confirmReq = { danger: true, confirmLabel: T.delete(), ...opts, resolve };
    emitConfirm();
  });
}

export function ConfirmHost() {
  const req = useSyncExternalStore(
    (cb) => {
      confirmSubs.add(cb);
      return () => confirmSubs.delete(cb);
    },
    () => confirmReq,
    () => null,
  );
  if (!req) return null;
  const close = (ok: boolean) => {
    confirmReq = null;
    emitConfirm();
    req.resolve(ok);
  };
  return (
    <div className="relative z-[60]">
      <Modal
        size="sm"
        onClose={() => close(false)}
        title={req.title}
        header={
          <div className="flex flex-col items-center gap-3 px-6 pb-2 pt-6 text-center">
            <span className={`grid h-12 w-12 place-items-center rounded-full ${req.danger ? "bg-red-500/10 text-red-600 dark:text-red-400" : "bg-accent-soft text-accent-ink"}`}>
              {req.danger ? <Icon.Trash className="h-5 w-5" /> : <Icon.Alert className="h-5 w-5" />}
            </span>
            <h2 className="text-[1rem] font-extrabold">{req.title}</h2>
          </div>
        }
        footer={
          <>
            <Button className="flex-1" onClick={() => close(false)} autoFocus>
              {T.cancel()}
            </Button>
            <Button className={`flex-1 ${req.danger ? "!bg-red-600 !text-white hover:!bg-red-700" : ""}`} variant="primary" onClick={() => close(true)}>
              {req.confirmLabel}
            </Button>
          </>
        }
      >
        {req.message && <p className="px-6 pb-5 text-center text-xs text-muted">{req.message}</p>}
      </Modal>
    </div>
  );
}

/** Small uppercase section label used inside modals and forms. */
export function SectionLabel({ children, extra }: { children: ReactNode; extra?: ReactNode }) {
  return (
    <div className="mb-2 flex items-center gap-2 text-[0.733rem] font-bold uppercase tracking-wider text-faint">
      <span className="flex-1">{children}</span>
      {extra && <span className="normal-case tracking-normal">{extra}</span>}
    </div>
  );
}

// ---------- Form ----------

export const inputCls =
  "h-9 w-full rounded-lg border border-line bg-surface-2 px-3 text-[0.867rem] text-ink outline-none transition placeholder:text-faint focus:border-accent focus:ring-2 focus:ring-accent/25";

export function Field({ label, children, hint }: { label: string; children: ReactNode; hint?: string }) {
  return (
    <label className="flex flex-col gap-1.5 text-[0.733rem] font-bold uppercase tracking-wider text-faint [&>*]:normal-case [&>*]:tracking-normal [&>*]:text-ink">
      {label}
      {children}
      {hint && <span className="text-xs font-normal text-muted">{hint}</span>}
    </label>
  );
}

export const PROJECT_COLORS = ["#6366f1", "#0ea5e9", "#d946ef", "#14b8a6", "#f59e0b", "#ef4444", "#8b5cf6", "#64748b"];

export function ColorPicker({ value, onChange }: { value: string; onChange: (c: string) => void }) {
  return (
    <div className="flex flex-wrap gap-2">
      {PROJECT_COLORS.map((c) => (
        <button
          type="button"
          key={c}
          onClick={() => onChange(c)}
          aria-label={L(`Warna ${c}`, `Color ${c}`)}
          aria-pressed={value === c}
          className={`grid h-8 w-8 place-items-center rounded-full text-white transition hover:scale-110 ${
            value === c ? "scale-110 ring-2 ring-ink ring-offset-2 ring-offset-surface" : ""
          }`}
          style={{ background: c }}
        >
          {value === c && <Icon.Check className="h-3.5 w-3.5" />}
        </button>
      ))}
    </div>
  );
}

// ---------- Business units ----------

export function UnitChips({ units, className = "" }: { units: BusinessUnit[]; className?: string }) {
  if (!units.length) return null;
  return (
    <span className={`flex flex-wrap gap-1 ${className}`}>
      {[...units]
        .sort((a, b) => a.name.localeCompare(b.name))
        .map((u) => (
          <span key={u.id} className="rounded-md bg-chip px-2 py-0.5 text-[0.733rem] font-semibold text-chip-ink">
            {u.name}
          </span>
        ))}
    </span>
  );
}

/** Multi-select toggle chips for the units a project helps. */
export function UnitPicker({
  units,
  selected,
  onToggle,
}: {
  units: BusinessUnit[];
  selected: string[];
  onToggle: (id: string) => void;
}) {
  if (!units.length) return <span className="text-sm text-muted">{L("Belum ada unit bisnis.", "No business units yet.")}</span>;
  return (
    <span className="flex flex-wrap gap-2">
      {units.map((u) => {
        const on = selected.includes(u.id);
        return (
          <button
            type="button"
            key={u.id}
            onClick={() => onToggle(u.id)}
            aria-pressed={on}
            className={`inline-flex h-8 items-center gap-1 rounded-full border px-3 text-xs font-semibold transition ${
              on ? "border-accent bg-accent text-on-accent" : "border-line bg-surface-2 text-muted hover:text-ink"
            }`}
          >
            {on && <Icon.Check className="h-3.5 w-3.5" />}
            {u.name}
          </button>
        );
      })}
    </span>
  );
}

/** Global "Membantu unit" filter (shared by Dashboard, Calendar, Roadmap, Projects). */
export function UnitFilter() {
  const { units, unitFilter, setUnitFilter } = useTracker();
  const opts = [{ id: "all", name: T.allUnits() }, ...units];
  return (
    <div className="-mx-4 flex gap-1.5 overflow-x-auto px-4 pb-1 lg:hidden">
      {opts.map((u) => {
        const on = unitFilter === u.id;
        return (
          <button
            key={u.id}
            onClick={() => setUnitFilter(u.id)}
            aria-pressed={on}
            className={`h-8 shrink-0 rounded-full border px-3 text-xs font-semibold transition ${
              on ? "border-accent bg-accent text-on-accent" : "border-line bg-surface text-muted"
            }`}
          >
            {u.name}
          </button>
        );
      })}
    </div>
  );
}

// ---------- Misc ----------

export function ProgressBar({ pct, color, className = "h-2" }: { pct: number; color?: string; className?: string }) {
  return (
    <div className={`overflow-hidden rounded-full bg-track ${className}`}>
      <div className="anim-width h-full rounded-full bg-accent" style={{ width: `${pct}%`, background: color }} />
    </div>
  );
}

export function Loading() {
  return (
    <div className="flex flex-col gap-3" aria-label={L("Memuat data", "Loading data")} role="status">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="skeleton h-20 rounded-2xl" />
        ))}
      </div>
      <div className="skeleton h-64 rounded-2xl" />
    </div>
  );
}

export function Empty({ children }: { children: ReactNode }) {
  return <div className="rounded-2xl border border-dashed border-line px-6 py-8 text-center text-xs text-muted">{children}</div>;
}

// ---------- Icons (stroke, currentColor) ----------

type IconProps = { className?: string };
const svg = (path: ReactNode, sw = 2) =>
  function SvgIcon({ className = "h-4 w-4" }: IconProps) {
    return (
      <svg
        className={className}
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth={sw}
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        {path}
      </svg>
    );
  };

export const Icon = {
  ChevronLeft: svg(<path d="M15 18l-6-6 6-6" />),
  ChevronRight: svg(<path d="M9 18l6-6-6-6" />),
  Plus: svg(<path d="M12 5v14M5 12h14" />),
  X: svg(<path d="M18 6L6 18M6 6l12 12" />),
  LogOut: svg(<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9" />),
  Lock: svg(<><rect x="4" y="11" width="16" height="10" rx="2" /><path d="M8 11V7a4 4 0 0 1 8 0v4" /></>),
  Check: svg(<path d="M5 12l5 5L20 7" />, 3),
  Minus: svg(<path d="M6 12h12" />, 3),
  Flag: svg(<path d="M4 22V4h13l-2 4 2 4H4" />),
  Trash: svg(<path d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6M10 11v6M14 11v6" />),
  Pencil: svg(<path d="M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z" />),
  Sun: svg(
    <>
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
    </>,
  ),
  Alert: svg(<><path d="M10.3 3.9L1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z" /><path d="M12 9v4M12 17h.01" /></>),
  Calendar: svg(<><rect x="3" y="4" width="18" height="17" rx="2" /><path d="M8 2v4M16 2v4M3 10h18" /></>),
  Folder: svg(<path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />),
  Clock: svg(<><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></>),
  Moon: svg(<path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z" />),
};
