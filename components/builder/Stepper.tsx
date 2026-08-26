"use client";

import { cx } from "@/lib/utils";
import { IconCheck } from "@/components/ui/Icon";

export interface Step {
  id: number;
  label: string;
}

export const BUILDER_STEPS: Step[] = [
  { id: 1, label: "Basic Information" },
  { id: 2, label: "Skills & Summary" },
  { id: 3, label: "Project Details" },
  { id: 4, label: "Preview" },
];

export function Stepper({
  current,
  furthest,
  onSelect,
}: {
  current: number;
  /** How far the recruiter has reached — later steps stay reachable. */
  furthest: number;
  onSelect: (step: number) => void;
}) {
  return (
    <nav aria-label="Resume builder progress" className="w-full">
      {/* w-max keeps every step at its natural size; the wrapper scrolls
          horizontally on narrow screens rather than overlapping labels. */}
      <ol className="mx-auto flex w-max items-center gap-0">
        {BUILDER_STEPS.map((step, i) => {
          const active = step.id === current;
          const done = step.id < current;
          const reachable = step.id <= furthest;
          return (
            <li key={step.id} className="flex shrink-0 items-center">
              <button
                type="button"
                disabled={!reachable}
                onClick={() => onSelect(step.id)}
                aria-current={active ? "step" : undefined}
                className={cx(
                  "press flex items-center gap-2 rounded-full border py-1.5 pl-4 pr-2 transition-all duration-[180ms]",
                  active
                    ? "border-brand-600 bg-white text-brand-700 shadow-[0_0_0_3px_var(--color-brand-50)]"
                    : done
                      ? "border-transparent text-ink-700 hover:bg-line-soft"
                      : reachable
                        ? "border-transparent text-ink-500 hover:bg-line-soft hover:text-ink-800"
                        : "cursor-not-allowed border-transparent text-ink-400",
                )}
              >
                <span
                  className={cx(
                    "whitespace-nowrap font-display text-[13px]",
                    active ? "font-semibold" : "font-medium",
                  )}
                >
                  {step.label}
                </span>
                <span
                  className={cx(
                    "flex size-6 shrink-0 items-center justify-center rounded-full border text-[11px] font-semibold tabular-nums transition-colors duration-[180ms]",
                    active
                      ? "border-brand-600 bg-brand-600 text-white"
                      : done
                        ? "border-success-line bg-success-bg text-success-fg"
                        : "border-line bg-white text-ink-500",
                  )}
                >
                  {done ? <IconCheck size={12} strokeWidth={2.6} /> : step.id}
                </span>
              </button>

              {i < BUILDER_STEPS.length - 1 && (
                <span className="mx-1 hidden h-px w-8 shrink-0 overflow-hidden bg-line sm:block lg:w-14">
                  <span
                    className={cx(
                      "block h-full bg-brand-500 transition-transform duration-[260ms] ease-[var(--ease-out-soft)] origin-left",
                      step.id < current ? "scale-x-100" : "scale-x-0",
                    )}
                  />
                </span>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
