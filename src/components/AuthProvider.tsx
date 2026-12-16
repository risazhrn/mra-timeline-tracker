"use client";

import { createContext, Fragment, useContext, useEffect, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import type { Session } from "@supabase/supabase-js";
import { supabase, supabaseConfigured } from "@/lib/supabase";
import { usePrefs } from "@/lib/prefs";
import { L, setActiveLang } from "@/lib/i18n";
import { toast, ToastHost } from "./Toast";
import { ConfirmHost, Loading } from "./ui";

interface AuthCtx {
  /** false until the stored session has been read */
  ready: boolean;
  session: Session | null;
  /** profiles.name of the signed-in user, falling back to the email */
  displayName: string;
  email: string;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthCtx | null>(null);

export function useAuth(): AuthCtx {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside <AuthProvider>");
  return ctx;
}

/**
 * Root client provider (mounted by the root layout, so the login page has it too):
 * the Supabase Auth session (persisted in localStorage by supabase-js, refreshed automatically),
 * the UI language, and the toast and confirm hosts.
 */
export function AuthProvider({ children }: { children: ReactNode }) {
  const [auth, setAuth] = useState<{ ready: boolean; session: Session | null }>({ ready: !supabaseConfigured, session: null });
  const [profile, setProfile] = useState<{ id: string; name: string | null } | null>(null);
  const prefs = usePrefs();
  const userId = auth.session?.user.id ?? null;

  useEffect(() => {
    if (!supabaseConfigured) return;
    let cancelled = false;
    supabase.auth.getSession().then(({ data }) => {
      if (!cancelled) setAuth({ ready: true, session: data.session });
    });
    const { data } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!cancelled) setAuth({ ready: true, session });
    });
    return () => {
      cancelled = true;
      data.subscription.unsubscribe();
    };
  }, []);

  // The display name lives in public.profiles (readable for one's own row only).
  useEffect(() => {
    if (!userId) return;
    let cancelled = false;
    supabase
      .from("profiles")
      .select("name")
      .eq("id", userId)
      .maybeSingle()
      .then(({ data, error }) => {
        if (cancelled) return;
        // Signed in but not an admin (no profile row): end the session. The login page shows its own message.
        if (!error && !data) {
          void supabase.auth.signOut();
          if (window.location.pathname !== "/login")
            toast({ message: L("Akun ini belum terdaftar sebagai admin.", "This account is not registered as an admin."), tone: "error", key: "auth" });
          return;
        }
        setProfile({ id: userId, name: (data as { name: string | null } | null)?.name ?? null });
      });
    return () => {
      cancelled = true;
    };
  }, [userId]);

  const email = auth.session?.user.email ?? "";
  const ctx: AuthCtx = {
    ...auth,
    email,
    displayName: (profile?.id === userId && profile?.name) || email,
    signOut: async () => {
      await supabase.auth.signOut();
      toast({ message: L("Kamu sudah keluar", "You are signed out"), tone: "info", key: "auth" });
    },
  };

  setActiveLang(prefs.lang);
  return (
    <AuthContext.Provider value={ctx}>
      {/* Remount everything when the language changes, so every L() call renders again. */}
      <Fragment key={prefs.lang}>
        {children}
        <ConfirmHost />
        <ToastHost />
      </Fragment>
    </AuthContext.Provider>
  );
}

/**
 * Login guard for the app pages (the (app) route group). Without a session it sends the user to
 * /login?next=<current path>.
 *
 * The pages are always rendered (Next 16 validates instant navigation and flags a segment that is
 * dropped from rendering), but stay hidden behind a skeleton until a session is known. They hold no
 * data then: DataProvider fetches only with a session, and the subtree is keyed by the user so a new
 * sign-in starts from fresh data. Hiding is cosmetic; the real protection is RLS (migration 004).
 */
export function AuthGate({ children }: { children: ReactNode }) {
  const { ready, session } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (!ready || session) return;
    const next = window.location.pathname + window.location.search;
    router.replace(next === "/" ? "/login" : `/login?next=${encodeURIComponent(next)}`);
  }, [ready, session, router]);

  const signedIn = ready && !!session;
  return (
    <>
      {!signedIn && (
        <div className="mx-auto flex min-h-screen w-full max-w-3xl flex-col justify-center gap-4 p-6">
          <Loading />
        </div>
      )}
      <div className={signedIn ? "contents" : "hidden"} aria-hidden={!signedIn}>
        <Fragment key={session?.user.id ?? "anon"}>{children}</Fragment>
      </div>
    </>
  );
}
