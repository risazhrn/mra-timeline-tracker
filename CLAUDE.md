# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## What this is

Timeline tracker for MRA Group (holding with F&B, Retail, Media business units). Hierarchy:
Project → Agenda (date range) → Task. Projects are the team's own work. Business units are *not* owners; they are the units a project **helps** (many-to-many via `project_business_units`, shown as chips "Membantu …" and used as a global filter). Used by a team; **no login yet** (deliberately postponed). UI language is a per-device setting (Indonesian default, English).

**Working agreement with the user:** they asked to be consulted before changes. Propose designs and plans first, and only implement once they agree.

## Commands

```bash
npm run dev     # dev server, http://localhost:3000
npm run build   # production build (also the main correctness check: runs typecheck)
npm run lint    # eslint (next config, includes react-hooks rules)
npx tsc --noEmit
```

There is no test suite. Database: SQL migrations in `supabase/migrations/` run by hand in the Supabase SQL Editor, in order (`supabase/README.md`; `001` only for a fresh database). Never edit a migration that has been run; add `NNN_name.sql`. Every new table needs RLS policy + GRANT to `anon, authenticated` (without GRANT Supabase answers `permission denied` 42501). `supabase/seed.sql` is optional sample data. Env goes in `.env`: `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` (`..._ANON_KEY` also accepted).

## Architecture

- **Next.js 16 App Router + Tailwind v4 + Supabase.** All data access is client-side via `@supabase/supabase-js` with the publishable key. There are no API routes or server actions. RLS is enabled with permissive "anon all" policies; when auth is added, replace those policies in a new migration.
- **One shared data store**: `DataProvider` (in the root layout) loads *all* units, projects (with embedded units), agendas and tasks in one go, and exposes them through `useTracker()` (`tracker-context.ts`). Pages are client components that derive their views from it.
  - Writes: call a function from `src/lib/api.ts` and wrap it in `run(promise, successMessage)`, which toasts the error or the success message and refetches. Every write should give the user a toast (use a `key` for repeated autosaves so they replace each other). Use `mutateAgendas()` first for an optimistic update (task toggles, drag & drop).
  - Deletes: `removeLater({ ids, message, commit })` hides the rows at once, shows a toast with "Urungkan", and runs `commit` after 5s (or on `pagehide`). Project, agenda and unit deletes first ask `askConfirm()` (custom dialog, never `window.confirm`); task deletes rely on undo only.
  - The provider also hosts the global `AgendaCard` modal (`openAgenda(id)`) and the new-agenda form (`newAgenda(draft)`), so any page can open them.
  - It also holds the global unit filter (`visibleProjects` / `visibleAgendas`).
