"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense, type ReactNode } from "react";
import { ThemeToggle } from "./ThemeToggle";
import { useAuth } from "./AuthProvider";
import { Icon } from "./ui";
import { useTracker } from "./tracker-context";
import { deadlineOf } from "@/lib/deadline";
import { L, T } from "@/lib/i18n";

const ic = (d: ReactNode) => (
  <svg className="h-[18px] w-[18px]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    {d}
  </svg>
);

const NAV = () => [
  { href: "/", label: "Dashboard", icon: ic(<><rect x="3" y="3" width="7" height="7" rx="1.5" /><rect x="14" y="3" width="7" height="7" rx="1.5" /><rect x="3" y="14" width="7" height="7" rx="1.5" /><rect x="14" y="14" width="7" height="7" rx="1.5" /></>) },
  { href: "/roadmap", label: "Roadmap", icon: ic(<><path d="M3 6l6-3 6 3 6-3v15l-6 3-6-3-6 3z" /><path d="M9 3v15M15 6v15" /></>) },
  { href: "/units", label: L("Unit Bisnis", "Business units"), icon: ic(<><path d="M3 21h18M5 21V7l7-4 7 4v14" /><path d="M9 21v-6h6v6" /></>) },
  { href: "/settings", label: L("Pengaturan", "Settings"), icon: ic(<><path d="M4 6h10M18 6h2M4 12h4M12 12h8M4 18h12" /><circle cx="16" cy="6" r="2" /><circle cx="10" cy="12" r="2" /><circle cx="18" cy="18" r="2" /></>) },
];

const isActive = (path: string | null, href: string) =>
  path !== null && (href === "/" ? path === "/" : path.startsWith(href));

/** Count of unfinished agendas that are overdue or near their deadline, shown as a nav badge. */
function useWarnCount() {
  const { visibleAgendas, today } = useTracker();
  if (!today) return 0;
  return visibleAgendas.filter((a) => deadlineOf(a, today)).length;
}

function SideNav({ path }: { path: string | null }) {
  const warn = useWarnCount();
  return (
    <nav className="flex flex-col gap-0.5">
      {NAV().map((n) => {
        const on = isActive(path, n.href);
        return (
          <Link
            key={n.href}
            href={n.href}
            aria-current={on ? "page" : undefined}
            className={`group relative flex h-9 items-center gap-3 rounded-lg px-3 text-[0.867rem] font-semibold transition ${
              on ? "bg-accent text-on-accent shadow-md shadow-accent/25" : "text-muted hover:bg-surface-2 hover:text-ink"
            }`}
          >
            <span className="transition-transform group-hover:scale-110">{n.icon}</span>
            <span className="flex-1">{n.label}</span>
            {n.href === "/roadmap" && warn > 0 && (
              <span className="grid h-5 min-w-5 place-items-center rounded-full bg-red-500 px-1 text-[0.667rem] font-bold text-white">{warn}</span>
            )}
          </Link>
        );
      })}
    </nav>
  );
}

function BottomNav({ path }: { path: string | null }) {
  const warn = useWarnCount();
  return (
    <nav className="fixed inset-x-3 bottom-3 z-40 flex justify-around rounded-2xl border border-line bg-surface/90 p-1.5 shadow-xl backdrop-blur-md lg:hidden">
      {NAV().map((n) => {
        const on = isActive(path, n.href);
        return (
          <Link
            key={n.href}
            href={n.href}
            aria-label={n.label}
            aria-current={on ? "page" : undefined}
            className={`relative grid h-11 flex-1 place-items-center rounded-xl transition ${on ? "bg-accent text-on-accent" : "text-muted"}`}
          >
            {n.icon}
            {n.href === "/roadmap" && warn > 0 && <span className="absolute right-[22%] top-2 h-2 w-2 rounded-full bg-red-500 ring-2 ring-surface" />}
          </Link>
        );
      })}
    </nav>
  );
}

function UnitList() {
  const { units, projects, unitFilter, setUnitFilter } = useTracker();
  const opts = [{ id: "all", name: T.allUnits() }, ...units];
  return (
    <div className="flex flex-col gap-0.5">
      {opts.map((u) => {
        const on = unitFilter === u.id;
        const count = u.id === "all" ? projects.length : projects.filter((p) => p.business_units.some((b) => b.id === u.id)).length;
        return (
          <button
            key={u.id}
            onClick={() => setUnitFilter(u.id)}
            aria-pressed={on}
            className={`flex h-8 items-center gap-2.5 rounded-lg px-3 text-left text-[0.867rem] font-medium transition ${
              on ? "bg-accent-soft text-accent-ink" : "text-muted hover:bg-surface-2 hover:text-ink"
            }`}
          >
            <span className={`h-1.5 w-1.5 rounded-full ${on ? "bg-accent" : "bg-faint"}`} />
            <span className="flex-1 truncate">{u.name}</span>
            <span className="text-[0.733rem] text-faint">{count}</span>
          </button>
        );
      })}
    </div>
  );
}

