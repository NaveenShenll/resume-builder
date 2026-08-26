"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import type { Resume, SectionKey } from "@/lib/types";
import { useStore, blankResume } from "@/lib/store";
import { avatarTint, cx, experienceText, initials, uid } from "@/lib/utils";
import { describeError } from "@/lib/services/errors";
import { downloadResumeDocx } from "@/lib/docx";
import { PageHeader } from "@/components/shell/AppShell";
import { Button, Modal, StatusPill } from "@/components/ui/Primitives";
import { IconDownload, IconCheck, IconInfo, IconAlert } from "@/components/ui/Icon";
import { BUILDER_STEPS, Stepper } from "./Stepper";
import { StepBasic } from "./StepBasic";
import { StepSkills } from "./StepSkills";
import { StepProjects } from "./StepProjects";
import { LivePreview } from "./LivePreview";
import type { EchoSignal } from "./ResumeDocument";

/** Which document section each editor touch maps to. */
type TouchKey = SectionKey;

export function ResumeBuilder({ resumeId }: { resumeId?: string }) {
  const router = useRouter();
  const { getResume, fetchResume, persistResume, clients, templates, activeTemplate, notify } =
    useStore();

  const existing = resumeId ? getResume(resumeId) : undefined;
  const isNew = !resumeId;

  const [draft, setDraft] = useState<Resume>(() => {
    if (existing) return structuredClone(existing);
    const template = activeTemplate();
    return { ...blankResume(), templateId: template.id, templateVersion: template.version };
  });

  const [step, setStep] = useState(1);
  const [furthest, setFurthest] = useState(existing ? BUILDER_STEPS.length : 1);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [dirty, setDirty] = useState(false);
  const [saveState, setSaveState] = useState<SaveState>("clean");
  const [echo, setEcho] = useState<EchoSignal | null>(null);
  const [cancelOpen, setCancelOpen] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [notFound, setNotFound] = useState(false);
  const nonce = useRef(0);
  const echoTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  /** Bumped on every edit, so a save that finishes after further typing
      does not report "Saved" for content the database has not seen. */
  const editSeq = useRef(0);
  const savingRef = useRef(false);
  const lookedUp = useRef(false);
  /* Mirrors `dirty` synchronously. The unload guard reads this instead of
     state, because a save that ends in navigation clears the flag and calls
     router.push in the same tick — a re-render has not happened yet, so a
     state-driven guard would still be armed and could block the navigation. */
  const dirtyRef = useRef(false);

  const markDirty = useCallback((value: boolean) => {
    dirtyRef.current = value;
    setDirty(value);
  }, []);

  /* An id this tab has not loaded (opened straight from a link, or created in
     another browser) is fetched from Postgres before deciding it is missing. */
  useEffect(() => {
    if (!resumeId || existing || lookedUp.current) return;
    lookedUp.current = true;
    void fetchResume(resumeId)
      .then((found) => {
        if (found) {
          setDraft(structuredClone(found));
          // An existing resume is fully navigable, not a fresh wizard.
          setFurthest(BUILDER_STEPS.length);
        } else {
          setNotFound(true);
        }
      })
      .catch(() => setNotFound(true));
  }, [resumeId, existing, fetchResume]);

  const hydrating = Boolean(resumeId) && !existing && !notFound;
  const missing = notFound;

  const template =
    templates.find((t) => t.id === draft.templateId) ?? activeTemplate();
  const clientName = clients.find((c) => c.id === draft.clientId)?.name ?? "";

  /* ---------------- change tracking + echo ---------------- */

  const fireEcho = useCallback((key: TouchKey) => {
    nonce.current += 1;
    setEcho({ key, nonce: nonce.current });
    if (echoTimer.current) clearTimeout(echoTimer.current);
    echoTimer.current = setTimeout(() => setEcho(null), 1200);
  }, []);

  useEffect(
    () => () => {
      if (echoTimer.current) clearTimeout(echoTimer.current);
    },
    [],
  );

  const patch = useCallback(
    (p: Partial<Resume>) => {
      setDraft((d) => ({ ...d, ...p }));
      markDirty(true);
      editSeq.current += 1;
      setSaveState("dirty");
      // Infer which document section the edit landed in.
      const keys = Object.keys(p);
      const map: Record<string, TouchKey> = {
        summaryBlocks: "summary",
        skillGroups: "skills",
        projects: "projects",
        experience: "experience",
        education: "education",
        certifications: "certifications",
        sections: "employee",
      };
      const hit = keys.map((k) => map[k]).find(Boolean);
      fireEcho(hit ?? "employee");
    },
    [fireEcho, markDirty],
  );

  /* ---------------- validation ---------------- */

  /** Recomputes the step-1 errors for a given draft. Pure, so it can be
      reused by both the submit gate and the live error-clearing effect. */
  function collectErrors(r: Resume): Record<string, string> {
    const next: Record<string, string> = {};
    if (!r.employeeId) next.employeeId = "Select the employee this resume is for.";
    if (!r.clientId) next.clientId = "Select the client this resume is going to.";
    if (!r.designation.trim())
      next.designation = "Enter the designation to present to this client.";
    if (r.experienceYears === 0 && r.experienceMonths === 0)
      next.experience = "Enter the relevant experience for this requirement.";
    return next;
  }

  // Once an error has been shown, drop it the moment the field is valid —
  // never leave a red message under a field the recruiter has just fixed.
  useEffect(() => {
    setErrors((shown) => {
      if (Object.keys(shown).length === 0) return shown;
      const fresh = collectErrors(draft);
      const kept: Record<string, string> = {};
      for (const key of Object.keys(shown)) {
        if (fresh[key]) kept[key] = fresh[key];
      }
      return Object.keys(kept).length === Object.keys(shown).length ? shown : kept;
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [draft.employeeId, draft.clientId, draft.designation, draft.experienceYears, draft.experienceMonths]);

  function validateStep(target: number): boolean {
    const next = target >= 1 ? collectErrors(draft) : {};
    setErrors(next);
    return Object.keys(next).length === 0;
  }

  function goToStep(target: number) {
    if (target > step && !validateStep(1)) {
      setStep(1);
      notify("danger", "Some details are missing", "Complete the highlighted fields to continue.");
      return;
    }
    setStep(target);
    setFurthest((f) => Math.max(f, target));
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  /* ---------------- persistence ---------------- */

  /** Writes the resume to Postgres and waits for the answer, so "Saved" is
      only ever shown for content the database has actually accepted.
      `message` is null for autosave, which reports through the status pill
      instead of a toast. */
  async function persist(
    status: Resume["status"] | null,
    message: string | null,
    opts: { silent?: boolean } = {},
  ): Promise<Resume | null> {
    if (!validateStep(1)) {
      if (!opts.silent) {
        setStep(1);
        notify(
          "danger",
          "Cannot save yet",
          "Employee, client, designation and experience are required.",
        );
      }
      return null;
    }

    const now = new Date().toISOString();
    const payload: Resume = {
      ...draft,
      // A new resume gets its id here; the same call then creates or updates.
      id: draft.id || uid("rs"),
      status: status ?? draft.status,
      createdAt: draft.createdAt || now,
      updatedAt: now,
    };

    const seqAtSave = editSeq.current;
    savingRef.current = true;
    setSaveState("saving");
    try {
      const saved = await persistResume(payload);
      // Merge only the server-owned fields: the recruiter may have typed
      // while the request was in flight.
      setDraft((d) => ({
        ...d,
        id: saved.id,
        status: saved.status,
        createdAt: saved.createdAt,
        updatedAt: saved.updatedAt,
      }));
      if (editSeq.current === seqAtSave) {
        markDirty(false);
        setSaveState("saved");
      } else {
        setSaveState("dirty");
      }
      if (message) notify("success", message, `${saved.employeeName} — ${saved.designation}`);
      return saved;
    } catch (error) {
      setSaveState("failed");
      const described = describeError(error, "Save resume");
      notify("danger", described.title, described.detail);
      return null;
    } finally {
      savingRef.current = false;
    }
  }

  function saveDraft() {
    void persist("Draft", "Draft saved");
  }

  async function saveResumeAndExit() {
    const saved = await persist(draft.status === "Draft" ? "Ready" : draft.status, "Resume saved");
    if (saved) router.push(`/resumes/${saved.id}/view`);
  }

  async function download() {
    const saved = await persist(null, "Resume saved");
    if (!saved) return;
    setDownloading(true);
    try {
      await downloadResumeDocx(saved, template, clientName);
      notify(
        "success",
        "Download started",
        `${template.name} v${template.version} · the version this resume is locked to.`,
      );
    } catch {
      notify("danger", "Download failed", "The document could not be generated. Try again.");
    } finally {
      setDownloading(false);
    }
  }

  function handleCancel() {
    if (dirty) setCancelOpen(true);
    else router.push("/resumes");
  }

  /* ---------------- autosave ---------------- */

  /* Once a resume exists in the database, edits are written back on a 1.5s
     idle debounce — never per keystroke. The explicit Save buttons are
     untouched; this only removes the risk of losing work between them.
     A resume that has never been saved is left alone: the first write is
     the recruiter's decision, and it needs the required fields anyway. */
  useEffect(() => {
    if (!dirty || !draft.id || savingRef.current) return;
    const timer = setTimeout(() => {
      if (savingRef.current) return;
      void persist(null, null, { silent: true });
    }, 1500);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dirty, draft]);

  /* ---------------- warn on unload while dirty ---------------- */

  useEffect(() => {
    const handler = (e: BeforeUnloadEvent) => {
      if (!dirtyRef.current) return;
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", handler);
    return () => window.removeEventListener("beforeunload", handler);
  }, []);

  const summary = useMemo(() => {
    const points = draft.summaryBlocks.length;
    const skills = draft.skillGroups.reduce((n, g) => n + g.skills.length, 0);
    const projects = draft.projects.length;
    const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;
    return {
      points,
      skills,
      projects,
      label: [plural(points, "point"), plural(skills, "skill"), plural(projects, "project")].join(
        " · ",
      ),
    };
  }, [draft]);

  if (hydrating) {
    return (
      <>
        <PageHeader title="Edit resume" backHref="/resumes" />
        <div className="flex min-h-[50vh] items-center justify-center px-5">
          <div className="flex flex-col items-center gap-3">
            <span
              className="size-7 animate-spin rounded-full border-2 border-line border-t-brand-600"
              aria-hidden="true"
            />
            <p className="text-sm text-ink-500">Loading this resume…</p>
          </div>
        </div>
      </>
    );
  }

  if (missing) {
    return (
      <>
        <PageHeader title="Resume not found" backHref="/resumes" />
        <div className="px-5 py-16">
          <div className="mx-auto max-w-md text-center">
            <p className="text-sm text-ink-600">
              No resume with this id exists in the database. It may have been deleted by someone
              else, or the link may be out of date.
            </p>
            <Link
              href="/resumes"
              className="press mt-6 inline-flex h-10 items-center rounded-[6px] bg-brand-600 px-4 font-display text-sm font-medium text-white hover:bg-brand-700"
            >
              Back to resumes
            </Link>
          </div>
        </div>
      </>
    );
  }

  const isLastStep = step === BUILDER_STEPS.length;

  return (
    <>
      <PageHeader
        title={isNew ? "Create resume" : "Edit resume"}
        subtitle={
          isNew
            ? "Build a client-specific profile from an employee master record."
            : `Last updated ${new Date(draft.updatedAt || Date.now()).toLocaleString("en-GB", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" })}`
        }
        backHref="/resumes"
        actions={
          <>
            <SaveStatus state={saveState} onRetry={() => void persist(null, "Resume saved")} />
            <Button onClick={handleCancel}>Cancel</Button>
            <Button onClick={saveDraft}>Save as draft</Button>
            {!isLastStep && (
              <Button onClick={() => goToStep(step + 1)}>Next</Button>
            )}
            {isLastStep ? (
              <Button
                tone="primary"
                icon={<IconDownload size={16} />}
                onClick={download}
                loading={downloading}
              >
                Download DOCX
              </Button>
            ) : (
              <Button tone="primary" icon={<IconCheck size={16} />} onClick={saveResumeAndExit}>
                {isNew ? "Save resume" : "Save changes"}
              </Button>
            )}
          </>
        }
      />

      {/* Metadata strip */}
      <div className="no-print border-b border-line bg-white px-5 py-3">
        <div className="flex flex-wrap items-center gap-x-8 gap-y-3">
          <div className="flex min-w-0 items-center gap-3">
            <span
              className={cx(
                "flex size-10 shrink-0 items-center justify-center rounded-full font-display text-sm font-semibold",
                draft.employeeName ? avatarTint(draft.employeeName) : "bg-line-soft text-ink-400",
              )}
              aria-hidden="true"
            >
              {draft.employeeName ? initials(draft.employeeName) : "—"}
            </span>
            <div className="min-w-0">
              <p className="truncate font-display text-sm font-semibold text-ink-900">
                {draft.employeeName || "No employee selected"}
              </p>
              <p className="truncate text-xs text-ink-500">
                {draft.employeeCode || "—"} · {clientName || "No client"}
              </p>
            </div>
          </div>

          <Meta label="Designation" value={draft.designation || "—"} />
          <Meta label="Experience" value={experienceText(draft)} />
          <Meta label="Template" value={`${template.name} v${template.version}`} />
          <Meta label="Projects" value={`${summary.projects} ${summary.projects === 1 ? "project" : "projects"}`} />
          <div className="ml-auto">
            <StatusPill status={draft.status} />
          </div>
        </div>
      </div>

      {/* Stepper */}
      <div className="no-print border-b border-line bg-canvas px-5 py-3">
        <div className="overflow-x-auto">
          <Stepper current={step} furthest={furthest} onSelect={goToStep} />
        </div>
      </div>

      {/* Workspace */}
      <div className="px-5 py-4">
        <div>
          {isLastStep ? (
            <div className="flex flex-col gap-4">
              <p className="no-print flex items-start gap-2 rounded-[8px] border border-brand-100 bg-brand-50 px-4 py-3 text-[13px] text-brand-800">
                <IconInfo size={15} className="mt-0.5 shrink-0" />
                This is exactly what the client receives. The layout comes from{" "}
                <strong className="font-semibold">{`${template.name} v${template.version}`}</strong>
                , and this resume stays locked to that version even after a newer template is
                activated.
              </p>
              <LivePreview
                resume={draft}
                template={template}
                clientName={clientName}
                echo={echo}
                patch={patch}
                variant="full"
              />
            </div>
          ) : (
            <div
              className={cx(
                "grid gap-6 xl:gap-8",
                // Step 1 is a compact form, so the preview takes the space.
                // Steps 2 and 3 are content workspaces and need room for the
                // picker-plus-canvas split to open up.
                step === 1
                  ? "lg:grid-cols-[minmax(0,35fr)_minmax(0,65fr)] xl:grid-cols-[minmax(0,38fr)_minmax(0,62fr)]"
                  : "lg:grid-cols-[minmax(0,50fr)_minmax(0,50fr)] xl:grid-cols-[minmax(0,55fr)_minmax(0,45fr)]",
              )}
            >
              {/* @container lets each step lay itself out against the column
                  width it actually gets, not the viewport. */}
              <div className="@container min-w-0">
                {step === 1 && (
                  <StepBasic resume={draft} patch={patch} errors={errors} isNew={isNew} />
                )}
                {step === 2 && (
                  <StepSkills resume={draft} patch={patch} onTouch={(s) => fireEcho(s)} />
                )}
                {step === 3 && (
                  <StepProjects resume={draft} patch={patch} onTouch={(s) => fireEcho(s)} />
                )}
              </div>
              <div className="min-w-0">
                <LivePreview
                  resume={draft}
                  template={template}
                  clientName={clientName}
                  echo={echo}
                  patch={patch}
                />
              </div>
            </div>
          )}
        </div>
      </div>

      <Modal
        open={cancelOpen}
        onClose={() => setCancelOpen(false)}
        tone="danger"
        title="Discard unsaved changes?"
        description="This resume has edits that have not been saved. Leaving now loses them."
        footer={
          <>
            <Button onClick={() => setCancelOpen(false)}>Keep editing</Button>
            <Button
              tone="danger"
              data-autofocus
              onClick={() => {
                markDirty(false);
                router.push("/resumes");
              }}
            >
              Discard and leave
            </Button>
          </>
        }
      />
    </>
  );
}

/** What the last write to Postgres did. Replaces the old "unsaved changes"
    hint, which could only ever describe local state. */
type SaveState = "clean" | "dirty" | "saving" | "saved" | "failed";

function SaveStatus({ state, onRetry }: { state: SaveState; onRetry: () => void }) {
  if (state === "clean") return null;

  if (state === "failed") {
    return (
      <span className="animate-fade inline-flex items-center gap-2 rounded-full bg-danger-soft px-2.5 py-1 text-xs font-medium text-danger">
        <IconAlert size={13} className="shrink-0" />
        Save failed
        <button
          type="button"
          onClick={onRetry}
          className="rounded-full bg-white/70 px-2 py-0.5 font-semibold text-danger hover:bg-white"
        >
          Retry
        </button>
      </span>
    );
  }

  const look = {
    dirty: { className: "bg-warn-bg text-warn-fg", label: "Unsaved changes" },
    saving: { className: "bg-brand-50 text-brand-700", label: "Saving…" },
    saved: { className: "bg-success-bg text-success-fg", label: "Saved" },
  }[state];

  return (
    <span
      className={cx(
        "animate-fade hidden items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium sm:inline-flex",
        look.className,
      )}
      aria-live="polite"
    >
      {state === "saving" ? (
        <span
          className="size-2.5 animate-spin rounded-full border border-current border-t-transparent"
          aria-hidden="true"
        />
      ) : state === "saved" ? (
        <IconCheck size={13} className="shrink-0" />
      ) : (
        <span className="size-1.5 rounded-full bg-current" aria-hidden="true" />
      )}
      {look.label}
    </span>
  );
}

function Meta({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-w-0">
      <p className="font-display text-[11px] font-medium uppercase tracking-wide text-ink-400">
        {label}
      </p>
      <p className="mt-0.5 truncate text-[13px] font-medium text-ink-800">{value}</p>
    </div>
  );
}
