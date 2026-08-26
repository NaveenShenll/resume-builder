"use client";

import { useRouter } from "next/navigation";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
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
import { normalizeKey, toISODate, uid } from "./utils";
import { describeError } from "./services/errors";
import { supabaseBrowser } from "./supabase/client";
import { isSupabaseConfigured } from "./supabase/env";
import {
  deleteProjectMasterRow,
  deleteResponsibilityGroupRow,
  deleteSkillRow,
  loadMasters,
  saveTemplateSet,
  setActiveTemplate,
  upsertClient,
  upsertProjectMaster,
  upsertResponsibilityGroup,
  upsertSkill,
  upsertSummaryMaster,
  uploadTemplateFile,
} from "./services/masterService";
import {
  deleteResumeRecord,
  getResumeById,
  listResumes,
  saveResumeRecord,
} from "./services/resumeService";

/* ============================================================
   Application store, backed by Supabase Postgres.

   Reads: everything is loaded once on mount. The list screen
   filters/sorts in memory and the masters screens count usage
   across all resumes, so the whole working set is held locally —
   the same shape the UI was already written against.

   Writes: the local state is updated immediately (the UI stays
   instant) and the same change is sent to Postgres. If the
   database rejects it, the user is told and the local state is
   re-synced from the database, so the screen never keeps a change
   that did not actually land.
   ============================================================ */

const EMPTY_STATE: StoreState = {
  employees: [],
  clients: [],
  skills: [],
  projects: [],
  summaries: [],
  responsibilityGroups: [],
  templates: [],
  resumes: [],
  toasts: [],
};

export type LoadStatus = "loading" | "ready" | "error";

interface StoreApi extends StoreState {
  /* Connection / load state */
  status: LoadStatus;
  loadError: string | null;
  reload: () => Promise<void>;

  /* Resumes */
  getResume: (id: ID) => Resume | undefined;
  /** Fetches one resume straight from the database (for ids this tab has
      not loaded yet) and merges it into local state. */
  fetchResume: (id: ID) => Promise<Resume | null>;
  /** Create-or-update, awaited, so the caller can report a real result. */
  persistResume: (resume: Resume) => Promise<Resume>;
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
    /** The picked DOCX. Uploaded to Storage; the row keeps the reference. */
    file?: File | null;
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
  const router = useRouter();
  const [state, setState] = useState<StoreState>(EMPTY_STATE);
  const [status, setStatus] = useState<LoadStatus>("loading");
  const [loadError, setLoadError] = useState<string | null>(null);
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

  /* ---------------- load ---------------- */

  /* Retries the transient failures rather than dropping the whole app onto an
     error screen: a cold network, a 5xx from the gateway, or a token whose
     issued-at is a second ahead of the API's clock all clear on their own. */
  const reload = useCallback(async () => {
    const ATTEMPTS = 3;
    for (let attempt = 1; attempt <= ATTEMPTS; attempt += 1) {
      try {
        const [masters, resumes] = await Promise.all([loadMasters(), listResumes()]);
        setState((s) => ({ ...masters, resumes, toasts: s.toasts }));
        setLoadError(null);
        setStatus("ready");
        return;
      } catch (error) {
        const described = describeError(error, "Load data");
        if (described.transient && attempt < ATTEMPTS) {
          console.warn(`[store] load attempt ${attempt} failed, retrying:`, described.detail);
          await new Promise((resolve) => setTimeout(resolve, attempt * 1200));
          continue;
        }
        console.error("[store] load failed:", error);
        setLoadError(`${described.title} — ${described.detail}`);
        setStatus("error");
        if (described.authExpired) router.replace("/login");
        return;
      }
    }
  }, [router]);

  /* The dataset belongs to signed-in staff, so the first fetch waits for a
     session. Without one the middleware is already redirecting to /login and
     a fetch would only come back empty (RLS denies the anon role). */
  const loadedOnce = useRef(false);

  useEffect(() => {
    if (!isSupabaseConfigured) {
      setLoadError(
        "Supabase is not configured. Add NEXT_PUBLIC_SUPABASE_URL and " +
          "NEXT_PUBLIC_SUPABASE_ANON_KEY to .env.local and restart the dev server.",
      );
      setStatus("error");
      return;
    }

    const db = supabaseBrowser();
    // onAuthStateChange fires INITIAL_SESSION on subscribe, so this covers
    // both "already signed in" and "signs in later" without a second call.
    const { data: sub } = db.auth.onAuthStateChange((event, session) => {
      if (event === "SIGNED_OUT") {
        loadedOnce.current = false;
        setState((s) => ({ ...EMPTY_STATE, toasts: s.toasts }));
        setStatus("loading");
        return;
      }
      if (session && !loadedOnce.current) {
        loadedOnce.current = true;
        void reload();
      }
    });

    return () => sub.subscription.unsubscribe();
  }, [reload]);

  /* ---------------- write plumbing ---------------- */

