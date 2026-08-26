"use client";

import { useEffect, useState } from "react";
import { supabaseBrowser } from "./client";
import { isSupabaseConfigured } from "./env";

export interface SessionUser {
  id: string;
  email: string;
  /** From user_metadata, set when the account was provisioned. */
  name: string;
  role: string;
}

/* ============================================================
   The signed-in user, kept in sync with the auth cookie. Used by
   the top bar so the account button shows a real person instead
   of a placeholder.
   ============================================================ */

export function useSessionUser(): { user: SessionUser | null; loading: boolean } {
  const [user, setUser] = useState<SessionUser | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!isSupabaseConfigured) {
      setLoading(false);
      return;
    }
    const db = supabaseBrowser();
    let active = true;

    db.auth
      .getUser()
      .then(({ data }) => {
        if (!active) return;
        setUser(data.user ? toSessionUser(data.user) : null);
        setLoading(false);
      })
      .catch(() => {
        if (active) setLoading(false);
      });

    const { data: sub } = db.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user ? toSessionUser(session.user) : null);
    });

    return () => {
      active = false;
      sub.subscription.unsubscribe();
    };
  }, []);

  return { user, loading };
}

/** Falls back to the local part of the address when no name was recorded. */
function toSessionUser(user: {
  id: string;
  email?: string;
  user_metadata?: Record<string, unknown> | null;
}): SessionUser {
  const meta = user.user_metadata ?? {};
  const email = user.email ?? "";
  const name = typeof meta.name === "string" && meta.name.trim() ? meta.name : email.split("@")[0];
  const role = typeof meta.role === "string" ? meta.role : "";
  return { id: user.id, email, name: name || "Signed in", role };
}
