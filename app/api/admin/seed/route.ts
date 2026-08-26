import { NextResponse } from "next/server";
import { createInitialState } from "@/lib/seed";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { supabaseServer } from "@/lib/supabase/server";
import {
  clientToRow,
  employeeToRow,
  projectMasterToRow,
  responsibilityGroupToRow,
  resumeToPayload,
  skillToRow,
  summaryMasterToRow,
  templateToRow,
} from "@/lib/services/mappers";

/* ============================================================
   POST /api/admin/seed

   Loads the starter dataset into Postgres. Runs SERVER-SIDE with
   the service-role key, because the tables are empty before anyone
   has a session and RLS would (correctly) refuse the write.

   First-run only. Everything is upserted by primary key, so re-running
   it would restore the sample wording over later edits — the route
   refuses once the database has content (override with ?force=1).

   The data itself is the same lib/seed.ts the prototype already
   shipped with — the sample set is not duplicated as SQL, so it
   cannot drift out of step with the app.
   ============================================================ */

export async function POST(request: Request) {
  // The middleware already blocks anonymous callers; check again here so the
  // service-role key is never usable by an unauthenticated request.
  try {
    const auth = await supabaseServer();
    const {
      data: { user },
    } = await auth.auth.getUser();
    if (!user) {
      return NextResponse.json({ error: "Sign in before seeding." }, { status: 401 });
    }
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Auth check failed." },
      { status: 500 },
    );
  }

  let db;
  try {
    db = supabaseAdmin();
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Admin client unavailable." },
      { status: 500 },
    );
  }

  // Seeding upserts by primary key, which would silently restore the sample
  // wording over any edit the team has made to a seeded record. It is a
  // first-run action only: refuse once the database has content, unless the
  // caller explicitly asks to overwrite.
  const force = new URL(request.url).searchParams.get("force") === "1";
  if (!force) {
    const existing = await db.from("resume_templates").select("id").limit(1);
    if (existing.error) {
      return NextResponse.json({ error: existing.error.message }, { status: 500 });
    }
    if ((existing.data ?? []).length > 0) {
      return NextResponse.json(
        {
          error:
            "The database already has data. Seeding again would overwrite edits to the " +
            "sample records. Call with ?force=1 if that is really what you want.",
        },
        { status: 409 },
      );
    }
  }

  const seed = createInitialState();

  try {
    // 1. Independent master tables.
    const masters = await Promise.all([
      db.from("employees").upsert(seed.employees.map(employeeToRow)),
      db.from("clients").upsert(seed.clients.map(clientToRow)),
      db.from("skills").upsert(seed.skills.map(skillToRow)),
      db.from("project_masters").upsert(seed.projects.map(projectMasterToRow)),
      db.from("summary_masters").upsert(seed.summaries.map(summaryMasterToRow)),
      db
        .from("responsibility_groups")
        .upsert(seed.responsibilityGroups.map(responsibilityGroupToRow)),
    ]);
    for (const result of masters) if (result.error) throw result.error;

    // 2. Templates. superseded_by points at a LATER version, so the rows go in
    //    without it first and the links are set once they all exist.
    const templateRows = seed.templates.map((t) => templateToRow(t));
    const inserted = await db
      .from("resume_templates")
      .upsert(templateRows.map((r) => ({ ...r, superseded_by: null })));
    if (inserted.error) throw inserted.error;

    for (const row of templateRows.filter((r) => r.superseded_by)) {
      const linked = await db
        .from("resume_templates")
        .update({ superseded_by: row.superseded_by })
        .eq("id", row.id);
      if (linked.error) throw linked.error;
    }

    // 3. Resumes, through the same transactional function the app uses.
    for (const resume of seed.resumes) {
      const { error } = await db.rpc("save_resume", { payload: resumeToPayload(resume) });
      if (error) throw error;
    }

    return NextResponse.json({
      ok: true,
      inserted: {
        employees: seed.employees.length,
        clients: seed.clients.length,
        skills: seed.skills.length,
        projects: seed.projects.length,
        summaries: seed.summaries.length,
        "responsibility groups": seed.responsibilityGroups.length,
        templates: seed.templates.length,
        resumes: seed.resumes.length,
      },
    });
  } catch (error) {
    const message =
      typeof error === "object" && error && "message" in error
        ? String((error as { message: unknown }).message)
        : String(error);
    console.error("[seed] failed:", error);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
