/* ============================================================
   Row <-> domain translation. The ONLY place snake_case exists
   alongside camelCase, so no component ever sees a database shape.
   ============================================================ */

import type {
  Client,
  Employee,
  ProjectMaster,
  ResponsibilityGroup,
  Resume,
  ResumeSection,
  ResumeTemplate,
  Skill,
  SummaryMaster,
} from "@/lib/types";
import { DEFAULT_SECTIONS, SECTION_LABELS } from "@/lib/types";
import type {
  ClientRow,
  EmployeeRow,
  ProjectMasterRow,
  ResponsibilityGroupRow,
  ResumeRow,
  ResumeTemplateRow,
  SkillRow,
  SummaryMasterRow,
} from "@/lib/supabase/rows";

const list = <T>(v: T[] | null | undefined): T[] => (Array.isArray(v) ? v : []);
const byPosition = <T extends { position: number }>(rows: T[]): T[] =>
  rows.slice().sort((a, b) => a.position - b.position);

/* ---------------- masters: row -> domain ---------------- */

export const toEmployee = (r: EmployeeRow): Employee => ({
  id: r.id,
  code: r.code,
  name: r.name,
  designation: r.designation,
  qualification: r.qualification,
  totalExperienceYears: r.total_experience_years,
  totalExperienceMonths: r.total_experience_months,
  email: r.email,
  location: r.location,
  education: r.education,
  certifications: list(r.certifications),
  defaultSkillIds: list(r.default_skill_ids),
  defaultProjectIds: list(r.default_project_ids),
});

export const toClient = (r: ClientRow): Client => ({
  id: r.id,
  name: r.name,
  industry: r.industry,
});

export const toSkill = (r: SkillRow): Skill => ({
  id: r.id,
  name: r.name,
  category: r.category,
  description: r.description,
  status: r.status,
  createdAt: r.created_at,
});

export const toProjectMaster = (r: ProjectMasterRow): ProjectMaster => ({
  id: r.id,
  title: r.title,
  client: r.client,
  domain: r.domain,
  description: r.description,
  technologies: list(r.technologies),
  database: r.database_name,
  responsibilities: list(r.responsibilities),
});

export const toSummaryMaster = (r: SummaryMasterRow): SummaryMaster => ({
  id: r.id,
  label: r.label,
  role: r.role,
  bullets: list(r.bullets),
});

export const toResponsibilityGroup = (r: ResponsibilityGroupRow): ResponsibilityGroup => ({
  id: r.id,
  title: r.title,
  responsibilities: list(r.responsibilities),
});

export const toTemplate = (r: ResumeTemplateRow): ResumeTemplate => ({
  id: r.id,
  name: r.name,
  version: r.version,
  status: r.status,
  layout: r.layout,
  fileName: r.file_name,
  fileSize: Number(r.file_size ?? 0),
  uploadedBy: r.uploaded_by,
  createdAt: r.created_at,
  updatedAt: r.updated_at,
  ...(r.superseded_by ? { supersededBy: r.superseded_by } : {}),
});

/* ---------------- masters: domain -> row ---------------- */

export const employeeToRow = (e: Employee): EmployeeRow => ({
  id: e.id,
  code: e.code,
  name: e.name,
  designation: e.designation,
  qualification: e.qualification,
  total_experience_years: e.totalExperienceYears,
  total_experience_months: e.totalExperienceMonths,
  email: e.email,
  location: e.location,
  education: e.education,
  certifications: e.certifications,
  default_skill_ids: e.defaultSkillIds,
  default_project_ids: e.defaultProjectIds,
});

export const clientToRow = (c: Client): ClientRow => ({
  id: c.id,
  name: c.name,
  industry: c.industry,
});

export const skillToRow = (s: Skill): SkillRow => ({
  id: s.id,
  name: s.name,
  category: s.category,
  description: s.description,
  status: s.status,
  created_at: s.createdAt,
});

export const projectMasterToRow = (p: ProjectMaster): ProjectMasterRow => ({
  id: p.id,
  title: p.title,
  client: p.client,
  domain: p.domain,
  description: p.description,
  technologies: p.technologies,
  database_name: p.database,
  responsibilities: p.responsibilities,
});

export const summaryMasterToRow = (s: SummaryMaster): SummaryMasterRow => ({
  id: s.id,
  label: s.label,
  role: s.role,
  bullets: s.bullets,
});

export const responsibilityGroupToRow = (g: ResponsibilityGroup): ResponsibilityGroupRow => ({
  id: g.id,
  title: g.title,
  responsibilities: g.responsibilities,
});

