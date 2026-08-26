"use client";

import type { Resume, ResumeSection } from "@/lib/types";
import { cx, move } from "@/lib/utils";
import { Button, Toggle } from "@/components/ui/Primitives";
import { IconEye, IconEyeOff, IconRefresh } from "@/components/ui/Icon";
import { DragBoard, SortableRow } from "./Sortable";
import { DEFAULT_SECTIONS } from "@/lib/types";

/** Section order and visibility. Drives both the preview and the DOCX. */
export function SectionArranger({
  resume,
  patch,
  onClose,
}: {
  resume: Resume;
  patch: (p: Partial<Resume>) => void;
  onClose: () => void;
}) {
  function reorder(activeId: string, overId: string) {
    const from = resume.sections.findIndex((s) => s.key === activeId);
    const to = resume.sections.findIndex((s) => s.key === overId);
    if (from < 0 || to < 0) return;
    patch({ sections: move(resume.sections, from, to) });
  }

  function toggle(key: string, visible: boolean) {
    patch({
      sections: resume.sections.map((s) => (s.key === key ? { ...s, visible } : s)),
    });
  }

  const count = (s: ResumeSection): string => {
    switch (s.key) {
      case "summary":
        return `${resume.summaryBlocks.length} points`;
      case "skills":
        return `${resume.skillGroups.reduce((n, g) => n + g.skills.length, 0)} skills`;
      case "projects":
        return `${resume.projects.length} projects`;
      case "experience":
        return `${resume.experience.length} roles`;
      case "certifications":
        return `${resume.certifications.length} items`;
      case "education":
        return resume.education ? "1 entry" : "empty";
      default:
        return "Name, designation, experience";
    }
  };

  return (
    <div className="flex h-full flex-col">
      <div className="border-b border-line px-4 py-3">
        <h2 className="font-display text-sm font-semibold text-ink-900">Arrange sections</h2>
        <p className="mt-0.5 text-xs text-ink-500">
          Drag to reorder. Hidden sections are excluded from the preview and the download.
        </p>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto p-3">
        <DragBoard onDrop={() => undefined} onSort={(_, a, b) => reorder(a, b)}>
          <div className="flex flex-col gap-1.5">
            {resume.sections.map((s, i) => (
              <SortableRow
                key={s.key}
                id={s.key}
                listId="sections"
                label={s.label}
                handleAlign="center"
                className={cx(
                  "items-center rounded-[6px] border px-1 py-2 transition-colors duration-[180ms]",
                  s.visible ? "border-line bg-white" : "border-dashed border-line bg-line-soft/60",
                )}
              >
                <div className="flex items-center gap-2 pr-2">
                  <span className="w-4 shrink-0 text-center font-display text-[11px] tabular-nums text-ink-400">
                    {i + 1}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span
                      className={cx(
                        "block truncate font-display text-[13px] font-medium",
                        s.visible ? "text-ink-900" : "text-ink-500",
                      )}
                    >
                      {s.label}
                    </span>
                    <span className="block truncate text-[11px] text-ink-500">{count(s)}</span>
                  </span>
                  <span className="shrink-0 text-ink-400">
                    {s.visible ? <IconEye size={14} /> : <IconEyeOff size={14} />}
                  </span>
                  <Toggle
                    checked={s.visible}
                    onChange={(v) => toggle(s.key, v)}
                    label={`${s.visible ? "Hide" : "Show"} ${s.label}`}
                  />
                </div>
              </SortableRow>
            ))}
          </div>
        </DragBoard>
      </div>

      <div className="flex items-center justify-between gap-2 border-t border-line p-3">
        <Button
          size="sm"
          tone="ghost"
          icon={<IconRefresh size={14} />}
          onClick={() => patch({ sections: DEFAULT_SECTIONS.map((s) => ({ ...s })) })}
        >
          Reset order
        </Button>
        <Button size="sm" tone="primary" onClick={onClose}>
          Done
        </Button>
      </div>
    </div>
  );
}