- **"today" and prerendering**: pages are statically prerendered, and Next 16 fails the build if a client component reads `new Date()` during prerender. `today` is therefore set in the provider's fetch callback, and pages render `<Loading/>` until `loaded && today`. Don't call `new Date()` in render paths.
- **Data fetching in effects**: use `.then()` callbacks plus a `cancelled` flag, and refetch by bumping a `reloadKey`. Calling an async loader that sets state directly in an effect trips `react-hooks/set-state-in-effect`.
- **Shell**: `Sidebar` (desktop nav + "Membantu unit" filter + theme toggle) and a bottom tab bar under `lg`; `UnitFilter` in pages only shows on mobile. `DataProvider` refetches every `prefs.syncSeconds` while the tab is visible and on focus.
- **Per-device settings** (`src/lib/prefs.ts`, localStorage `prefs`, page `/settings`): language, font size, background per theme, accent, near-deadline days, default roadmap range, start page, dashboard timeline length and sections, week start, sync interval, motion level. Read with `usePrefs()` / `useTracker().prefs` (or `getPrefs()` in helpers: `deadlineOf` and `weekStartISO` default to it). Appearance is written onto `<html>` by `applyPrefs()` and before paint by `prefsInitScript` (`prefs-script.ts`, kept React-free for the server layout); CSS hooks are `data-bg-light`, `data-bg-dark`, `data-accent`, `data-motion`.
- **Language (i18n)**: every UI string is an inline pair `L("Indonesian", "English")` from `src/lib/i18n.ts`; shared terms (Due Soon/Overdue, Cancel, Save, …) are in `T`. Never add a bare UI string. `DataProvider` calls `setActiveLang(prefs.lang)` while rendering and remounts its subtree with `key={prefs.lang}`, so plain `L()` calls in render are enough; during hydration `usePrefs()` gives the default, so the first client render matches the prerendered Indonesian HTML. Strings built at module level must be functions (`() => L(...)`). `fmt`/`fmtDate` use the matching date-fns locale. Team-wide `status_styles` labels are user data and are not translated.
- **Font sizes are rem-based** so the font-size setting scales everything: use `text-[0.733rem]`-style values, never `text-[Npx]`.
- **Modals**: `Modal` (sizes sm/md/lg, bottom sheet on mobile, only the top-most closes on Escape), `askConfirm()` + `ConfirmHost`, `toast()` + `ToastHost` (`Toast.tsx`), all mounted by `DataProvider`.
- **Deadline warnings**: `deadlineOf(agenda, today)` in `src/lib/deadline.ts`: unfinished agendas past `end_date` are `overdue`, within `prefs.soonDays` (default 3) are `soon`. Shown on Roadmap (ring + badge + "Perlu perhatian" strip), Calendar bars, Dashboard and the nav badge.
- **Motion**: utility classes in `globals.css` (`fade-in`, `appear` (opacity only, for elements that use transforms for positioning/hover), `stagger` with `--i`, `pop`, `grow-x`, `lift`, `ping*`, `skeleton`, `stripes`); all disabled under `prefers-reduced-motion` or the motion setting.
- **Theme**: colors are CSS variables in `globals.css` (`:root` for light, `[data-theme="dark"]` for dark), mapped to Tailwind tokens (`bg-surface`, `text-muted`, `border-line`, `bg-st-pending`, …). Use these tokens, not raw slate/white classes, so both themes work. `ThemeToggle` sets `data-theme`, and an inline script in `<head>` applies the saved theme before paint. `dark:` is a custom variant bound to `data-theme`.
- **Pages**: `/` Dashboard, `/calendar` (`WeekCalendar`), `/roadmap` (`Roadmap`, following the client's sketch: one numbered block per project and one row per agenda ("bulan → judul (catatan) ✓" + a bar on a shared month axis), never a shared line; range 1/3/6/12 months, no quarters; `RoadmapPresentation` is a full-screen mode using browser fullscreen on `<html>` + CSS `zoom`), `/projects` (+ `/projects/[id]`), `/units` (master data), `/settings` (tabs: Tampilan, Status agenda (team-wide `status_styles`), Deadline, Default, Dashboard, Sinkron & animasi). Every entity has create, edit and delete; every delete asks for confirmation.
- **`WeekCalendar`** (`/calendar`): the user asked for a compact month view, so it has 4 equal columns, Week 1 = days 1–7, 2 = 8–14, 3 = 15–21, 4 = 22–end of month, and one row per project. Bars are placed by day inside each week (`frac` maps day → x; `dayAt` is its inverse). Same-project overlaps go into lanes. Drag/resize: pointer capture, with the day read from the pointer x over the `[data-track]` row. Moving under 5px counts as a click, which opens the card. Double-clicking empty track creates an agenda for that project and day. The week headers also show each day's date; dragging shows the new date range in a floating label.

## Business rules (from the client, keep consistent)

- Task status is tri-state, `open | done | pending`, rendered as an empty box / ✓ / – (`TaskCheckbox`). Clicking cycles open → done → pending → open (`nextTaskStatus`).
- Agenda status (`agendaState` in `src/lib/status.ts`): any task pending → `pending`; all tasks done (at least one) → `done`; otherwise `default`. The color and label of each status are team-wide settings (table `status_styles`, page `/settings`, defaults white / orange / green). Render blocks with `blockStyle(statusStyles[state].color)` from `src/lib/color.ts`, which picks readable text and border automatically. Never hard-code status colors. Calendar, roadmap, dashboard, card and task checkboxes all follow it.
- "Need to escalate to" is a list of names per **agenda** (`agendas.escalate_to text[]`, migration 003), edited as removable tags (`TagInput`). Before 003 the column is text; `DataProvider` reads it as a comma list and sets `escalateAsList=false` so `api.setEscalation` writes a joined string.
- Dates are Postgres `date` columns kept as `yyyy-MM-dd` strings (they compare correctly as strings). Convert only through `src/lib/dates.ts`. `end_date` is inclusive.