  /** Reports a rejected write and pulls the truth back from Postgres, so a
      change the database refused never stays on screen. */
  const onWriteFailure = useCallback(
    (error: unknown, action: string) => {
      const described = describeError(error, action);
      notify("danger", described.title, described.detail);
      if (described.authExpired) {
        router.replace("/login");
        return;
      }
      void reload();
    },
    [notify, reload, router],
  );

  /** Fire-and-forget write: the UI has already moved on optimistically. */
  const push = useCallback(
    (action: string, run: () => Promise<unknown>) => {
      run().catch((error: unknown) => onWriteFailure(error, action));
    },
    [onWriteFailure],
  );

  /* ---------------- resumes ---------------- */

  const getResume = useCallback(
    (id: ID) => state.resumes.find((r) => r.id === id),
    [state.resumes],
  );

  const fetchResume = useCallback(async (id: ID): Promise<Resume | null> => {
    const found = await getResumeById(id);
    if (found) {
      setState((s) => ({
        ...s,
        resumes: s.resumes.some((r) => r.id === found.id)
          ? s.resumes.map((r) => (r.id === found.id ? found : r))
          : [found, ...s.resumes],
      }));
    }
    return found;
  }, []);

  const activeTemplate = useCallback((): ResumeTemplate => {
    const active = state.templates.find((t) => t.status === "Active");
    // There is always at least one template; fall back to the newest.
    return active ?? state.templates[state.templates.length - 1]!;
  }, [state.templates]);

  /** Awaited create-or-update. Throws on failure so the editor can show
      "Save failed / Retry" instead of pretending the save worked. */
  const persistResume = useCallback(async (resume: Resume): Promise<Resume> => {
    const saved = await saveResumeRecord(resume);
    setState((s) => ({
      ...s,
      resumes: s.resumes.some((r) => r.id === saved.id)
        ? s.resumes.map((r) => (r.id === saved.id ? saved : r))
        : [saved, ...s.resumes],
    }));
    return saved;
  }, []);

  /** Deletes only the resume. Employees, skills, projects and templates are untouched. */
  const deleteResume = useCallback(
    (id: ID) => {
      setState((s) => ({ ...s, resumes: s.resumes.filter((r) => r.id !== id) }));
      push("Delete resume", () => deleteResumeRecord(id));
    },
    [push],
  );

  const duplicateResume = useCallback(
    (id: ID) => {
      const original = state.resumes.find((r) => r.id === id);
      if (!original) return null;
      const now = new Date().toISOString();
      // Every nested id is a primary key in Postgres, so a copy needs its
      // own ids throughout — sharing them would collide on save.
      const copy: Resume = {
        ...original,
        id: uid("rs"),
        status: "Draft",
        summaryBlocks: original.summaryBlocks.map((b) => ({ ...b, id: uid("rsb") })),
        skillGroups: original.skillGroups.map((g) => ({
          ...g,
          id: uid("rsg"),
          skills: [...g.skills],
        })),
        experience: original.experience.map((e) => ({ ...e, id: uid("rex") })),
        projects: original.projects.map((p) => ({
          ...p,
          id: uid("rp"),
          technologies: [...p.technologies],
          responsibilities: p.responsibilities.map((r) => ({ ...r, id: uid("rr") })),
        })),
        certifications: [...original.certifications],
        sections: original.sections.map((s) => ({ ...s })),
        createdAt: now,
        updatedAt: now,
      };
      setState((s) => ({ ...s, resumes: [copy, ...s.resumes] }));
      push("Duplicate resume", () => saveResumeRecord(copy));
      return copy;
    },
    [state.resumes, push],
  );

