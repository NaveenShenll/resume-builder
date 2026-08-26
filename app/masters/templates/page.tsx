"use client";

import { useRef, useState } from "react";
import { useStore } from "@/lib/store";
import { PageHeader, MemoryNotice } from "@/components/shell/AppShell";
import {
  Button,
  Card,
  EmptyState,
  Field,
  Input,
  Modal,
  Select,
  StatusPill,
  Tooltip,
} from "@/components/ui/Primitives";
import {
  IconCheck,
  IconDoc,
  IconInfo,
  IconUpload,
} from "@/components/ui/Icon";
import { TEMPLATE_PLACEHOLDERS } from "@/lib/docx";
import { bytes, cx, formatDateTime } from "@/lib/utils";
import type { ResumeTemplate } from "@/lib/types";

export default function TemplateMasterPage() {
  const { templates, resumes, uploadTemplate, activateTemplate, notify } = useStore();
  const fileRef = useRef<HTMLInputElement>(null);

  const [uploadOpen, setUploadOpen] = useState(false);
  const [pendingActivate, setPendingActivate] = useState<ResumeTemplate | null>(null);
  const [detail, setDetail] = useState<ResumeTemplate | null>(null);
  const [form, setForm] = useState<{
    name: string;
    layout: ResumeTemplate["layout"];
    file: File | null;
  }>({ name: "", layout: "corporate-table", file: null });
  const [fileError, setFileError] = useState("");

  // Newest first, grouped by name so version history reads as a chain.
  const ordered = templates
    .slice()
    .sort((a, b) => a.name.localeCompare(b.name) || b.version - a.version);

  const active = templates.find((t) => t.status === "Active");
  const usageCount = (t: ResumeTemplate) =>
    resumes.filter((r) => r.templateId === t.id && r.templateVersion === t.version).length;

  function pickFile(file: File | null) {
    setFileError("");
    if (!file) {
      setForm((f) => ({ ...f, file: null }));
      return;
    }
    const isDocx =
      file.name.toLowerCase().endsWith(".docx") ||
      file.type ===
        "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
    if (!isDocx) {
      setFileError("Upload a .docx file. Other formats cannot be used as a resume template.");
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      setFileError("The file is larger than 10 MB. Reduce it and upload again.");
      return;
    }
    setForm((f) => ({
      ...f,
      file,
      name: f.name || file.name.replace(/\.docx$/i, "").replace(/[-_]+/g, " ").trim(),
    }));
  }

  function submitUpload() {
    if (!form.file || !form.name.trim()) return;
    const created = uploadTemplate({
      name: form.name,
      fileName: form.file.name,
      fileSize: form.file.size,
      layout: form.layout,
      // The document itself goes to Supabase Storage, not into Postgres.
      file: form.file,
    });
    notify(
      "success",
      `${created.name} v${created.version} uploaded`,
      created.version > 1
        ? `Saved as a new version and activated. v${created.version - 1} is kept for existing resumes.`
        : "Saved and activated. New resumes will use this template.",
    );
    setForm({ name: "", layout: "corporate-table", file: null });
    setFileError("");
    setUploadOpen(false);
  }

  function confirmActivate() {
    if (!pendingActivate) return;
    activateTemplate(pendingActivate.id);
    notify(
      "success",
      `${pendingActivate.name} v${pendingActivate.version} activated`,
      "New resumes will use this template. Existing resumes keep their own version.",
    );
    setPendingActivate(null);
  }

  return (
    <>
      <PageHeader
        title="Resume templates"
        subtitle="The uploaded DOCX is the source of truth for document formatting. Recruiters manage content; the template manages design."
        actions={
          <Button
            tone="primary"
            icon={<IconUpload size={16} />}
            onClick={() => setUploadOpen(true)}
          >
            Upload template
          </Button>
        }
      />

      <div className="px-4 py-8 md:px-8">
        <div className="mx-auto flex max-w-[1440px] flex-col gap-6">
          {/* Active template callout */}
          {active && (
            <div className="flex flex-wrap items-center gap-4 rounded-[8px] border border-success-line bg-success-bg/40 px-5 py-4">
              <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-white text-success-fg ring-1 ring-success-line">
                <IconCheck size={18} strokeWidth={2.4} />
              </span>
              <div className="min-w-0 flex-1">
                <p className="font-display text-sm font-semibold text-ink-900">
                  {active.name} v{active.version} is active
                </p>
                <p className="mt-0.5 text-[13px] text-ink-600">
                  Every new resume is generated from this template. {usageCount(active)} existing{" "}
                  {usageCount(active) === 1 ? "resume uses" : "resumes use"} it.
                </p>
              </div>
              <Button size="sm" onClick={() => setDetail(active)}>
                View details
              </Button>
            </div>
          )}

          <Card padded={false}>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[880px] border-collapse text-left">
                <caption className="sr-only">
                  Resume templates with version, status, usage and actions.
                </caption>
                <thead>
                  <tr className="bg-line-soft">
                    <Th className="pl-6">Template name</Th>
                    <Th>Version</Th>
                    <Th>Status</Th>
                    <Th>Source file</Th>
                    <Th>Used by</Th>
                    <Th>Uploaded</Th>
                    <Th className="pr-6 text-right">Actions</Th>
                  </tr>
                </thead>
                <tbody className="stagger-rows">
                  {ordered.map((t) => {
                    const isActive = t.status === "Active";
                    const used = usageCount(t);
                    return (
                      <tr
                        key={t.id}
                        className={cx(
                          "border-b border-line last:border-b-0 transition-colors duration-[120ms] hover:bg-brand-50/40",
                          isActive && "bg-success-bg/20",
                        )}
                      >
                        <td className="py-3 pl-6 pr-4 align-middle">
                          <div className="flex items-center gap-3">
                            <span
                              className={cx(
                                "flex size-9 shrink-0 items-center justify-center rounded-[6px]",
                                isActive
                                  ? "bg-success-bg text-success-fg"
                                  : "bg-line-soft text-ink-500",
                              )}
                              aria-hidden="true"
                            >
                              <IconDoc size={17} />
                            </span>
                            <div className="min-w-0">
                              <p className="truncate font-display text-sm font-medium text-ink-900">
                                {t.name}
                              </p>
                              <p className="truncate text-xs text-ink-500">
                                {t.layout === "corporate-table"
                                  ? "Table layout"
                                  : "Flowing layout"}
                                {t.supersededBy && " · superseded"}
                              </p>
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-3 align-middle">
                          <span className="rounded-[4px] bg-line-soft px-2 py-0.5 font-display text-[13px] font-medium tabular-nums text-ink-700">
                            v{t.version}
                          </span>
                        </td>
                        <td className="px-4 py-3 align-middle">
                          <StatusPill status={t.status} />
                        </td>
                        <td className="px-4 py-3 align-middle">
                          <p className="max-w-[200px] truncate text-[13px] text-ink-700">
                            {t.fileName}
                          </p>
                          <p className="text-xs tabular-nums text-ink-500">{bytes(t.fileSize)}</p>
                        </td>
                        <td className="px-4 py-3 align-middle text-sm tabular-nums text-ink-700">
                          {used} {used === 1 ? "resume" : "resumes"}
                        </td>
                        <td className="px-4 py-3 align-middle">
                          <p className="text-[13px] text-ink-700">{formatDateTime(t.createdAt)}</p>
                          <p className="text-xs text-ink-500">{t.uploadedBy}</p>
                        </td>
                        <td className="py-3 pl-4 pr-6 align-middle">
                          <div className="flex items-center justify-end gap-2">
                            <Button size="sm" onClick={() => setDetail(t)}>
                              View
                            </Button>
                            {isActive ? (
                              <Tooltip text="Already the active template">
                                <span className="inline-flex h-9 items-center gap-1 rounded-[6px] px-3 font-display text-[13px] font-medium text-success-fg">
                                  <IconCheck size={14} strokeWidth={2.4} />
                                  Active
                                </span>
                              </Tooltip>
                            ) : (
                              <Button
                                size="sm"
                                tone="outline-brand"
                                onClick={() => setPendingActivate(t)}
                              >
                                Activate
                              </Button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {ordered.length === 0 && (
              <EmptyState
                title="No templates uploaded"
                detail="Upload the company DOCX format to start generating resumes."
                action={
                  <Button
                    tone="primary"
                    icon={<IconUpload size={16} />}
                    onClick={() => setUploadOpen(true)}
                  >
                    Upload template
                  </Button>
                }
              />
            )}
          </Card>

          {/* Placeholder contract */}
          <Card>
            <div className="flex items-start gap-3">
              <span className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-full bg-brand-50 text-brand-600">
                <IconInfo size={16} />
              </span>
              <div className="min-w-0">
                <h2 className="font-display text-sm font-semibold text-ink-900">
                  Placeholders the uploaded DOCX should use
                </h2>
                <p className="mt-1 max-w-3xl text-[13px] leading-relaxed text-ink-600">
                  Author the template in Word with these tokens where content should appear. Fonts,
                  heading styles, spacing, tables, margins, headers and footers all stay with the
                  template — the recruiter never formats anything.
                </p>
                <ul className="mt-4 flex flex-wrap gap-1.5">
                  {TEMPLATE_PLACEHOLDERS.map((p) => (
                    <li
                      key={p}
                      className="rounded-[4px] border border-line bg-canvas px-2 py-1 font-mono text-xs text-ink-700"
                    >
                      {p}
                    </li>
                  ))}
                </ul>
                <p className="mt-4 flex items-start gap-2 rounded-[6px] border border-warn-bg bg-warn-bg/40 px-3 py-2 text-xs leading-relaxed text-warn-fg">
                  <IconInfo size={13} className="mt-0.5 shrink-0" />
                  Prototype limitation: uploaded .docx files are stored and versioned here, but
                  substituting these placeholders inside a file&rsquo;s own XML needs a server step.
                  Downloads are generated in the browser from the layout recorded against each
                  template &mdash; the Table or Flowing label shown in the list above.
                </p>
              </div>
            </div>
          </Card>

          <MemoryNotice />
        </div>
      </div>

      {/* ---------- upload ---------- */}
      <Modal
        open={uploadOpen}
        onClose={() => {
          setUploadOpen(false);
          setFileError("");
        }}
        title="Upload a resume template"
        description="Uploading an existing template name creates the next version. Earlier versions are never overwritten."
        width="md"
        footer={
          <>
            <Button onClick={() => setUploadOpen(false)}>Cancel</Button>
            <Button
              tone="primary"
              onClick={submitUpload}
              disabled={!form.file || !form.name.trim()}
            >
              Upload and activate
            </Button>
          </>
        }
      >
        <div className="grid gap-5 pb-4">
          <div>
            <p className="mb-1 font-display text-[13px] font-medium text-ink-800">
              DOCX file <span className="text-danger">*</span>
            </p>
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className={cx(
                "press flex w-full flex-col items-center gap-2 rounded-[8px] border-2 border-dashed px-4 py-8 text-center transition-colors duration-[180ms]",
                fileError
                  ? "border-danger bg-danger-soft/40"
                  : form.file
                    ? "border-brand-400 bg-brand-50/60"
                    : "border-line bg-canvas hover:border-brand-300 hover:bg-brand-50/40",
              )}
            >
              <span
                className={cx(
                  "flex size-10 items-center justify-center rounded-full",
                  form.file ? "bg-brand-600 text-white" : "bg-white text-ink-400 ring-1 ring-line",
                )}
              >
                {form.file ? <IconCheck size={18} strokeWidth={2.4} /> : <IconUpload size={18} />}
              </span>
              {form.file ? (
                <span>
                  <span className="block font-display text-sm font-medium text-ink-900">
                    {form.file.name}
                  </span>
                  <span className="block text-xs tabular-nums text-ink-500">
                    {bytes(form.file.size)} — click to choose a different file
                  </span>
                </span>
              ) : (
                <span>
                  <span className="block font-display text-sm font-medium text-ink-800">
                    Choose a .docx file
                  </span>
                  <span className="block text-xs text-ink-500">Up to 10 MB</span>
                </span>
              )}
            </button>
            <input
              ref={fileRef}
              type="file"
              accept=".docx,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
              className="sr-only"
              onChange={(e) => pickFile(e.target.files?.[0] ?? null)}
            />
            {fileError && <p className="mt-1.5 text-xs text-danger">{fileError}</p>}
          </div>

          <Field
            label="Template name"
            required
            hint="Reuse an existing name to add a version to that template"
            htmlFor="tpl-name"
          >
            <Input
              id="tpl-name"
              value={form.name}
              onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
              placeholder="e.g. Corporate Resume"
              list="template-names"
            />
            <datalist id="template-names">
              {Array.from(new Set(templates.map((t) => t.name))).map((n) => (
                <option key={n} value={n} />
              ))}
            </datalist>
          </Field>

          <Field
            label="Layout"
            hint="Which document structure this template follows"
            htmlFor="tpl-layout"
          >
            <Select
              id="tpl-layout"
              value={form.layout}
              onChange={(e) =>
                setForm((f) => ({ ...f, layout: e.target.value as ResumeTemplate["layout"] }))
              }
            >
              <option value="corporate-table">Corporate — bordered table layout</option>
              <option value="modern-clean">Modern — flowing sections layout</option>
            </Select>
          </Field>

          {form.name.trim() &&
            templates.some(
              (t) => t.name.toLowerCase().trim() === form.name.toLowerCase().trim(),
            ) && (
              <p className="animate-fade rounded-[6px] border border-brand-100 bg-brand-50 px-3 py-2 text-xs text-brand-800">
                This will be saved as{" "}
                <strong className="font-semibold">
                  {form.name.trim()} v
                  {Math.max(
                    ...templates
                      .filter((t) => t.name.toLowerCase().trim() === form.name.toLowerCase().trim())
                      .map((t) => t.version),
                  ) + 1}
                </strong>
                . Earlier versions stay available for resumes already generated from them.
              </p>
            )}
        </div>
      </Modal>

      {/* ---------- activate confirmation ---------- */}
      <Modal
        open={pendingActivate !== null}
        onClose={() => setPendingActivate(null)}
        title="Make this the active template?"
        description={
          pendingActivate
            ? `${pendingActivate.name} v${pendingActivate.version} will be used for every new resume. ${active ? `${active.name} v${active.version} will be deactivated.` : ""} Existing resumes keep the version they were generated with.`
            : undefined
        }
        footer={
          <>
            <Button onClick={() => setPendingActivate(null)}>Cancel</Button>
            <Button tone="primary" data-autofocus onClick={confirmActivate}>
              Activate
            </Button>
          </>
        }
      />

      {/* ---------- detail ---------- */}
      <Modal
        open={detail !== null}
        onClose={() => setDetail(null)}
        title={detail ? `${detail.name} v${detail.version}` : ""}
        width="md"
        footer={<Button onClick={() => setDetail(null)}>Close</Button>}
      >
        {detail && (
          <dl className="grid gap-3 pb-4 sm:grid-cols-2">
            <DetailRow label="Status" value={detail.status} />
            <DetailRow label="Version" value={`v${detail.version}`} />
            <DetailRow
              label="Layout"
              value={detail.layout === "corporate-table" ? "Corporate table" : "Modern flowing"}
            />
            <DetailRow label="Source file" value={detail.fileName} />
            <DetailRow label="File size" value={bytes(detail.fileSize)} />
            <DetailRow label="Uploaded by" value={detail.uploadedBy} />
            <DetailRow label="Uploaded" value={formatDateTime(detail.createdAt)} />
            <DetailRow
              label="Resumes using it"
              value={String(usageCount(detail))}
            />
            {detail.supersededBy && (
              <div className="sm:col-span-2">
                <p className="rounded-[6px] border border-line bg-canvas px-3 py-2 text-xs text-ink-600">
                  Superseded by a newer version. The original file is preserved so resumes generated
                  from it remain reproducible.
                </p>
              </div>
            )}
          </dl>
        )}
      </Modal>
    </>
  );
}

function Th({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <th
      scope="col"
      className={cx(
        "whitespace-nowrap border-b border-line px-4 py-2.5 text-[13px] font-medium text-ink-600",
        className,
      )}
    >
      {children}
    </th>
  );
}

function DetailRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-w-0">
      <dt className="font-display text-[11px] font-medium uppercase tracking-wide text-ink-400">
        {label}
      </dt>
      <dd className="mt-0.5 truncate text-[13px] font-medium text-ink-800">{value}</dd>
    </div>
  );
}
