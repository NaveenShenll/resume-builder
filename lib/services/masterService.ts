"use client";

/* ============================================================
   Master-data access. Every Supabase call for employees, clients,
   skills, project/summary libraries, responsibility banks and
   templates lives here — components never query directly.
   ============================================================ */

import { supabaseBrowser } from "@/lib/supabase/client";
import type {
  ClientRow,
  EmployeeRow,
  ProjectMasterRow,
  ResponsibilityGroupRow,
  ResumeTemplateRow,
  SkillRow,
  SummaryMasterRow,
} from "@/lib/supabase/rows";
import type {
  Client,
  Employee,
  ProjectMaster,
  ResponsibilityGroup,
  ResumeTemplate,
  Skill,
  SummaryMaster,
} from "@/lib/types";
import {
  clientToRow,
  projectMasterToRow,
  responsibilityGroupToRow,
  skillToRow,
  summaryMasterToRow,
  templateToRow,
  toClient,
  toEmployee,
  toProjectMaster,
  toResponsibilityGroup,
  toSkill,
  toSummaryMaster,
  toTemplate,
} from "./mappers";
import { unwrap } from "./errors";

export const TEMPLATE_BUCKET = "resume-templates";

export interface MasterData {
  employees: Employee[];
  clients: Client[];
  skills: Skill[];
  projects: ProjectMaster[];
  summaries: SummaryMaster[];
  responsibilityGroups: ResponsibilityGroup[];
  templates: ResumeTemplate[];
}

/** One parallel round trip for everything the shell needs on load. */
export async function loadMasters(): Promise<MasterData> {
  const db = supabaseBrowser();
  const [employees, clients, skills, projects, summaries, groups, templates] = await Promise.all([
    db.from("employees").select("*").order("name"),
    db.from("clients").select("*").order("name"),
    db.from("skills").select("*").order("created_at"),
    db.from("project_masters").select("*").order("title"),
    db.from("summary_masters").select("*").order("label"),
    db.from("responsibility_groups").select("*").order("title"),
    db.from("resume_templates").select("*").order("created_at"),
  ]);

  return {
    employees: (unwrap(employees, "Load employees") as EmployeeRow[]).map(toEmployee),
    clients: (unwrap(clients, "Load clients") as ClientRow[]).map(toClient),
    skills: (unwrap(skills, "Load skills") as SkillRow[]).map(toSkill),
    projects: (unwrap(projects, "Load projects") as ProjectMasterRow[]).map(toProjectMaster),
    summaries: (unwrap(summaries, "Load summaries") as SummaryMasterRow[]).map(toSummaryMaster),
    responsibilityGroups: (
      unwrap(groups, "Load responsibility groups") as ResponsibilityGroupRow[]
    ).map(toResponsibilityGroup),
    templates: (unwrap(templates, "Load templates") as ResumeTemplateRow[]).map(toTemplate),
  };
}

/* ---------------- writes ---------------- */

export async function upsertSkill(skill: Skill): Promise<void> {
  const db = supabaseBrowser();
  unwrap(await db.from("skills").upsert(skillToRow(skill)).select("id"), "Save skill");
}

export async function deleteSkillRow(id: string): Promise<void> {
  const db = supabaseBrowser();
  const { error } = await db.from("skills").delete().eq("id", id);
  if (error) throw error;
}

export async function upsertProjectMaster(project: ProjectMaster): Promise<void> {
  const db = supabaseBrowser();
  unwrap(
    await db.from("project_masters").upsert(projectMasterToRow(project)).select("id"),
    "Save project",
  );
}

export async function deleteProjectMasterRow(id: string): Promise<void> {
  const db = supabaseBrowser();
  const { error } = await db.from("project_masters").delete().eq("id", id);
  if (error) throw error;
}

export async function upsertSummaryMaster(summary: SummaryMaster): Promise<void> {
  const db = supabaseBrowser();
  unwrap(
    await db.from("summary_masters").upsert(summaryMasterToRow(summary)).select("id"),
    "Save summary",
  );
}

export async function upsertResponsibilityGroup(group: ResponsibilityGroup): Promise<void> {
  const db = supabaseBrowser();
  unwrap(
    await db.from("responsibility_groups").upsert(responsibilityGroupToRow(group)).select("id"),
    "Save responsibility group",
  );
}

export async function deleteResponsibilityGroupRow(id: string): Promise<void> {
  const db = supabaseBrowser();
  const { error } = await db.from("responsibility_groups").delete().eq("id", id);
  if (error) throw error;
}

export async function upsertClient(client: Client): Promise<void> {
  const db = supabaseBrowser();
  unwrap(await db.from("clients").upsert(clientToRow(client)).select("id"), "Save client");
}

/* ---------------- templates (row + optional file) ---------------- */

/** Uploads the source DOCX to Storage. Returns the object path, or null
    when there is no file to store. Storage failures must not lose the
    template row, so the caller treats this as best-effort. */
export async function uploadTemplateFile(
  templateId: string,
  file: File | null,
): Promise<string | null> {
  if (!file) return null;
  const db = supabaseBrowser();
  const safeName = file.name.replace(/[^\w.\-]+/g, "_");
  const path = `${templateId}/${safeName}`;
  const { error } = await db.storage.from(TEMPLATE_BUCKET).upload(path, file, {
    upsert: true,
    contentType: file.type || undefined,
  });
  if (error) throw error;
  return path;
}

/** Writes the new template plus the status/supersession changes it causes.
    Sequential on purpose: the new row must exist before another row can
    point at it via superseded_by. */
export async function saveTemplateSet(input: {
  created: ResumeTemplate;
  storagePath: string | null;
  /** Every other template, with its status/supersededBy already updated. */
  others: ResumeTemplate[];
}): Promise<void> {
  const db = supabaseBrowser();
  unwrap(
    await db
      .from("resume_templates")
      .upsert(templateToRow(input.created, input.storagePath))
      .select("id"),
    "Save template",
  );
  if (input.others.length > 0) {
    const rows: ResumeTemplateRow[] = input.others.map((t) => templateToRow(t, null));
    // Only the mutable fields — never clobber a stored file path.
    for (const row of rows) {
      const { error } = await db
        .from("resume_templates")
        .update({ status: row.status, superseded_by: row.superseded_by })
        .eq("id", row.id);
      if (error) throw error;
    }
  }
}

/** Activating a template deactivates every other one. */
export async function setActiveTemplate(id: string): Promise<void> {
  const db = supabaseBrowser();
  const deactivate = await db
    .from("resume_templates")
    .update({ status: "Inactive" })
    .neq("id", id);
  if (deactivate.error) throw deactivate.error;
  const activate = await db.from("resume_templates").update({ status: "Active" }).eq("id", id);
  if (activate.error) throw activate.error;
}
