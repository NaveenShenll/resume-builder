"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { use, useEffect, useRef, useState } from "react";
import { useStore } from "@/lib/store";
import { PageHeader } from "@/components/shell/AppShell";
import { Button, Modal, StatusPill } from "@/components/ui/Primitives";
import {
  IconDownload,
  IconEdit,
  IconInfo,
  IconPrint,
  IconTrash,
} from "@/components/ui/Icon";
import { ResumeDocument } from "@/components/builder/ResumeDocument";
import { downloadResumeDocx } from "@/lib/docx";
import { experienceText, formatDate, formatDateTime } from "@/lib/utils";

/** US Letter at 96dpi — the page size the company template is set to. */
const PAGE_WIDTH_PX = 816;

export default function ViewResumePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const router = useRouter();
  const { getResume, fetchResume, templates, clients, activeTemplate, deleteResume, notify } =
    useStore();

  const resume = getResume(id);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [notFound, setNotFound] = useState(false);
  const lookedUp = useRef(false);

  /* Opened from a link this tab never loaded: ask Postgres before deciding
     the resume does not exist. */
  useEffect(() => {
    if (resume || lookedUp.current) return;
    lookedUp.current = true;
    void fetchResume(id)
      .then((found) => {
        if (!found) setNotFound(true);
      })
      .catch(() => setNotFound(true));
  }, [resume, id, fetchResume]);

  if (!resume && !notFound) {
    return (
      <>
        <PageHeader title="Resume" backHref="/resumes" />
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

  if (!resume) {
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

  /* The resume is rendered with the template version it was generated
     against, not whatever is active now — old resumes stay reproducible. */
  const storedTemplate = templates.find(
    (t) => t.id === resume.templateId && t.version === resume.templateVersion,
  );
  const template = storedTemplate ?? activeTemplate();
  const current = activeTemplate();
  const isOnOlderTemplate = template.id !== current.id;

  const clientName = clients.find((c) => c.id === resume.clientId)?.name ?? "—";

  const download = async () => {
    setDownloading(true);
    try {
      await downloadResumeDocx(resume, template, clientName);
      notify("success", "Download started", `${template.name} v${template.version}`);
    } catch {
      notify("danger", "Download failed", "The document could not be generated. Try again.");
    } finally {
      setDownloading(false);
    }
  };

  const handleDelete = () => {
    deleteResume(resume.id);
    notify(
      "success",
      "Resume deleted",
      "Employee, skill and project masters are unchanged.",
    );
    router.push("/resumes");
  };

  return (
    <>
      <PageHeader
        title={resume.employeeName}
        subtitle={`${resume.designation} · ${clientName}`}
        backHref="/resumes"
        actions={
          <>
            <Button
              icon={<IconPrint size={16} />}
              onClick={() => window.print()}
              className="hidden sm:inline-flex"
            >
              Print
            </Button>
            <Link
              href={`/resumes/${resume.id}/edit`}
              className="press inline-flex h-10 items-center gap-1 rounded-[6px] border border-line bg-white px-4 font-display text-sm font-medium text-ink-700 hover:bg-line-soft hover:text-ink-900"
            >
              <IconEdit size={16} />
              Edit
            </Link>
            <Button
              tone="primary"
              icon={<IconDownload size={16} />}
              onClick={download}
              loading={downloading}
            >
              Download DOCX
            </Button>
            <Button
              tone="secondary"
              icon={<IconTrash size={16} />}
              onClick={() => setConfirmDelete(true)}
              className="!border-danger-line !text-danger hover:!bg-danger-soft"
            >
              Delete
            </Button>
          </>
        }
      />

      {/* Record strip */}
      <div className="no-print border-b border-line bg-white px-5 py-4">
        <div className="flex flex-wrap items-center gap-x-8 gap-y-3">
          <Meta label="Employee ID" value={resume.employeeCode} />
          <Meta label="Qualification" value={resume.qualification || "—"} />
          <Meta label="Experience" value={experienceText(resume)} />
          <Meta label="Date submitted" value={formatDate(resume.submissionDate)} />
          <Meta label="Template" value={`${template.name} v${template.version}`} />
          <Meta label="Last updated" value={formatDateTime(resume.updatedAt)} />
          <div className="ml-auto">
            <StatusPill status={resume.status} />
          </div>
        </div>
      </div>

      <div className="px-5 py-4">
        <div>
          {isOnOlderTemplate && (
            <p className="no-print mb-4 flex items-start gap-2 rounded-[8px] border border-warn-bg bg-warn-bg/50 px-4 py-3 text-[13px] text-warn-fg">
              <IconInfo size={15} className="mt-0.5 shrink-0" />
              <span>
                This resume was generated with{" "}
                <strong className="font-semibold">{`${template.name} v${template.version}`}</strong>
                . The active template is now{" "}
                <strong className="font-semibold">{`${current.name} v${current.version}`}</strong>
                . It renders and downloads on its original version so the submitted document stays
                reproducible — open Edit and save to move it forward.
              </span>
            </p>
          )}

          {/* The document, at the page width its template is set to, so the
              on-screen line breaks match the printed and downloaded file. */}
          <div className="flex justify-center">
            <div
              className="print-page w-full overflow-hidden rounded-[8px] border border-line bg-white shadow-raised"
              style={{ maxWidth: PAGE_WIDTH_PX }}
            >
              <ResumeDocument resume={resume} template={template} clientName={clientName} />
            </div>
          </div>

          <div className="no-print mt-6 flex flex-wrap items-center justify-between gap-3">
            <p className="text-xs text-ink-500">
              Read-only view. Use Edit to change content — the document design comes from the
              template.
            </p>
            <Link
              href="/resumes"
              className="press inline-flex h-9 items-center rounded-[6px] border border-line bg-white px-3 font-display text-[13px] font-medium text-ink-700 hover:bg-line-soft"
            >
              Back to resumes
            </Link>
          </div>
        </div>
      </div>

      <Modal
        open={confirmDelete}
        onClose={() => setConfirmDelete(false)}
        tone="danger"
        title="Delete this resume?"
        description={`${resume.employeeName} — ${resume.designation}. This removes the resume only. The employee record, master skills, master projects and templates are not affected.`}
        footer={
          <>
            <Button onClick={() => setConfirmDelete(false)}>Cancel</Button>
            <Button tone="danger" data-autofocus onClick={handleDelete}>
              Delete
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
