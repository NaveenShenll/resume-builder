/* ============================================================
   Domain model.
   MASTER data is reusable and shared. RESUME data is a
   client-specific copy. The two never share object identity —
   every master -> resume transfer goes through a clone.
   ============================================================ */

export type ID = string;

export type ResumeStatus = "Draft" | "Ready" | "Submitted" | "Archived";
export type TemplateStatus = "Active" | "Inactive";
export type SectionKey =
  | "employee"
  | "summary"
  | "skills"
  | "experience"
  | "projects"
  | "education"
  | "certifications";

/* ---------------- Master records ---------------- */

export interface Employee {
  id: ID;
  code: string;
  name: string;
  designation: string;
  qualification: string;
  totalExperienceYears: number;
  totalExperienceMonths: number;
  email: string;
  location: string;
  education: string;
  certifications: string[];
  defaultSkillIds: ID[];
  defaultProjectIds: ID[];
}

export interface Client {
  id: ID;
  name: string;
  industry: string;
}

export interface Skill {
  id: ID;
  name: string;
  /** Skill category — doubles as the grouping label on the resume. */
  category: string;
  description: string;
  status: "Active" | "Inactive";
  createdAt: string;
}

export interface ProjectMaster {
  id: ID;
  title: string;
  client: string;
  domain: string;
  description: string;
  technologies: string[];
  database: string;
  responsibilities: string[];
}

export interface SummaryMaster {
  id: ID;
  /** Short label shown in the search list. */
  label: string;
  role: string;
  /** Bullet points that make up this summary block. */
  bullets: string[];
}

export interface ResponsibilityGroup {
  id: ID;
  /** Role title e.g. "Frontend Developer", "Backend Developer" */
  title: string;
  responsibilities: string[];
}

export interface ResumeTemplate {
  id: ID;
  name: string;
  version: number;
  status: TemplateStatus;
  /** Drives both the on-screen preview and the generated document. */
  layout: "corporate-table" | "modern-clean";
  fileName: string;
  fileSize: number;
  uploadedBy: string;
  createdAt: string;
  updatedAt: string;
  /** Superseded versions are kept so old resumes stay reproducible. */
  supersededBy?: ID;
}

/* ---------------- Resume (client-specific) ---------------- */

export interface ResumeSkillGroup {
  id: ID;
  category: string;
  /** Names, not master ids — so master renames never rewrite history. */
  skills: string[];
}

export interface ResumeSummaryBlock {
  id: ID;
  /** Where it came from, for provenance only. Never written back. */
  sourceId: ID | null;
  text: string;
}

export interface ResumeResponsibility {
  id: ID;
  text: string;
}

export interface ResumeProject {
  id: ID;
  sourceId: ID | null;
  title: string;
  role: string;
  technologies: string[];
  database: string;
  description: string;
  responsibilities: ResumeResponsibility[];
}

export interface ResumeExperienceEntry {
  id: ID;
  company: string;
  role: string;
  period: string;
  location: string;
}

export interface ResumeSection {
  key: SectionKey;
  label: string;
  visible: boolean;
}

export interface Resume {
  id: ID;
  employeeId: ID;
  clientId: ID;
  /** Snapshot of the employee at creation time — master edits must not leak in. */
  employeeName: string;
  employeeCode: string;
  qualification: string;
  designation: string;
  experienceYears: number;
  experienceMonths: number;
  /** What the Experience row actually prints, e.g. "8+ Years". Empty means
      "derive it from years and months". The numbers stay authoritative for
      the list page's experience-band filter either way. */
  experienceLabel: string;
  status: ResumeStatus;
  submissionDate: string | null;
  templateId: ID;
  templateVersion: number;
  summaryBlocks: ResumeSummaryBlock[];
  skillGroups: ResumeSkillGroup[];
  experience: ResumeExperienceEntry[];
  projects: ResumeProject[];
  education: string;
  certifications: string[];
  sections: ResumeSection[];
  createdAt: string;
  updatedAt: string;
}

/* ---------------- Store ---------------- */

export interface Toast {
  id: ID;
  tone: "success" | "danger" | "info";
  title: string;
  detail?: string;
}

export interface StoreState {
  employees: Employee[];
  clients: Client[];
  skills: Skill[];
  projects: ProjectMaster[];
  summaries: SummaryMaster[];
  responsibilityGroups: ResponsibilityGroup[];
  templates: ResumeTemplate[];
  resumes: Resume[];
  toasts: Toast[];
}

export const SECTION_LABELS: Record<SectionKey, string> = {
  employee: "Employee Information",
  summary: "Professional Summary",
  skills: "Skills",
  experience: "Experience",
  projects: "Projects",
  education: "Education",
  certifications: "Certifications",
};

/* Order and default visibility mirror the approved company template
   (Madhavan Senior Java Developer, 19 Aug 2026): identity rows, Skill Set,
   Professional Summary, then the projects. Employment history, education and
   certifications are supported but off by default, because that template has
   no rows for them — turn them on from Arrange sections when a client's
   format wants them. */
export const DEFAULT_SECTIONS: ResumeSection[] = [
  { key: "employee", label: SECTION_LABELS.employee, visible: true },
  { key: "skills", label: SECTION_LABELS.skills, visible: true },
  { key: "summary", label: SECTION_LABELS.summary, visible: true },
  { key: "projects", label: SECTION_LABELS.projects, visible: true },
  { key: "experience", label: SECTION_LABELS.experience, visible: false },
  { key: "education", label: SECTION_LABELS.education, visible: false },
  { key: "certifications", label: SECTION_LABELS.certifications, visible: false },
];

/** Categories offered when creating a skill.

    A resume stores its own category strings, so a recruiter is never locked
    to this list — it is the vocabulary on offer. The order below is the union
    of the two approved documents: the categories used in the company Java
    template (Programming Languages … Development Practices) followed by the
    web-stack categories used in the reference profile. */
export const SKILL_CATEGORIES = [
  "Programming Languages",
  "Frameworks & Architecture",
  "Scripting Languages",
  "Markup & Data Formats",
  "Databases",
  "Version Control",
  "Development IDEs",
  "Web/Application Servers",
  "API & Integration",
  "Payment Integration",
  "Cloud & Services",
  "Project Management",
  "AI-Assisted Development",
  "Development Practices",
  "Web Frameworks",
  "Frontend Development",
  "Backend Development",
  "Queueing System",
  "Task Queues & Background Jobs",
  "Cloud Platforms",
  "Containerization & Orchestration",
  "CI/CD & DevOps",
  "Testing",
  "Tools & Practices",
] as const;
