import { createClient } from "@supabase/supabase-js";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
// Accept the newer "publishable" key name as well as the legacy anon key.
const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

export const supabaseConfigured = Boolean(url && key);

// Browser-side client. Users sign in with email + password (Supabase Auth); the session is kept in
// localStorage and refreshed automatically, so it survives visits. RLS (migration 004) only lets a
// signed-in admin (a row in public.profiles) read or write data; the anon role gets nothing.
export const supabase = createClient(url ?? "http://localhost:54321", key ?? "missing-key", {
  auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false },
});
