"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import type { Resume, SectionKey } from "@/lib/types";
import { useStore, blankResume } from "@/lib/store";
import { avatarTint, cx, experienceText, initials } from "@/lib/utils";
import { downloadResumeDocx } from "@/lib/docx";
import { PageHeader } from "@/components/shell/AppShell";
import { Button, Modal, StatusPill } from "@/components/ui/Primitives";
import { IconDownload, IconCheck, IconInfo } from "@/components/ui/Icon";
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
  const { getResume, createResume, saveResume, clients, templates, activeTemplate, notify } =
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
  const [echo, setEcho] = useState<EchoSignal | null>(null);
  const [cancelOpen, setCancelOpen] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const nonce = useRef(0);
  const echoTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // An edited resume that vanished (deleted in another tab of this session).
  const missing = Boolean(resumeId && !existing);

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
      setDirty(true);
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
    [fireEcho],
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

  function persist(status: Resume["status"] | null, message: string): Resume | null {
    if (!validateStep(1)) {
      setStep(1);
      notify("danger", "Cannot save yet", "Employee, client, designation and experience are required.");
      return null;
    }
    const payload: Resume = { ...draft, status: status ?? draft.status };
    let saved: Resume;
    if (payload.id) {
      saveResume(payload);
      saved = payload;
    } else {
      saved = createResume(payload);
      setDraft(saved);
    }
    setDirty(false);
    notify("success", message, `${saved.employeeName} — ${saved.designation}`);
    return saved;
  }

  function saveDraft() {
    persist("Draft", "Draft saved");
  }

  function saveResumeAndExit() {
    const saved = persist(draft.status === "Draft" ? "Ready" : draft.status, "Resume saved");
    if (saved) router.push(`/resumes/${saved.id}/view`);
  }

  async function download() {
    const saved = persist(null, "Resume saved");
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

  /* ---------------- warn on unload while dirty ---------------- */

  useEffect(() => {
    if (!dirty) return;
    const handler = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", handler);
    return () => window.removeEventListener("beforeunload", handler);
  }, [dirty]);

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

  if (missing) {
    return (
      <>
        <PageHeader title="Resume not found" backHref="/resumes" />
        <div className="px-5 py-16">
          <div className="mx-auto max-w-md text-center">
            <p className="text-sm text-ink-600">
              This resume is no longer in the session. It may have been deleted, or the page was
              refreshed after it was created.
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
            {dirty && (
              <span className="animate-fade hidden items-center gap-1.5 rounded-full bg-warn-bg px-2.5 py-1 text-xs font-medium text-warn-fg sm:inline-flex">
                <span className="size-1.5 rounded-full bg-warn-fg" aria-hidden="true" />
                Unsaved changes
              </span>
            )}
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
                setDirty(false);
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
