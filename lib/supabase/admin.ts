import "server-only";

import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { SUPABASE_URL } from "./env";

/* ============================================================
   Service-role client. SERVER ONLY.

   The `server-only` import above makes the build fail if this file
   is ever pulled into a client component, so the secret key can
   never reach the browser bundle.

   Used for one job: seeding the master data, which has to write
   before anyone has signed in and therefore has to bypass RLS.
   ============================================================ */

export function supabaseAdmin(): SupabaseClient {
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY ?? process.env.SUPABASE_SECRET_KEY ?? "";
  if (!SUPABASE_URL || !key) {
    throw new Error(
      "Admin access is not configured. Set SUPABASE_SERVICE_ROLE_KEY in .env.local " +
        "(server-side only — never NEXT_PUBLIC_).",
    );
  }
  return createClient(SUPABASE_URL, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
