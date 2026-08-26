"use client";

import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import type {
  Client,
  ID,
  ProjectMaster,
  ResponsibilityGroup,
  Resume,
  ResumeProject,
  ResumeTemplate,
  Skill,
  StoreState,
  SummaryMaster,
  Toast,
} from "./types";
import { DEFAULT_SECTIONS } from "./types";
import { createInitialState } from "./seed";
import { normalizeKey, toISODate, uid } from "./utils";

/* ============================================================
   In-memory store. Deliberately NOT persisted — a browser
   refresh resets everything back to the seeded baseline.
   ============================================================ */

interface StoreApi extends StoreState {
  /* Resumes */
  getResume: (id: ID) => Resume | undefined;
  createResume: (draft: Partial<Resume> & { employeeId: ID; clientId: ID }) => Resume;
  saveResume: (resume: Resume) => void;
  deleteResume: (id: ID) => void;
  duplicateResume: (id: ID) => Resume | null;

  /* Skills */
  createSkill: (name: string, category: string) => { skill: Skill; created: boolean };
  deleteSkill: (id: ID) => void;
  updateSkill: (id: ID, patch: Partial<Pick<Skill, "name" | "category">>) => void;

  /* Projects */
  createProject: (project: Omit<ProjectMaster, "id">) => ProjectMaster;
  updateProject: (id: ID, patch: Partial<Omit<ProjectMaster, "id">>) => void;
  deleteProject: (id: ID) => void;

  /* Responsibility groups */
  createResponsibilityGroup: (title: string) => ResponsibilityGroup;
  updateResponsibilityGroup: (id: ID, patch: Partial<Omit<ResponsibilityGroup, "id">>) => void;
  deleteResponsibilityGroup: (id: ID) => void;

  /* Others */
  createSummary: (label: string, role: string, bullets: string[]) => SummaryMaster;
  createClient: (name: string, industry: string) => Client;

  /* Templates */
  uploadTemplate: (input: {
    name: string;
    fileName: string;
    fileSize: number;
    layout: ResumeTemplate["layout"];
  }) => ResumeTemplate;
  activateTemplate: (id: ID) => void;
  activeTemplate: () => ResumeTemplate;

  /* Cloning: master -> resume. The only sanctioned crossing point. */
  cloneProjectForResume: (masterId: ID) => ResumeProject | null;

  /* Toasts */
  notify: (tone: Toast["tone"], title: string, detail?: string) => void;
  dismissToast: (id: ID) => void;
}

const StoreContext = createContext<StoreApi | null>(null);

