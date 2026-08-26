"use client";

/* ============================================================
   Resume data access.

   Reads pull the whole document in one nested select. Writes go
   through the save_resume() function so a resume and its five
   ordered child collections move as one transaction.
   ============================================================ */

import { supabaseBrowser } from "@/lib/supabase/client";
import { RESUME_SELECT, type ResumeRow } from "@/lib/supabase/rows";
import type { ID, Resume } from "@/lib/types";
import { resumeToPayload, toResume } from "./mappers";
import { unwrap } from "./errors";

/** Every resume, newest first — the list screen filters and sorts in memory,
    and the masters screens count usage across all of them. */
export async function listResumes(): Promise<Resume[]> {
  const db = supabaseBrowser();
  const result = await db
    .from("resumes")
    .select(RESUME_SELECT)
    .order("created_at", { ascending: false });
  const rows = unwrap(result, "Load resumes") as unknown as ResumeRow[];
  return rows.map(toResume);
}

/** One resume with its children. Returns null when the id does not exist —
    including the case where RLS hides it, which the UI reports the same way. */
export async function getResumeById(id: ID): Promise<Resume | null> {
  const db = supabaseBrowser();
  const { data, error } = await db.from("resumes").select(RESUME_SELECT).eq("id", id).maybeSingle();
  if (error) {
    console.error("[supabase] Load resume:", error);
    throw error;
  }
  return data ? toResume(data as unknown as ResumeRow) : null;
}

/** Atomic create-or-update. Returns the resume as the database now holds it
    (server timestamps included), so the editor shows the real saved state. */
export async function saveResumeRecord(resume: Resume): Promise<Resume> {
  const db = supabaseBrowser();
  const { data, error } = await db.rpc("save_resume", { payload: resumeToPayload(resume) });
  if (error) {
    console.error("[supabase] Save resume:", error);
    throw error;
  }
  const row = (Array.isArray(data) ? data[0] : data) as ResumeRow | null;
  // The function returns the parent row only; the children we just wrote are
  // exactly what is in hand, so reuse them instead of a second round trip.
  return row ? { ...resume, createdAt: row.created_at, updatedAt: row.updated_at } : resume;
}

export async function deleteResumeRecord(id: ID): Promise<void> {
  const db = supabaseBrowser();
  const { error } = await db.from("resumes").delete().eq("id", id);
  if (error) {
    console.error("[supabase] Delete resume:", error);
    throw error;
  }
}