  /* ---------------- skills ---------------- */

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
      push("Create skill", () => upsertSkill(skill));
      return { skill, created: true };
    },
    [state.skills, push],
  );

  const deleteSkill = useCallback(
    (id: ID) => {
      setState((s) => ({ ...s, skills: s.skills.filter((sk) => sk.id !== id) }));
      push("Delete skill", () => deleteSkillRow(id));
    },
    [push],
  );

  const updateSkill = useCallback(
    (id: ID, patch: Partial<Pick<Skill, "name" | "category">>) => {
      let updated: Skill | undefined;
      setState((s) => {
        const skills = s.skills.map((sk) => {
          if (sk.id !== id) return sk;
          updated = { ...sk, ...patch };
          return updated;
        });
        return { ...s, skills };
      });
      if (updated) {
        const row = updated;
        push("Update skill", () => upsertSkill(row));
      }
    },
    [push],
  );

  /* ---------------- summaries / clients ---------------- */

  const createSummary = useCallback(
    (label: string, role: string, bullets: string[]) => {
      const summary: SummaryMaster = {
        id: uid("sm"),
        label: label.trim(),
        role: role.trim(),
        bullets: bullets.map((b) => b.trim()).filter(Boolean),
      };
      setState((s) => ({ ...s, summaries: [...s.summaries, summary] }));
      push("Create summary", () => upsertSummaryMaster(summary));
      return summary;
    },
    [push],
  );

  const createClient = useCallback(
    (name: string, industry: string) => {
      const client: Client = { id: uid("cl"), name: name.trim(), industry: industry.trim() };
      setState((s) => ({ ...s, clients: [...s.clients, client] }));
      push("Create client", () => upsertClient(client));
      return client;
    },
    [push],
  );

  /* ---------------- project masters ---------------- */

  const createProject = useCallback(
    (project: Omit<ProjectMaster, "id">) => {
      const created: ProjectMaster = { ...project, id: uid("pj") };
      setState((s) => ({ ...s, projects: [...s.projects, created] }));
      push("Create project", () => upsertProjectMaster(created));
      return created;
    },
    [push],
  );

  const updateProject = useCallback(
    (id: ID, patch: Partial<Omit<ProjectMaster, "id">>) => {
      let updated: ProjectMaster | undefined;
      setState((s) => {
        const projects = s.projects.map((p) => {
          if (p.id !== id) return p;
          updated = { ...p, ...patch };
          return updated;
        });
        return { ...s, projects };
      });
      if (updated) {
        const row = updated;
        push("Update project", () => upsertProjectMaster(row));
      }
    },
    [push],
  );

  const deleteProject = useCallback(
    (id: ID) => {
      setState((s) => ({ ...s, projects: s.projects.filter((p) => p.id !== id) }));
      push("Delete project", () => deleteProjectMasterRow(id));
    },
    [push],
  );

  /* ---------------- responsibility groups ---------------- */

  const createResponsibilityGroup = useCallback(
    (title: string) => {
      const group: ResponsibilityGroup = {
        id: uid("rg"),
        title: title.trim(),
        responsibilities: [],
      };
      setState((s) => ({ ...s, responsibilityGroups: [...s.responsibilityGroups, group] }));
      push("Create responsibility group", () => upsertResponsibilityGroup(group));
      return group;
    },
    [push],
  );

  const updateResponsibilityGroup = useCallback(
    (id: ID, patch: Partial<Omit<ResponsibilityGroup, "id">>) => {
      let updated: ResponsibilityGroup | undefined;
      setState((s) => {
        const responsibilityGroups = s.responsibilityGroups.map((g) => {
          if (g.id !== id) return g;
          updated = { ...g, ...patch };
          return updated;
        });
        return { ...s, responsibilityGroups };
      });
      if (updated) {
        const row = updated;
        push("Update responsibility group", () => upsertResponsibilityGroup(row));
      }
    },
    [push],
  );

  const deleteResponsibilityGroup = useCallback(
    (id: ID) => {
      setState((s) => ({
        ...s,
        responsibilityGroups: s.responsibilityGroups.filter((g) => g.id !== id),
      }));
      push("Delete responsibility group", () => deleteResponsibilityGroupRow(id));
    },
    [push],
  );

  /* ---------------- templates ---------------- */

  /** Uploading an existing template name creates the next version and
      activates it; the previous version is retained, not overwritten. */
  const uploadTemplate = useCallback(
    (input: {
      name: string;
      fileName: string;
      fileSize: number;
      layout: ResumeTemplate["layout"];
      file?: File | null;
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

      const previousActive = siblings
        .slice()
        .sort((a, b) => b.version - a.version)
        .find(() => true);

      const others = state.templates.map((t) => ({
        ...t,
        // Only one template may be active at a time.
        status: "Inactive" as const,
        supersededBy: previousActive && t.id === previousActive.id ? created.id : t.supersededBy,
      }));

      setState((s) => ({
        ...s,
        templates: [
          ...s.templates.map((t) => {
            const patched = others.find((o) => o.id === t.id);
            return patched ?? t;
          }),
          created,
        ],
      }));

      push("Upload template", async () => {
        // Storage first, so the row records the path in one write. A failed
        // upload must not lose the template, so it degrades to "no file".
        let storagePath: string | null = null;
        try {
          storagePath = await uploadTemplateFile(created.id, input.file ?? null);
        } catch (error) {
          console.error("[store] template file upload failed:", error);
          notify(
            "info",
            "Template saved without its file",
            "The layout is recorded, but the source document could not be uploaded.",
          );
        }
        await saveTemplateSet({ created, storagePath, others });
      });

      return created;
    },
    [state.templates, push, notify],
  );

  const activateTemplate = useCallback(
    (id: ID) => {
      setState((s) => ({
        ...s,
        templates: s.templates.map((t) => ({
          ...t,
          status: t.id === id ? "Active" : "Inactive",
          updatedAt: t.id === id ? new Date().toISOString() : t.updatedAt,
        })),
      }));
      push("Activate template", () => setActiveTemplate(id));
    },
    [push],
  );

  /* ---------------- master -> resume cloning ---------------- */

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
      status,
      loadError,
      reload,
      getResume,
      fetchResume,
      persistResume,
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
      status,
      loadError,
      reload,
      getResume,
      fetchResume,
      persistResume,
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
