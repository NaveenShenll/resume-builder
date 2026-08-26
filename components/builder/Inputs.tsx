"use client";

import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { cx, matches, normalizeKey } from "@/lib/utils";
import { Button, Chip, Popover, SearchInput } from "@/components/ui/Primitives";
import { IconChevronDown, IconPlus, IconSearch } from "@/components/ui/Icon";

/* ============================================================
   AUTO-GROWING TEXTAREA
   Used everywhere resume copy is edited, so a long bullet never
   hides behind a scrollbar inside a small box.
   ============================================================ */

export function AutoTextarea({
  value,
  onChange,
  placeholder,
  className,
  ariaLabel,
  minRows = 1,
  onBlur,
}: {
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  className?: string;
  ariaLabel: string;
  minRows?: number;
  onBlur?: () => void;
}) {
  const ref = useRef<HTMLTextAreaElement>(null);

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${el.scrollHeight}px`;
  }, [value]);

  return (
    <textarea
      ref={ref}
      rows={minRows}
      value={value}
      aria-label={ariaLabel}
      placeholder={placeholder}
      onChange={(e) => onChange(e.target.value)}
      onBlur={onBlur}
      className={cx(
        "w-full resize-none overflow-hidden rounded-[6px] border border-transparent bg-transparent px-2 py-1.5 text-[13px] leading-relaxed text-ink-800",
        "transition-colors duration-[120ms] placeholder:text-ink-400",
        "hover:border-line hover:bg-white focus:border-brand-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-brand-600/20",
        className,
      )}
    />
  );
}

/* ============================================================
   TOKEN PICKER
   Searchable multi-select over a master list, with manual entry.
   Used for a project's technology stack.
   ============================================================ */

export function TokenPicker({
  label,
  options,
  selected,
  onChange,
  placeholder = "Search technology",
  allowCreate = true,
  onCreate,
}: {
  label: string;
  options: string[];
  selected: string[];
  onChange: (next: string[]) => void;
  placeholder?: string;
  allowCreate?: boolean;
  onCreate?: (value: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const id = useId();

  const available = options.filter((o) => !selected.some((s) => normalizeKey(s) === normalizeKey(o)));
  const filtered = available.filter((o) => matches(o, query));
  const canCreate =
    allowCreate &&
    query.trim().length > 0 &&
    ![...options, ...selected].some((o) => normalizeKey(o) === normalizeKey(query));

  function add(value: string) {
    if (selected.some((s) => normalizeKey(s) === normalizeKey(value))) return;
    onChange([...selected, value.trim()]);
  }

  return (
    <div className="relative">
      {/* A div, not a button: each chip carries its own remove button, and a
          button may not contain another button. */}
      <div
        className={cx(
          "flex min-h-10 w-full items-center gap-1.5 rounded-[6px] border bg-white px-2 py-1.5 transition-colors duration-[120ms]",
          open ? "border-brand-500 ring-2 ring-brand-600/20" : "border-line hover:border-ink-300",
        )}
      >
        <div className="flex min-w-0 flex-1 flex-wrap items-center gap-1.5">
          {selected.map((s) => (
            <Chip key={s} onRemove={() => onChange(selected.filter((v) => v !== s))}>
              {s}
            </Chip>
          ))}
          <button
            type="button"
            id={id}
            onClick={() => setOpen((o) => !o)}
            aria-expanded={open}
            aria-label={
              selected.length === 0
                ? `Select ${label.toLowerCase()}`
                : `Add another ${label.toLowerCase()}`
            }
            className={cx(
              "press rounded-[4px] px-1 py-1 text-left text-sm",
              selected.length === 0
                ? "flex-1 text-ink-400 hover:text-ink-600"
                : "font-display text-xs font-medium text-brand-600 hover:bg-brand-50",
            )}
          >
            {selected.length === 0 ? `Select ${label.toLowerCase()}` : "+ Add"}
          </button>
        </div>
        <button
          type="button"
          onClick={() => setOpen((o) => !o)}
          aria-expanded={open}
          aria-label={`${open ? "Close" : "Open"} ${label.toLowerCase()} list`}
          className="press flex size-6 shrink-0 items-center justify-center rounded text-ink-500 hover:bg-line-soft hover:text-ink-800"
        >
          <IconChevronDown
            size={16}
            className={cx("transition-transform duration-[180ms]", open && "rotate-180")}
          />
        </button>
      </div>

      <Popover open={open} onClose={() => setOpen(false)} className="w-full min-w-[260px] p-3">
        <p className="mb-2 font-display text-xs font-medium uppercase tracking-wide text-ink-500">
          Filter {label}
        </p>
        <SearchInput value={query} onValueChange={setQuery} placeholder={placeholder} autoFocus />
        <div className="-mr-1 mt-3 max-h-[216px] overflow-y-auto pr-1">
          {filtered.length === 0 && !canCreate ? (
            <p className="py-6 text-center text-[13px] text-ink-500">
              {available.length === 0 ? "Everything is already selected." : `No match for “${query}”.`}
            </p>
          ) : (
            <div className="flex flex-col">
              {filtered.map((o) => (
                <button
                  key={o}
                  type="button"
                  onClick={() => {
                    add(o);
                    setQuery("");
                  }}
                  className="press flex items-center justify-between gap-2 rounded-[6px] px-2 py-2 text-left text-[13px] text-ink-700 hover:bg-brand-50 hover:text-brand-800"
                >
                  <span className="truncate">{o}</span>
                  <IconPlus size={13} className="shrink-0 text-ink-400" />
                </button>
              ))}
            </div>
          )}
        </div>
        {canCreate && (
          <div className="mt-2 border-t border-line pt-2">
            <Button
              tone="outline-brand"
              size="sm"
              icon={<IconPlus size={14} />}
              className="w-full"
              onClick={() => {
                add(query);
                onCreate?.(query.trim());
                setQuery("");
              }}
            >
              Add “{query.trim()}”
            </Button>
          </div>
        )}
      </Popover>
    </div>
  );
}

/* ============================================================
   COMBOBOX — single-select with search, used for employee and client
   ============================================================ */

export function Combobox<T extends { id: string }>({
  label,
  items,
  value,
  onSelect,
  getLabel,
  getSub,
  placeholder = "Search",
  emptyLabel = "Select",
  footer,
  invalid,
}: {
  label: string;
  items: T[];
  value: string;
  onSelect: (id: string) => void;
  getLabel: (item: T) => string;
  getSub?: (item: T) => string;
  placeholder?: string;
  emptyLabel?: string;
  footer?: React.ReactNode;
  invalid?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const current = items.find((i) => i.id === value);

  const filtered = items.filter(
    (i) => matches(getLabel(i), query) || (getSub ? matches(getSub(i), query) : false),
  );

  useEffect(() => {
    if (!open) setQuery("");
  }, [open]);

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-label={label}
        aria-invalid={invalid || undefined}
        className={cx(
          "flex h-10 w-full items-center gap-2 rounded-[6px] border bg-white px-3 text-left text-sm transition-colors duration-[120ms]",
          open
            ? "border-brand-500 ring-2 ring-brand-600/20"
            : invalid
              ? "border-danger"
              : "border-line hover:border-ink-300",
        )}
      >
        <span className={cx("min-w-0 flex-1 truncate", current ? "text-ink-900" : "text-ink-400")}>
          {current ? getLabel(current) : emptyLabel}
        </span>
        <IconChevronDown
          size={16}
          className={cx("shrink-0 text-ink-500 transition-transform duration-[180ms]", open && "rotate-180")}
        />
      </button>

      <Popover open={open} onClose={() => setOpen(false)} className="w-full min-w-[280px] p-3">
        <SearchInput value={query} onValueChange={setQuery} placeholder={placeholder} autoFocus />
        <div className="-mr-1 mt-3 max-h-[248px] overflow-y-auto pr-1">
          {filtered.length === 0 ? (
            <p className="py-6 text-center text-[13px] text-ink-500">No match for “{query}”.</p>
          ) : (
            <div className="flex flex-col">
              {filtered.map((i) => {
                const active = i.id === value;
                return (
                  <button
                    key={i.id}
                    type="button"
                    onClick={() => {
                      onSelect(i.id);
                      setOpen(false);
                    }}
                    aria-current={active}
                    className={cx(
                      "press flex flex-col items-start gap-0.5 rounded-[6px] px-2 py-2 text-left",
                      active ? "bg-brand-50 text-brand-800" : "text-ink-700 hover:bg-line-soft",
                    )}
                  >
                    <span className="font-display text-[13px] font-medium">{getLabel(i)}</span>
                    {getSub && <span className="text-xs text-ink-500">{getSub(i)}</span>}
                  </button>
                );
              })}
            </div>
          )}
        </div>
        {footer && <div className="mt-2 border-t border-line pt-2">{footer}</div>}
      </Popover>
    </div>
  );
}

/* ============================================================
   PICKER PANEL — the searchable master list a recruiter drags from
   ============================================================ */

export function PickerPanel({
  title,
  hint,
  query,
  onQueryChange,
  placeholder,
  resultCount,
  totalCount,
  children,
  createAction,
  emptyLabel,
}: {
  title: string;
  hint?: string;
  query: string;
  onQueryChange: (v: string) => void;
  placeholder: string;
  resultCount: number;
  totalCount: number;
  children: React.ReactNode;
  createAction?: React.ReactNode;
  emptyLabel?: string;
}) {
  return (
    <div className="flex min-h-0 flex-col rounded-[8px] border border-line bg-white">
      <div className="border-b border-line px-4 py-3">
        <div className="flex items-baseline justify-between gap-2">
          <h3 className="font-display text-[13px] font-semibold text-ink-900">{title}</h3>
          <span className="shrink-0 text-[11px] tabular-nums text-ink-500">
            {query.trim() ? `${resultCount} of ${totalCount}` : `${totalCount} available`}
          </span>
        </div>
        {hint && <p className="mt-0.5 text-xs text-ink-500">{hint}</p>}
      </div>
      <div className="border-b border-line p-3">
        <SearchInput value={query} onValueChange={onQueryChange} placeholder={placeholder} />
      </div>
      <div className="min-h-0 max-h-[360px] flex-1 overflow-y-auto p-2 @[560px]:max-h-[460px]">
        {resultCount === 0 ? (
          <div className="flex flex-col items-center gap-2 px-3 py-8 text-center">
            <IconSearch size={20} className="text-ink-300" />
            <p className="text-[13px] text-ink-600">
              {query.trim() ? `No results for “${query}”.` : (emptyLabel ?? "Nothing available.")}
            </p>
            {createAction}
          </div>
        ) : (
          children
        )}
      </div>
      {resultCount > 0 && createAction && (
        <div className="border-t border-line p-3">{createAction}</div>
      )}
    </div>
  );
}
