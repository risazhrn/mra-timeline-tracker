"use client";

import { useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/components/AuthProvider";
import { ThemeToggle } from "@/components/ThemeToggle";
import { Button, Field, Icon, inputCls } from "@/components/ui";
import { supabase, supabaseConfigured } from "@/lib/supabase";
import { getPrefs, setPrefs, usePrefs } from "@/lib/prefs";
import { L } from "@/lib/i18n";

/** Where to go after signing in: a safe ?next= path, else the preferred start page. */
function destination() {
  const next = new URLSearchParams(window.location.search).get("next");
  if (next && next.startsWith("/") && !next.startsWith("//") && !next.startsWith("/login")) return next;
  return getPrefs().startPage;
}

/**
 * Email + password login (Supabase Auth). There is no sign-up: accounts are created in the database
 * (supabase/seed_admin.sql), and only users with an admin row in public.profiles get in.
 */
export default function LoginPage() {
  const router = useRouter();
  const { ready, session } = useAuth();
  const prefs = usePrefs();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Already signed in (or just signed in): continue into the app.
  useEffect(() => {
    if (!ready || !session || busy) return;
    sessionStorage.setItem("started", "1");
    router.replace(destination());
  }, [ready, session, busy, router]);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    const { data, error: err } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
    if (err || !data.user) {
      setBusy(false);
      const wrong = err?.code === "invalid_credentials" || /invalid login credentials/i.test(err?.message ?? "");
      return setError(wrong ? L("Email atau password salah.", "Wrong email or password.") : (err?.message ?? L("Gagal masuk.", "Sign-in failed.")));
    }
    // Only admins (a row in public.profiles) may use the app.
    const { data: profile, error: perr } = await supabase.from("profiles").select("role").eq("id", data.user.id).maybeSingle();
    if (!perr && !profile) {
      await supabase.auth.signOut();
      setBusy(false);
      return setError(L("Akun ini belum terdaftar sebagai admin.", "This account is not registered as an admin."));
    }
    setBusy(false);
  }

  return (
    <div className="relative flex min-h-screen items-center justify-center p-4">
      <div className="absolute right-4 top-4 flex items-center gap-2">
        <div className="flex rounded-full border border-line bg-surface-2 p-0.5 text-[0.733rem] font-bold" role="group" aria-label={L("Bahasa", "Language")}>
          {(["id", "en"] as const).map((l) => (
            <button
              key={l}
              onClick={() => setPrefs({ lang: l })}
              aria-pressed={prefs.lang === l}
              className={`h-7 rounded-full px-2.5 uppercase transition ${prefs.lang === l ? "bg-surface text-accent-ink shadow-sm ring-1 ring-line" : "text-muted hover:text-ink"}`}
            >
              {l}
            </button>
          ))}
        </div>
        <ThemeToggle compact />
      </div>

      <div className="card pop w-full max-w-sm rounded-3xl border border-line bg-surface p-6 sm:p-8">
        <div className="mb-6 flex items-center gap-3">
          <span className="grid h-11 w-11 place-items-center rounded-xl bg-gradient-to-br from-accent to-indigo-500 text-base font-extrabold text-white shadow-md shadow-accent/30">
            M
          </span>
          <div className="leading-tight">
            <div className="text-[1.067rem] font-extrabold">MRA Group</div>
            <div className="text-[0.8rem] text-muted">Timeline Tracker</div>
          </div>
        </div>
        <h1 className="text-lg font-extrabold">{L("Masuk", "Sign in")}</h1>
        <p className="mb-5 text-[0.8rem] text-muted">{L("Gunakan akun admin yang diberikan tim.", "Use the admin account given by your team.")}</p>

        {!supabaseConfigured && (
          <p className="mb-4 rounded-xl border border-amber-400/50 bg-amber-400/10 px-3 py-2 text-[0.733rem] text-amber-800 dark:text-amber-200">
            {L(
              "Supabase belum dikonfigurasi: isi NEXT_PUBLIC_SUPABASE_URL dan NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY di .env, lalu restart npm run dev.",
              "Supabase is not configured: set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY in .env, then restart npm run dev.",
            )}
          </p>
        )}

        <form onSubmit={submit} className="flex flex-col gap-4">
          <Field label="Email">
            <input
              type="email"
              autoComplete="username"
              required
              autoFocus
              className={inputCls}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="nama@mra.co.id"
            />
          </Field>
          <Field label="Password">
            <div className="relative">
              <input
                type={show ? "text" : "password"}
                autoComplete="current-password"
                required
                className={`${inputCls} pr-16`}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
              <button
                type="button"
                onClick={() => setShow((s) => !s)}
                className="absolute inset-y-0 right-2 my-auto h-7 rounded-md px-2 text-[0.733rem] font-semibold text-muted hover:text-ink"
              >
                {show ? L("Sembunyikan", "Hide") : L("Lihat", "Show")}
              </button>
            </div>
          </Field>
          {error && (
            <p role="alert" className="fade-in rounded-lg bg-red-500/10 px-3 py-2 text-[0.8rem] font-semibold text-red-600 dark:text-red-400">
              {error}
            </p>
          )}
          <Button type="submit" variant="primary" className="mt-1 h-10" disabled={busy || !supabaseConfigured || !email.trim() || !password}>
            <Icon.Lock />
            {busy ? L("Memeriksa…", "Checking…") : L("Masuk", "Sign in")}
          </Button>
        </form>
        <p className="mt-5 text-center text-[0.667rem] text-faint">
          {L("Lupa password atau perlu akun? Hubungi admin tim.", "Forgot your password or need an account? Contact your team's admin.")}
        </p>
      </div>
    </div>
  );
}
