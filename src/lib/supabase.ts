import { createClient } from "@supabase/supabase-js";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
// Accept the newer "publishable" key name as well as the legacy anon key.
const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

export const supabaseConfigured = Boolean(url && key);

// Browser-side client. No auth yet: RLS policies in supabase/migrations/ allow anon access.
export const supabase = createClient(
  url ?? "http://localhost:54321",
  key ?? "missing-key",
);
