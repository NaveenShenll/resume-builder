"use client";

import { useMemo, useState } from "react";
import { cx, EXPERIENCE_BANDS, type DatePreset } from "@/lib/utils";
import { useStore } from "@/lib/store";
import { Button, Checkbox, Popover, SearchInput } from "@/components/ui/Primitives";
import { IconFilter, IconClose } from "@/components/ui/Icon";

export interface Filters {
  clientIds: string[];
  designations: string[];
  bands: string[];
  statuses: string[];
  datePreset: DatePreset;
  dateFrom: string;
  dateTo: string;
}

export const EMPTY_FILTERS: Filters = {
  clientIds: [],
  designations: [],
  bands: [],
  statuses: [],
  datePreset: "any",
  dateFrom: "",
  dateTo: "",
};

export function countActiveFilters(f: Filters): number {
  return (
    f.clientIds.length +
    f.designations.length +
    f.bands.length +
    f.statuses.length +
    (f.datePreset === "any" ? 0 : 1)
  );
}

type Tab = "client" | "designation" | "experience" | "status" | "date";

const TABS: { id: Tab; label: string }[] = [
  { id: "client", label: "Client" },
  { id: "designation", label: "Designation" },
  { id: "experience", label: "Experience (Years)" },
  { id: "status", label: "Status" },
  { id: "date", label: "Date Submitted" },
];

const DATE_PRESETS: { id: DatePreset; label: string }[] = [
  { id: "any", label: "Any time" },
  { id: "today", label: "Today" },
  { id: "week", label: "This week" },
  { id: "month", label: "This month" },
  { id: "custom", label: "Custom range" },
];

const STATUSES = ["Draft", "Ready", "Submitted", "Archived"];

