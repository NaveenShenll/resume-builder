"use client";

import { createBrowserClient } from "@supabase/ssr";
import type { SupabaseClient } from "@supabase/supabase-js";
import { SUPABASE_PUBLIC_KEY, SUPABASE_URL, assertSupabaseConfigured } from "./env";

/* ============================================================
   Browser Supabase client.

   One instance per tab — @supabase/ssr keeps the session in
   cookies so the middleware and any server component see the
   same signed-in user.
   ============================================================ */

let browserClient: SupabaseClient | null = null;

export function supabaseBrowser(): SupabaseClient {
  assertSupabaseConfigured();
  browserClient ??= createBrowserClient(SUPABASE_URL, SUPABASE_PUBLIC_KEY);
  return browserClient;
}