export const templateToRow = (
  t: ResumeTemplate,
  storagePath: string | null = null,
): ResumeTemplateRow => ({
  id: t.id,
  name: t.name,
  version: t.version,
  status: t.status,
  layout: t.layout,
  file_name: t.fileName,
  file_size: t.fileSize,
  storage_path: storagePath,
  uploaded_by: t.uploadedBy,
  superseded_by: t.supersededBy ?? null,
  created_at: t.createdAt,
  updated_at: t.updatedAt,
});

/* ---------------- resume ---------------- */

/** Sections are stored as jsonb; repair anything unexpected rather than
    letting a malformed row break the editor. */
function toSections(value: unknown): ResumeSection[] {
  if (!Array.isArray(value)) return DEFAULT_SECTIONS.map((s) => ({ ...s }));
  const parsed = value
    .filter((s): s is Record<string, unknown> => Boolean(s) && typeof s === "object")
    .map((s) => ({
      key: s.key as ResumeSection["key"],
      label: typeof s.label === "string" ? s.label : "",
      visible: Boolean(s.visible),
    }))
    .filter((s) => s.key in SECTION_LABELS)
    .map((s) => ({ ...s, label: s.label || SECTION_LABELS[s.key] }));
  if (parsed.length === 0) return DEFAULT_SECTIONS.map((s) => ({ ...s }));
  // Any section key missing from the row (schema added later) is appended hidden.
  for (const fallback of DEFAULT_SECTIONS) {
    if (!parsed.some((s) => s.key === fallback.key)) parsed.push({ ...fallback, visible: false });
  }
  return parsed;
}

export function toResume(r: ResumeRow): Resume {
  return {
    id: r.id,
    employeeId: r.employee_id,
    clientId: r.client_id,
    employeeName: r.employee_name,
    employeeCode: r.employee_code,
    qualification: r.qualification,
    designation: r.designation,
    experienceYears: r.experience_years,
    experienceMonths: r.experience_months,
    experienceLabel: r.experience_label,
    status: r.status,
    submissionDate: r.submission_date,
    templateId: r.template_id,
    templateVersion: r.template_version,
    summaryBlocks: byPosition(list(r.resume_summary_blocks)).map((b) => ({
      id: b.id,
      sourceId: b.source_id,
      text: b.text,
    })),
    skillGroups: byPosition(list(r.resume_skill_groups)).map((g) => ({
      id: g.id,
      category: g.category,
      skills: list(g.skills),
    })),
    experience: byPosition(list(r.resume_experience)).map((e) => ({
      id: e.id,
      company: e.company,
      role: e.role,
      period: e.period,
      location: e.location,
    })),
    projects: byPosition(list(r.resume_projects)).map((p) => ({
      id: p.id,
      sourceId: p.source_id,
      title: p.title,
      role: p.role,
      technologies: list(p.technologies),
      database: p.database_name,
      description: p.description,
      responsibilities: byPosition(list(p.resume_project_responsibilities)).map((x) => ({
        id: x.id,
        text: x.text,
      })),
    })),
    education: r.education,
    certifications: list(r.certifications),
    sections: toSections(r.sections),
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  };
}

/** The payload shape consumed by the save_resume(jsonb) function.
    Positions are implied by array order — the function assigns them. */
export function resumeToPayload(resume: Resume): Record<string, unknown> {
  return {
    id: resume.id,
    employee_id: resume.employeeId,
    client_id: resume.clientId,
    template_id: resume.templateId,
    template_version: resume.templateVersion,
    employee_name: resume.employeeName,
    employee_code: resume.employeeCode,
    qualification: resume.qualification,
    designation: resume.designation,
    experience_years: resume.experienceYears,
    experience_months: resume.experienceMonths,
    experience_label: resume.experienceLabel,
    status: resume.status,
    submission_date: resume.submissionDate,
    education: resume.education,
    certifications: resume.certifications,
    sections: resume.sections,
    summary_blocks: resume.summaryBlocks.map((b) => ({
      id: b.id,
      source_id: b.sourceId,
      text: b.text,
    })),
    skill_groups: resume.skillGroups.map((g) => ({
      id: g.id,
      category: g.category,
      skills: g.skills,
    })),
    experience: resume.experience.map((e) => ({
      id: e.id,
      company: e.company,
      role: e.role,
      period: e.period,
      location: e.location,
    })),
    projects: resume.projects.map((p) => ({
      id: p.id,
      source_id: p.sourceId,
      title: p.title,
      role: p.role,
      technologies: p.technologies,
      database_name: p.database,
      description: p.description,
      responsibilities: p.responsibilities.map((r) => ({ id: r.id, text: r.text })),
    })),
  };
}