export function FilterPanel({
  filters,
  onApply,
}: {
  filters: Filters;
  onApply: (f: Filters) => void;
}) {
  const { clients, resumes } = useStore();
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<Tab>("client");
  const [draft, setDraft] = useState<Filters>(filters);
  const [query, setQuery] = useState("");

  const designations = useMemo(
    () => Array.from(new Set(resumes.map((r) => r.designation))).sort(),
    [resumes],
  );

  const activeCount = countActiveFilters(filters);

  function openPanel() {
    setDraft(filters);
    setQuery("");
    setOpen(true);
  }

  function toggle(key: "clientIds" | "designations" | "bands" | "statuses", value: string) {
    setDraft((d) => {
      const list = d[key];
      return {
        ...d,
        [key]: list.includes(value) ? list.filter((v) => v !== value) : [...list, value],
      };
    });
  }

  const listFor = (): { value: string; label: string; sub?: string }[] => {
    if (tab === "client")
      return clients.map((c) => ({ value: c.id, label: c.name, sub: c.industry }));
    if (tab === "designation") return designations.map((d) => ({ value: d, label: d }));
    if (tab === "experience")
      return EXPERIENCE_BANDS.map((b) => ({ value: b.id, label: b.label }));
    if (tab === "status") return STATUSES.map((s) => ({ value: s, label: s }));
    return [];
  };

  const keyFor = (): "clientIds" | "designations" | "bands" | "statuses" =>
    tab === "client"
      ? "clientIds"
      : tab === "designation"
        ? "designations"
        : tab === "experience"
          ? "bands"
          : "statuses";

  const filtered = listFor().filter((o) =>
    query.trim() ? o.label.toLowerCase().includes(query.trim().toLowerCase()) : true,
  );

  return (
    <div className="relative">
      <Button
        icon={<IconFilter size={15} />}
        onClick={() => (open ? setOpen(false) : openPanel())}
        aria-expanded={open}
        className={cx(activeCount > 0 && "border-brand-400 text-brand-700")}
      >
        Filters
        {activeCount > 0 && (
          <span className="ml-1 inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-brand-600 px-1 text-[11px] font-semibold text-white">
            {activeCount}
          </span>
        )}
      </Button>

      <Popover open={open} onClose={() => setOpen(false)} align="right" className="w-[min(560px,calc(100vw-32px))]">
        <div className="flex items-center justify-between border-b border-line px-4 py-3">
          <h2 className="font-display text-sm font-semibold text-ink-900">Filter options</h2>
          <button
            type="button"
            onClick={() => setOpen(false)}
            aria-label="Close filters"
            className="press flex size-6 items-center justify-center rounded-full text-ink-400 hover:bg-line-soft hover:text-ink-700"
          >
            <IconClose size={14} />
          </button>
        </div>

        <div className="flex min-h-[264px]">
          {/* Category rail */}
          <div className="w-[180px] shrink-0 border-r border-line py-2">
            {TABS.map((t) => {
              const active = tab === t.id;
              const count =
                t.id === "client"
                  ? draft.clientIds.length
                  : t.id === "designation"
                    ? draft.designations.length
                    : t.id === "experience"
                      ? draft.bands.length
                      : t.id === "status"
                        ? draft.statuses.length
                        : draft.datePreset === "any"
                          ? 0
                          : 1;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => {
                    setTab(t.id);
                    setQuery("");
                  }}
                  aria-current={active}
                  className={cx(
                    "flex w-full items-center gap-2 border-l-2 px-4 py-2.5 text-left text-[13px] transition-colors duration-[120ms]",
                    active
                      ? "border-brand-600 bg-brand-50 font-medium text-brand-700"
                      : "border-transparent text-ink-600 hover:bg-line-soft hover:text-ink-900",
                  )}
                >
                  <span className="flex-1 truncate">{t.label}</span>
                  {count > 0 && (
                    <span className="inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-brand-600 px-1 text-[10px] font-semibold text-white">
                      {count}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {/* Options */}
          <div className="flex min-w-0 flex-1 flex-col p-4">
            {tab === "date" ? (
              <div className="flex flex-col gap-3">
                <div className="flex flex-col gap-1.5">
                  {DATE_PRESETS.map((p) => (
                    <label
                      key={p.id}
                      className="flex cursor-pointer items-center gap-2 text-sm text-ink-700"
                    >
                      <input
                        type="radio"
                        name="date-preset"
                        checked={draft.datePreset === p.id}
                        onChange={() => setDraft((d) => ({ ...d, datePreset: p.id }))}
                        className="size-4 accent-[var(--color-brand-600)]"
                      />
                      {p.label}
                    </label>
                  ))}
                </div>
                {draft.datePreset === "custom" && (
                  <div className="animate-fade grid grid-cols-2 gap-3 border-t border-line pt-3">
                    <label className="flex flex-col gap-1 text-xs font-medium text-ink-700">
                      From
                      <input
                        type="date"
                        value={draft.dateFrom}
                        onChange={(e) => setDraft((d) => ({ ...d, dateFrom: e.target.value }))}
                        className="h-9 rounded-[6px] border border-line px-2 text-sm text-ink-900 focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-600/25"
                      />
                    </label>
                    <label className="flex flex-col gap-1 text-xs font-medium text-ink-700">
                      To
                      <input
                        type="date"
                        value={draft.dateTo}
                        onChange={(e) => setDraft((d) => ({ ...d, dateTo: e.target.value }))}
                        className="h-9 rounded-[6px] border border-line px-2 text-sm text-ink-900 focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-600/25"
                      />
                    </label>
                  </div>
                )}
              </div>
            ) : (
              <>
                {(tab === "client" || tab === "designation") && (
                  <SearchInput
                    value={query}
                    onValueChange={setQuery}
                    placeholder={tab === "client" ? "Search client" : "Search designation"}
                    className="mb-3"
                  />
                )}
                <div className="-mr-2 max-h-[196px] flex-1 overflow-y-auto pr-2">
                  {filtered.length === 0 ? (
                    <p className="px-1 py-6 text-center text-sm text-ink-500">
                      No matches for “{query}”.
                    </p>
                  ) : (
                    <div className="flex flex-col gap-2.5">
                      {filtered.map((o) => (
                        <Checkbox
                          key={o.value}
                          checked={draft[keyFor()].includes(o.value)}
                          onChange={() => toggle(keyFor(), o.value)}
                          label={o.label}
                        />
                      ))}
                    </div>
                  )}
                </div>
              </>
            )}
          </div>
        </div>

        <div className="flex items-center justify-between gap-2 border-t border-line px-4 py-3">
          <Button
            tone="ghost"
            size="sm"
            onClick={() => setDraft(EMPTY_FILTERS)}
            disabled={countActiveFilters(draft) === 0}
          >
            Clear all
          </Button>
          <div className="flex items-center gap-2">
            <Button size="sm" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button
              tone="primary"
              size="sm"
              onClick={() => {
                onApply(draft);
                setOpen(false);
              }}
            >
              Apply
            </Button>
          </div>
        </div>
      </Popover>
    </div>
  );
}
