/* ============================================================
   Database row shapes.

   Hand-written to mirror supabase/migrations exactly. Postgres is
   snake_case, the domain model in lib/types.ts is camelCase — the
   translation happens in lib/services/mappers.ts and nowhere else.
   ============================================================ */

export interface EmployeeRow {
  id: string;
  code: string;
  name: string;
  designation: string;
  qualification: string;
  total_experience_years: number;
  total_experience_months: number;
  email: string;
  location: string;
  education: string;
  certifications: string[];
  default_skill_ids: string[];
  default_project_ids: string[];
}

export interface ClientRow {
  id: string;
  name: string;
  industry: string;
}

export interface SkillRow {
  id: string;
  name: string;
  category: string;
  description: string;
  status: "Active" | "Inactive";
  created_at: string;
}

export interface ProjectMasterRow {
  id: string;
  title: string;
  client: string;
  domain: string;
  description: string;
  technologies: string[];
  database_name: string;
  responsibilities: string[];
}

export interface SummaryMasterRow {
  id: string;
  label: string;
  role: string;
  bullets: string[];
}

export interface ResponsibilityGroupRow {
  id: string;
  title: string;
  responsibilities: string[];
}

export interface ResumeTemplateRow {
  id: string;
  name: string;
  version: number;
  status: "Active" | "Inactive";
  layout: "corporate-table" | "modern-clean";
  file_name: string;
  file_size: number;
  storage_path: string | null;
  uploaded_by: string;
  superseded_by: string | null;
  created_at: string;
  updated_at: string;
}

export interface ResumeSummaryBlockRow {
  id: string;
  resume_id: string;
  position: number;
  source_id: string | null;
  text: string;
}

export interface ResumeSkillGroupRow {
  id: string;
  resume_id: string;
  position: number;
  category: string;
  skills: string[];
}

export interface ResumeExperienceRow {
  id: string;
  resume_id: string;
  position: number;
  company: string;
  role: string;
  period: string;
  location: string;
}

export interface ResumeProjectResponsibilityRow {
  id: string;
  project_id: string;
  resume_id: string;
  position: number;
  text: string;
}

export interface ResumeProjectRow {
  id: string;
  resume_id: string;
  position: number;
  source_id: string | null;
  title: string;
  role: string;
  technologies: string[];
  database_name: string;
  description: string;
  resume_project_responsibilities?: ResumeProjectResponsibilityRow[];
}

export interface ResumeRow {
  id: string;
  employee_id: string;
  client_id: string;
  template_id: string;
  template_version: number;
  employee_name: string;
  employee_code: string;
  qualification: string;
  designation: string;
  experience_years: number;
  experience_months: number;
  experience_label: string;
  status: "Draft" | "Ready" | "Submitted" | "Archived";
  submission_date: string | null;
  education: string;
  certifications: string[];
  sections: unknown;
  created_by: string | null;
  created_at: string;
  updated_at: string;
  /* Present when the resume is fetched with its children. */
  resume_summary_blocks?: ResumeSummaryBlockRow[];
  resume_skill_groups?: ResumeSkillGroupRow[];
  resume_experience?: ResumeExperienceRow[];
  resume_projects?: ResumeProjectRow[];
}

/** The nested select used everywhere a whole resume is needed. */
export const RESUME_SELECT = `
  *,
  resume_summary_blocks ( * ),
  resume_skill_groups ( * ),
  resume_experience ( * ),
  resume_projects ( *, resume_project_responsibilities ( * ) )
` as const;