function LiveDot() {
  const { loaded, prefs } = useTracker();
  const on = loaded && prefs.syncSeconds > 0;
  return (
    <Link href="/settings" className="flex items-center gap-2 px-3 text-[0.733rem] text-faint transition hover:text-muted" title={L("Atur di Pengaturan → Sinkron & animasi", "Change in Settings → Sync & motion")}>
      <span className={`h-1.5 w-1.5 rounded-full ${on ? "ping bg-emerald-500" : "bg-faint"}`} style={{ ["--ring" as string]: "rgba(16,185,129,.5)" }} />
      {prefs.syncSeconds > 0
        ? L(
            `Sinkron tiap ${prefs.syncSeconds >= 60 ? `${prefs.syncSeconds / 60} mnt` : `${prefs.syncSeconds} dtk`}`,
            `Syncs every ${prefs.syncSeconds >= 60 ? `${prefs.syncSeconds / 60} min` : `${prefs.syncSeconds}s`}`,
          )
        : L("Sinkron otomatis mati", "Auto sync off")}
    </Link>
  );
}

/** Signed-in user + sign-out button. */
function Account() {
  const { displayName, email, signOut } = useAuth();
  return (
    <div className="flex items-center gap-2.5 rounded-xl border border-line bg-surface-2 py-2 pl-3 pr-1.5">
      <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-accent-soft text-[0.8rem] font-extrabold text-accent-ink">
        {displayName.charAt(0).toUpperCase()}
      </span>
      <span className="min-w-0 flex-1 leading-tight">
        <span className="block truncate text-[0.8rem] font-bold" title={displayName}>
          {displayName}
        </span>
        <span className="block truncate text-[0.667rem] text-muted" title={email}>
          {L("Admin", "Admin")}
          {displayName !== email && ` · ${email}`}
        </span>
      </span>
      <button
        onClick={signOut}
        title={L("Keluar", "Sign out")}
        aria-label={L("Keluar", "Sign out")}
        className="grid h-8 w-8 shrink-0 place-items-center rounded-lg text-muted transition hover:bg-red-500/10 hover:text-red-600"
      >
        <Icon.LogOut />
      </button>
    </div>
  );
}

function Shell({ path }: { path: string | null }) {
  return (
    <>
      <aside className="sticky top-0 hidden h-screen w-56 shrink-0 flex-col gap-6 border-r border-line bg-surface/80 px-3 py-5 backdrop-blur lg:flex">
        <Link href="/" className="flex items-center gap-2.5 px-2">
          <span className="grid h-8 w-8 place-items-center rounded-lg bg-gradient-to-br from-accent to-indigo-500 text-sm font-extrabold text-white shadow-md shadow-accent/30">
            M
          </span>
          <span className="leading-tight">
            <span className="block text-[0.867rem] font-extrabold">MRA Group</span>
            <span className="block text-[0.733rem] text-muted">Timeline Tracker</span>
          </span>
        </Link>
        <SideNav path={path} />
        <div>
          <div className="mb-1.5 px-3 text-[0.667rem] font-bold uppercase tracking-widest text-faint">{L("Membantu unit", "Supporting units")}</div>
          <UnitList />
        </div>
        <div className="flex-1" />
        <LiveDot />
        <ThemeToggle />
        <Account />
      </aside>
      <BottomNav path={path} />
    </>
  );
}

// usePathname() is request data on dynamic routes, so it must sit under <Suspense> (Next 16).
function ActiveShell() {
  return <Shell path={usePathname()} />;
}

export function Sidebar() {
  return (
    <Suspense fallback={<Shell path={null} />}>
      <ActiveShell />
    </Suspense>
  );
}

function MobileSignOut() {
  const { signOut } = useAuth();
  return (
    <button
      onClick={signOut}
      aria-label={L("Keluar", "Sign out")}
      className="grid h-9 w-9 place-items-center rounded-full border border-line bg-surface-2 text-muted transition hover:text-red-600"
    >
      <Icon.LogOut />
    </button>
  );
}

/** Mobile-only top bar with the logo, theme toggle and sign-out. */
export function MobileTop() {
  return (
    <div className="sticky top-0 z-30 flex items-center gap-2.5 border-b border-line bg-surface/85 px-4 py-2.5 backdrop-blur lg:hidden">
      <span className="grid h-7 w-7 place-items-center rounded-lg bg-gradient-to-br from-accent to-indigo-500 text-xs font-extrabold text-white">M</span>
      <span className="flex-1 text-[0.867rem] font-extrabold">MRA Timeline</span>
      <ThemeToggle compact />
      <MobileSignOut />
    </div>
  );
}
