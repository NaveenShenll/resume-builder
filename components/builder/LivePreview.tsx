"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { Resume, ResumeTemplate } from "@/lib/types";
import { cx } from "@/lib/utils";
import { Button, Modal } from "@/components/ui/Primitives";
import { IconLayers } from "@/components/ui/Icon";
import { ResumeDocument, type EchoSignal } from "./ResumeDocument";
import { SectionArranger } from "./SectionArranger";

/** US Letter at 96dpi — the page size the company template is set to. */
const PAGE_W = 816;

/** The right-hand canvas. Updates on every keystroke and marks the
    section that just changed, so an edit is never hard to locate. */
export function LivePreview({
  resume,
  template,
  clientName,
  echo,
  patch,
  variant = "docked",
}: {
  resume: Resume;
  template: ResumeTemplate;
  clientName: string;
  echo: EchoSignal | null;
  patch: (p: Partial<Resume>) => void;
  variant?: "docked" | "full";
}) {
  /** "fit" keeps the page filling its panel at any column width; the fixed
      steps are there for a recruiter who wants to read the real type size. */
  const [mode, setMode] = useState<"fit" | 85 | 100>("fit");
  const [fitScale, setFitScale] = useState(0.85);
  const [arrangerOpen, setArrangerOpen] = useState(false);
  const areaRef = useRef<HTMLDivElement>(null);

  const measure = useCallback(() => {
    const el = areaRef.current;
    if (!el) return;
    // PAGE_W is the page width the active templates are authored at.
    const available = el.clientWidth - 32;
    setFitScale(Math.min(1, Math.max(0.45, available / PAGE_W)));
  }, []);

  useEffect(() => {
    measure();
    const el = areaRef.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [measure]);

  const zoom = mode === "fit" ? Math.round(fitScale * 100) : mode;
  const visibleCount = resume.sections.filter((s) => s.visible).length;

  return (
    <>
      <div
        className={cx(
          "flex min-h-0 flex-col overflow-hidden rounded-[8px] border border-line bg-white shadow-card",
          variant === "docked" && "lg:sticky lg:top-[88px] lg:max-h-[calc(100vh-112px)]",
        )}
      >
        {/* Toolbar */}
        <div className="no-print flex shrink-0 flex-wrap items-center gap-3 border-b border-line bg-line-soft/70 px-4 py-2.5">
          <div className="flex min-w-0 items-center gap-2">
            <span className="relative flex size-2 shrink-0" aria-hidden="true">
              <span className="animate-breathe absolute inset-0 rounded-full bg-brand-500" />
              <span className="absolute inset-0 rounded-full bg-brand-600" />
            </span>
            <span className="font-display text-[13px] font-semibold text-ink-900">Live preview</span>
            <span className="hidden truncate text-xs text-ink-500 sm:inline">
              {template.name} v{template.version}
            </span>
          </div>

          <div className="ml-auto flex items-center gap-2">
            <div className="flex items-center gap-0.5 rounded-[6px] border border-line bg-white p-0.5">
              {([
                { v: "fit" as const, label: "Fit" },
                { v: 85 as const, label: "85%" },
                { v: 100 as const, label: "100%" },
              ]).map((z) => (
                <button
                  key={String(z.v)}
                  type="button"
                  onClick={() => setMode(z.v)}
                  aria-pressed={mode === z.v}
                  className={cx(
                    "press rounded-[4px] px-2 py-1 text-[11px] font-medium tabular-nums transition-colors duration-[120ms]",
                    mode === z.v
                      ? "bg-brand-50 text-brand-700"
                      : "text-ink-500 hover:bg-line-soft hover:text-ink-800",
                  )}
                >
                  {z.label}
                </button>
              ))}
            </div>
            <Button
              size="sm"
              icon={<IconLayers size={14} />}
              onClick={() => setArrangerOpen(true)}
            >
              Sections
              <span className="ml-1 text-[11px] tabular-nums text-ink-500">
                {visibleCount}/{resume.sections.length}
              </span>
            </Button>
          </div>
        </div>

        {/* Document */}
        <div
          ref={areaRef}
          className={cx(
            "min-h-0 flex-1 overflow-auto bg-canvas p-4",
            variant === "full" && "p-8",
          )}
        >
          <div
            className="print-page mx-auto bg-white shadow-raised ring-1 ring-line"
            style={{ width: `${(PAGE_W * zoom) / 100}px`, maxWidth: "100%" }}
          >
            <ResumeDocument
              resume={resume}
              template={template}
              clientName={clientName}
              echo={echo}
              scale={zoom / 100}
            />
          </div>
        </div>
      </div>

      {/* Section arranger */}
      <Modal
        open={arrangerOpen}
        onClose={() => setArrangerOpen(false)}
        title="Arrange sections"
        description="Order and visibility apply to the preview and the download."
      >
        <div className="pb-2">
          <SectionArrangerBody resume={resume} patch={patch} onClose={() => setArrangerOpen(false)} />
        </div>
      </Modal>
    </>
  );
}

/** Modal body wrapper — keeps the arranger's own header out of the dialog. */
function SectionArrangerBody({
  resume,
  patch,
  onClose,
}: {
  resume: Resume;
  patch: (p: Partial<Resume>) => void;
  onClose: () => void;
}) {
  return (
    <div className="-mx-2 max-h-[52vh] overflow-hidden rounded-[8px] border border-line">
      <SectionArranger resume={resume} patch={patch} onClose={onClose} />
    </div>
  );
}