export function StoreProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<StoreState>(createInitialState);
  const toastTimers = useRef<Map<string, ReturnType<typeof setTimeout>>>(new Map());

  const dismissToast = useCallback((id: ID) => {
    const timer = toastTimers.current.get(id);
    if (timer) {
      clearTimeout(timer);
      toastTimers.current.delete(id);
    }
    setState((s) => ({ ...s, toasts: s.toasts.filter((t) => t.id !== id) }));
  }, []);

  const notify = useCallback(
    (tone: Toast["tone"], title: string, detail?: string) => {
      const id = uid("tst");
      setState((s) => ({ ...s, toasts: [...s.toasts, { id, tone, title, detail }] }));
      const timer = setTimeout(() => dismissToast(id), 4000);
      toastTimers.current.set(id, timer);
    },
    [dismissToast],
  );

  const getResume = useCallback(
    (id: ID) => state.resumes.find((r) => r.id === id),
    [state.resumes],
  );

  const activeTemplate = useCallback((): ResumeTemplate => {
    const active = state.templates.find((t) => t.status === "Active");
    // There is always at least one template; fall back to the newest.
    return active ?? state.templates[state.templates.length - 1]!;
  }, [state.templates]);

  const createResume = useCallback(
    (draft: Partial<Resume> & { employeeId: ID; clientId: ID }): Resume => {
      const employee = state.employees.find((e) => e.id === draft.employeeId);
      const template = state.templates.find((t) => t.status === "Active") ?? state.templates[0]!;
      const now = new Date().toISOString();
      const resume: Resume = {
        id: uid("rs"),
        employeeId: draft.employeeId,
        clientId: draft.clientId,
        // Snapshot the employee — later master edits must not leak in.
        employeeName: draft.employeeName ?? employee?.name ?? "",
        employeeCode: draft.employeeCode ?? employee?.code ?? "",
        qualification: draft.qualification ?? employee?.qualification ?? "",
        designation: draft.designation ?? employee?.designation ?? "",
        experienceYears: draft.experienceYears ?? employee?.totalExperienceYears ?? 0,
        experienceMonths: draft.experienceMonths ?? employee?.totalExperienceMonths ?? 0,
        experienceLabel: draft.experienceLabel ?? "",
        status: draft.status ?? "Draft",
        submissionDate: draft.submissionDate ?? null,
        templateId: draft.templateId ?? template.id,
        templateVersion: draft.templateVersion ?? template.version,
        summaryBlocks: draft.summaryBlocks ?? [],
        skillGroups: draft.skillGroups ?? [],
        experience: draft.experience ?? [],
        projects: draft.projects ?? [],
        education: draft.education ?? employee?.education ?? "",
        certifications: draft.certifications ?? [...(employee?.certifications ?? [])],
        sections: draft.sections ?? DEFAULT_SECTIONS.map((s) => ({ ...s })),
        createdAt: now,
        updatedAt: now,
      };
      setState((s) => ({ ...s, resumes: [resume, ...s.resumes] }));
      return resume;
    },
    [state.employees, state.templates],
  );

  const saveResume = useCallback((resume: Resume) => {
    const stamped: Resume = { ...resume, updatedAt: new Date().toISOString() };
    setState((s) => {
      const exists = s.resumes.some((r) => r.id === stamped.id);
      return {
        ...s,
        resumes: exists
          ? s.resumes.map((r) => (r.id === stamped.id ? stamped : r))
          : [stamped, ...s.resumes],
      };
    });
  }, []);

  /** Deletes only the resume. Employees, skills, projects and templates are untouched. */
  const deleteResume = useCallback((id: ID) => {
    setState((s) => ({ ...s, resumes: s.resumes.filter((r) => r.id !== id) }));
  }, []);

  const duplicateResume = useCallback((id: ID) => {
    let duplicated: Resume | null = null;
    setState((s) => {
      const original = s.resumes.find((r) => r.id === id);
      if (!original) return s;
      duplicated = {
        ...original,
        id: uid("rs"),
        status: "Draft",
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
      return { ...s, resumes: [duplicated, ...s.resumes] };
    });
    return duplicated;
  }, []);

  const createSkill = useCallback(
    (name: string, category: string) => {
      const key = normalizeKey(name);
      const existing = state.skills.find((s) => normalizeKey(s.name) === key);
      if (existing) return { skill: existing, created: false };
      const skill: Skill = {
        id: uid("sk"),
        name: name.trim(),
        category,
        description: "",
        status: "Active",
        createdAt: new Date().toISOString(),
      };
      setState((s) => ({ ...s, skills: [...s.skills, skill] }));
      return { skill, created: true };
    },
    [state.skills],
  );

  const createSummary = useCallback((label: string, role: string, bullets: string[]) => {
    const summary: SummaryMaster = {
      id: uid("sm"),
      label: label.trim(),
      role: role.trim(),
      bullets: bullets.map((b) => b.trim()).filter(Boolean),
    };
    setState((s) => ({ ...s, summaries: [...s.summaries, summary] }));
    return summary;
  }, []);

  const createProject = useCallback((project: Omit<ProjectMaster, "id">) => {
    const created: ProjectMaster = { ...project, id: uid("pj") };
    setState((s) => ({ ...s, projects: [...s.projects, created] }));
    return created;
  }, []);

  const createClient = useCallback((name: string, industry: string) => {
    const client: Client = { id: uid("cl"), name: name.trim(), industry: industry.trim() };
    setState((s) => ({ ...s, clients: [...s.clients, client] }));
    return client;
  }, []);

  const deleteSkill = useCallback((id: ID) => {
    setState((s) => ({ ...s, skills: s.skills.filter((sk) => sk.id !== id) }));
  }, []);

  const updateSkill = useCallback((id: ID, patch: Partial<Pick<Skill, "name" | "category">>) => {
    setState((s) => ({
      ...s,
      skills: s.skills.map((sk) => (sk.id === id ? { ...sk, ...patch } : sk)),
    }));
  }, []);

  const updateProject = useCallback((id: ID, patch: Partial<Omit<ProjectMaster, "id">>) => {
    setState((s) => ({
      ...s,
      projects: s.projects.map((p) => (p.id === id ? { ...p, ...patch } : p)),
    }));
  }, []);

  const deleteProject = useCallback((id: ID) => {
    setState((s) => ({ ...s, projects: s.projects.filter((p) => p.id !== id) }));
  }, []);

  const createResponsibilityGroup = useCallback((title: string) => {
    const group: ResponsibilityGroup = { id: uid("rg"), title: title.trim(), responsibilities: [] };
    setState((s) => ({ ...s, responsibilityGroups: [...s.responsibilityGroups, group] }));
    return group;
  }, []);

  const updateResponsibilityGroup = useCallback(
    (id: ID, patch: Partial<Omit<ResponsibilityGroup, "id">>) => {
      setState((s) => ({
        ...s,
        responsibilityGroups: s.responsibilityGroups.map((g) =>
          g.id === id ? { ...g, ...patch } : g,
        ),
      }));
    },
    [],
  );

  const deleteResponsibilityGroup = useCallback((id: ID) => {
    setState((s) => ({
      ...s,
      responsibilityGroups: s.responsibilityGroups.filter((g) => g.id !== id),
    }));
  }, []);

  /** Uploading an existing template name creates the next version and
      activates it; the previous version is retained, not overwritten. */
  const uploadTemplate = useCallback(
    (input: {
      name: string;
      fileName: string;
      fileSize: number;
      layout: ResumeTemplate["layout"];
    }) => {
      const now = new Date().toISOString();
      const siblings = state.templates.filter(
        (t) => normalizeKey(t.name) === normalizeKey(input.name),
      );
      const nextVersion = siblings.reduce((max, t) => Math.max(max, t.version), 0) + 1;
      const created: ResumeTemplate = {
        id: uid("tp"),
        name: input.name.trim(),
        version: nextVersion,
        status: "Active",
        layout: input.layout,
        fileName: input.fileName,
        fileSize: input.fileSize,
        uploadedBy: "Malcolm Hunt",
        createdAt: now,
        updatedAt: now,
      };
      setState((s) => {
        const previousActive = siblings
          .slice()
          .sort((a, b) => b.version - a.version)
          .find(() => true);
        return {
          ...s,
          templates: [
            ...s.templates.map((t) => ({
              ...t,
              // Only one template may be active at a time.
              status: "Inactive" as const,
              supersededBy:
                previousActive && t.id === previousActive.id ? created.id : t.supersededBy,
            })),
            created,
          ],
        };
      });
      return created;
    },
    [state.templates],
  );

  const activateTemplate = useCallback((id: ID) => {
    setState((s) => ({
      ...s,
      templates: s.templates.map((t) => ({
        ...t,
        status: t.id === id ? "Active" : "Inactive",
        updatedAt: t.id === id ? new Date().toISOString() : t.updatedAt,
      })),
    }));
  }, []);

  /** Deep-clones a master project into a resume-local copy.
      Editing the result can never reach back to the master record. */
  const cloneProjectForResume = useCallback(
    (masterId: ID): ResumeProject | null => {
      const master = state.projects.find((p) => p.id === masterId);
      if (!master) return null;
      return {
        id: uid("rp"),
        sourceId: master.id,
        title: master.title,
        role: "",
        technologies: [...master.technologies],
        database: master.database,
        description: master.description,
        responsibilities: master.responsibilities.map((text) => ({ id: uid("rr"), text })),
      };
    },
    [state.projects],
  );

  const api = useMemo<StoreApi>(
    () => ({
      ...state,
      getResume,
      createResume,
      saveResume,
      deleteResume,
      duplicateResume,
      createSkill,
      deleteSkill,
      updateSkill,
      createProject,
      updateProject,
      deleteProject,
      createResponsibilityGroup,
      updateResponsibilityGroup,
      deleteResponsibilityGroup,
      createSummary,
      createClient,
      uploadTemplate,
      activateTemplate,
      activeTemplate,
      cloneProjectForResume,
      notify,
      dismissToast,
    }),
    [
      state,
      getResume,
      createResume,
      saveResume,
      deleteResume,
      duplicateResume,
      createSkill,
      deleteSkill,
      updateSkill,
      createProject,
      updateProject,
      deleteProject,
      createResponsibilityGroup,
      updateResponsibilityGroup,
      deleteResponsibilityGroup,
      createSummary,
      createClient,
      uploadTemplate,
      activateTemplate,
      activeTemplate,
      cloneProjectForResume,
      notify,
      dismissToast,
    ],
  );

  return <StoreContext.Provider value={api}>{children}</StoreContext.Provider>;
}

export function useStore(): StoreApi {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error("useStore must be used inside <StoreProvider>");
  return ctx;
}

/** Builds an empty resume shell for the create flow. */
export function blankResume(): Resume {
  return {
    id: "",
    employeeId: "",
    clientId: "",
    employeeName: "",
    employeeCode: "",
    qualification: "",
    designation: "",
    experienceYears: 0,
    experienceMonths: 0,
    experienceLabel: "",
    status: "Draft",
    submissionDate: null,
    templateId: "",
    templateVersion: 0,
    summaryBlocks: [],
    skillGroups: [],
    experience: [],
    projects: [],
    education: "",
    certifications: [],
    sections: DEFAULT_SECTIONS.map((s) => ({ ...s })),
    createdAt: "",
    updatedAt: "",
  };
}

export function todayISO(): string {
  return toISODate(new Date());
}
