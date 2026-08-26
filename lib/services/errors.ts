/* ============================================================
   Turns Supabase / Postgres failures into something a recruiter can
   act on, and keeps the technical detail in the console for us.
   Nothing in this app swallows a database error silently.
   ============================================================ */

export interface DataError {
  /** Shown as the toast title. */
  title: string;
  /** Shown as the toast detail. */
  detail: string;
  /** True when the user needs to sign in again. */
  authExpired: boolean;
  /** True when retrying the same call is likely to succeed. */
  transient: boolean;
}

interface PgLike {
  code?: string;
  message?: string;
  details?: string | null;
  hint?: string | null;
  status?: number;
}

export function describeError(error: unknown, action: string): DataError {
  const e = (error ?? {}) as PgLike;
  const code = e.code ?? "";
  const message = e.message ?? String(error ?? "Unknown error");

  // Offline / DNS / CORS — no response ever arrived.
  if (error instanceof TypeError || /fetch failed|Failed to fetch|NetworkError/i.test(message)) {
    return {
      title: `${action} failed — no connection`,
      detail: "The database could not be reached. Check your connection and try again.",
      authExpired: false,
      transient: true,
    };
  }

  switch (code) {
    case "42501": // insufficient_privilege — RLS rejected the statement
    case "PGRST301": // JWT expired
      return {
        title: "Session expired",
        detail: "Sign in again to continue — your changes were not saved.",
        authExpired: true,
        transient: false,
      };
    case "23505": // unique_violation
      return {
        title: `${action} failed — duplicate`,
        detail: "A record with those details already exists.",
        authExpired: false,
        transient: false,
      };
    case "23503": // foreign_key_violation
      return {
        title: `${action} failed — still in use`,
        detail:
          "Another record points at this one. Remove the references first, or delete the resume that uses it.",
        authExpired: false,
        transient: false,
      };
    case "23514": // check_violation
      return {
        title: `${action} failed — invalid value`,
        detail: "One of the values is outside the range the database accepts.",
        authExpired: false,
        transient: false,
      };
    case "PGRST116": // no rows where exactly one expected
      return {
        title: `${action} failed — not found`,
        detail: "That record no longer exists. It may have been deleted by someone else.",
        authExpired: false,
        transient: false,
      };
    case "42P01": // undefined_table
      return {
        title: "Database not set up",
        detail: "The tables are missing. Apply the migrations in supabase/migrations first.",
        authExpired: false,
        transient: false,
      };
    // The token's issued-at is ahead of the API's clock. Caused by clock skew
    // between this machine and Supabase, and it clears itself within seconds.
    case "PGRST303":
      return {
        title: `${action} — clock out of step`,
        detail:
          "This computer's clock is ahead of the server, so the session token was rejected. Retrying.",
        authExpired: false,
        transient: true,
      };
    default:
      return {
        title: `${action} failed`,
        detail: message,
        authExpired: false,
        // 5xx from the gateway is worth one more try; anything else is not.
        transient: typeof e.status === "number" && e.status >= 500,
      };
  }
}

/** Throws on a Supabase error, after logging the raw detail. */
export function unwrap<T>(
  result: { data: T | null; error: unknown },
  action: string,
): T {
  if (result.error) {
    console.error(`[supabase] ${action}:`, result.error);
    throw result.error;
  }
  return result.data as T;
}
