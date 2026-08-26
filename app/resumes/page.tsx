"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { useStore } from "@/lib/store";
import { PageHeader, MemoryNotice } from "@/components/shell/AppShell";
import {
  Button,
  Card,
  EmptyState,
  IconButton,
  Modal,
  Popover,
  SearchInput,
  Select,
  StatusPill,
  Tooltip,
} from "@/components/ui/Primitives";
import {
  IconChevronLeft,
  IconChevronRight,
  IconEdit,
  IconEye,
  IconPlus,
  IconRefresh,
  IconSort,
  IconTrash,
  IconMoreVertical,
  IconCopy,
} from "@/components/ui/Icon";
import {
  EMPTY_FILTERS,
  FilterPanel,
  countActiveFilters,
  type Filters,
} from "@/components/resumes/FilterPanel";
import {
  avatarTint,
  cx,
  formatDate,
  experienceText,
  inBand,
  inDateRange,
  initials,
  matches,
} from "@/lib/utils";
import type { Resume } from "@/lib/types";

type SortKey = "employee" | "designation" | "experience" | "client" | "date" | "status";
type SortDir = "asc" | "desc";

export default function ResumeListPage() {
  const { resumes, clients, deleteResume, notify } = useStore();

  const [query, setQuery] = useState("");
  const [filters, setFilters] = useState<Filters>(EMPTY_FILTERS);
  const [sort, setSort] = useState<{ key: SortKey; dir: SortDir }>({ key: "date", dir: "desc" });
  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = useState(10);
  const [pendingDelete, setPendingDelete] = useState<Resume | null>(null);
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);

  const clientName = (id: string) => clients.find((c) => c.id === id)?.name ?? "—";

  const filtered = useMemo(() => {
    const rows = resumes.filter((r) => {
      const searchHit =
        matches(r.employeeName, query) ||
        matches(clientName(r.clientId), query) ||
        matches(r.designation, query) ||
        matches(r.employeeCode, query);
      if (!searchHit) return false;
      if (filters.clientIds.length && !filters.clientIds.includes(r.clientId)) return false;
      if (filters.designations.length && !filters.designations.includes(r.designation)) return false;
      if (
        filters.bands.length &&
        !filters.bands.some((b) => inBand(r.experienceYears, r.experienceMonths, b))
      )
        return false;
      if (filters.statuses.length && !filters.statuses.includes(r.status)) return false;
      if (!inDateRange(r.submissionDate, filters.datePreset, filters.dateFrom, filters.dateTo))
        return false;
      return true;
    });

    const dir = sort.dir === "asc" ? 1 : -1;
    return rows.slice().sort((a, b) => {
      switch (sort.key) {
        case "employee":
          return a.employeeName.localeCompare(b.employeeName) * dir;
        case "designation":
          return a.designation.localeCompare(b.designation) * dir;
        case "experience":
          return (
            (a.experienceYears + a.experienceMonths / 12 -
              (b.experienceYears + b.experienceMonths / 12)) *
            dir
          );
        case "client":
          return clientName(a.clientId).localeCompare(clientName(b.clientId)) * dir;
        case "status":
          return a.status.localeCompare(b.status) * dir;
        case "date":
        default: {
          const av = a.submissionDate ? new Date(a.submissionDate).getTime() : 0;
          const bv = b.submissionDate ? new Date(b.submissionDate).getTime() : 0;
          return (av - bv) * dir;
        }
      }
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [resumes, clients, query, filters, sort]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / perPage));
  const safePage = Math.min(page, totalPages);
  const start = (safePage - 1) * perPage;
  const rows = filtered.slice(start, start + perPage);
  const activeFilterCount = countActiveFilters(filters);
  const isFiltered = activeFilterCount > 0 || query.trim().length > 0;

  function resetAll() {
    setQuery("");
    setFilters(EMPTY_FILTERS);
    setPage(1);
  }

  function toggleSort(key: SortKey) {
    setSort((s) => (s.key === key ? { key, dir: s.dir === "asc" ? "desc" : "asc" } : { key, dir: "asc" }));
    setPage(1);
  }

  function confirmDelete() {
    if (!pendingDelete) return;
    deleteResume(pendingDelete.id);
    notify(
      "success",
      "Resume deleted",
      `${pendingDelete.employeeName} — ${pendingDelete.designation}. Employee, skill and project masters are unchanged.`,
    );
    setPendingDelete(null);
  }

  return (
    <>
      <PageHeader
        title="Resumes"
        subtitle="Client-specific resume profiles built from employee master records."
      />

      <div className="px-5 py-4">
        <div>
          <Card padded={false} className="overflow-visible">
            {/* Toolbar */}
            <div className="flex flex-col gap-3 border-b border-line p-4 lg:flex-row lg:items-center">
              <SearchInput
                value={query}
                onValueChange={(v) => {
                  setQuery(v);
                  setPage(1);
                }}
                placeholder="Search employee, client or designation"
                label="Search resumes"
                className="w-full lg:max-w-[320px]"
              />
              <div className="flex flex-1 flex-wrap items-center justify-end gap-2">
                {isFiltered && (
                  <Button
                    tone="ghost"
                    icon={<IconRefresh size={15} />}
                    onClick={resetAll}
                    className="animate-fade"
                  >
                    Reset filters
                  </Button>
                )}
                <FilterPanel
                  filters={filters}
                  onApply={(f) => {
                    setFilters(f);
                    setPage(1);
                  }}
                />
                <Link
                  href="/resumes/create"
                  className="press inline-flex h-10 items-center gap-1 rounded-[6px] border border-brand-600 bg-brand-600 px-4 font-display text-sm font-medium text-white shadow-[0_1px_2px_rgba(16,24,40,0.08)] hover:border-brand-700 hover:bg-brand-700"
                >
                  <IconPlus size={16} />
                  Create Resume
                </Link>
              </div>
            </div>

            {/* Result summary */}
            {isFiltered && (
              <div className="animate-fade flex items-center gap-2 border-b border-line bg-brand-50/60 px-4 py-2">
                <p className="text-[13px] text-brand-800">
                  <strong className="font-semibold">{filtered.length}</strong>{" "}
                  {filtered.length === 1 ? "resume matches" : "resumes match"} the current search and
                  filters.
                </p>
              </div>
            )}

            {/* Table */}
            <div className="overflow-x-auto">
              <table className="w-full min-w-[1080px] border-collapse text-left">
                <caption className="sr-only">
                  Resume profiles with employee, designation, experience, client, submission date and
                  status.
                </caption>
                <thead>
                  <tr className="bg-line-soft">
                    <Th className="w-14 pl-6">#</Th>
                    <Th sortable active={sort.key === "employee"} dir={sort.dir} onSort={() => toggleSort("employee")}>
                      Employee
                    </Th>
                    <Th sortable active={sort.key === "designation"} dir={sort.dir} onSort={() => toggleSort("designation")}>
                      Designation
                    </Th>
                    <Th sortable active={sort.key === "experience"} dir={sort.dir} onSort={() => toggleSort("experience")}>
                      Experience
                    </Th>
                    <Th sortable active={sort.key === "client"} dir={sort.dir} onSort={() => toggleSort("client")}>
                      Client
                    </Th>
                    <Th sortable active={sort.key === "date"} dir={sort.dir} onSort={() => toggleSort("date")}>
                      Date Submitted
                    </Th>
                    <Th sortable active={sort.key === "status"} dir={sort.dir} onSort={() => toggleSort("status")}>
                      Status
                    </Th>
                    <Th className="w-[132px] pr-6 text-right">Actions</Th>
                  </tr>
                </thead>
                <tbody className="stagger-rows">
                  {rows.map((r, i) => (
                    <tr
                      key={r.id}
                      className={cx(
                        "group border-b border-line last:border-b-0 transition-colors duration-[120ms] hover:bg-brand-50/40",
                        r.status === "Draft" && "opacity-60 grayscale",
                        openMenuId === r.id && "relative z-50"
                      )}
                    >
                      <td className="py-3 pl-6 pr-2 align-middle text-[13px] tabular-nums text-ink-500">
                        {start + i + 1}
                      </td>
                      <td className="px-4 py-3 align-middle">
                        <div className="flex items-center gap-3">
                          <span
                            className={cx(
                              "flex size-9 shrink-0 items-center justify-center rounded-full font-display text-xs font-semibold",
                              avatarTint(r.employeeName),
                            )}
                            aria-hidden="true"
                          >
                            {initials(r.employeeName)}
                          </span>
                          <span className="min-w-0">
                            <Link
                              href={`/resumes/${r.id}/view`}
                              className="block truncate font-display text-sm font-medium text-ink-900 hover:text-brand-700 hover:underline"
                            >
                              {r.employeeName}
                            </Link>
                            <span className="block truncate text-xs text-ink-500">
                              {r.employeeCode}
                            </span>
                          </span>
                        </div>
                      </td>
                      <td className="px-4 py-3 align-middle text-sm text-ink-700">
                        {r.designation}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 align-middle text-sm tabular-nums text-ink-700">
                        {experienceText(r)}
                      </td>
                      <td className="px-4 py-3 align-middle text-sm text-ink-700">
                        {clientName(r.clientId)}
                      </td>
                      <td className="px-4 py-3 align-middle">
                        <span
                          className={cx(
                            "text-sm tabular-nums",
                            r.submissionDate ? "text-ink-700" : "text-ink-400",
                          )}
                        >
                          {formatDate(r.submissionDate)}
                        </span>
                      </td>
                      <td className="px-4 py-3 align-middle">
                        <StatusPill status={r.status} />
                      </td>
                      <td className="py-3 pl-4 pr-6 align-middle">
                        <ResumeRowActions
                          resume={r}
                          open={openMenuId === r.id}
                          onToggle={(isOpen) => setOpenMenuId(isOpen ? r.id : null)}
                          onDelete={() => setPendingDelete(r)}
                        />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {rows.length === 0 && (
              <div className="border-t border-line">
                {isFiltered ? (
                  <EmptyState
                    title="No resumes match these filters"
                    detail="Try a different search term, or reset the filters to see every resume."
                    action={
                      <Button icon={<IconRefresh size={15} />} onClick={resetAll}>
                        Reset filters
                      </Button>
                    }
                  />
                ) : (
                  <EmptyState
                    title="No records found"
                    detail="Create the first client-specific resume from an employee master record."
                    action={
                      <Link
                        href="/resumes/create"
                        className="press inline-flex h-10 items-center gap-1 rounded-[6px] bg-brand-600 px-4 font-display text-sm font-medium text-white hover:bg-brand-700"
                      >
                        <IconPlus size={16} />
                        Create Resume
                      </Link>
                    }
                  />
                )}
              </div>
            )}

            {/* Pagination */}
            {filtered.length > 0 && (
              <div className="flex flex-col gap-3 border-t border-line px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
                <label className="flex items-center gap-2 text-[13px] text-ink-600">
                  Rows per page
                  <Select
                    value={String(perPage)}
                    onChange={(e) => {
                      setPerPage(Number(e.target.value));
                      setPage(1);
                    }}
                    className="!h-8 w-[72px] !text-[13px]"
                    aria-label="Rows per page"
                  >
                    {[10, 25, 50].map((n) => (
                      <option key={n} value={n}>
                        {n}
                      </option>
                    ))}
                  </Select>
                </label>

                <div className="flex items-center gap-3">
                  <p className="text-[13px] tabular-nums text-ink-600">
                    {start + 1} – {Math.min(start + perPage, filtered.length)} of {filtered.length}
                  </p>
                  <nav aria-label="Pagination" className="flex items-center gap-1">
                    <IconButton
                      label="Previous page"
                      size={28}
                      disabled={safePage === 1}
                      onClick={() => setPage((p) => Math.max(1, p - 1))}
                    >
                      <IconChevronLeft size={14} />
                    </IconButton>
                    {pageNumbers(safePage, totalPages).map((n, idx) =>
                      n === "…" ? (
                        <span key={`gap-${idx}`} className="px-1 text-sm text-ink-400">
                          …
                        </span>
                      ) : (
                        <button
                          key={n}
                          type="button"
                          onClick={() => setPage(n)}
                          aria-current={n === safePage ? "page" : undefined}
                          className={cx(
                            "press flex size-7 items-center justify-center rounded-[6px] text-[13px] font-medium tabular-nums",
                            n === safePage
                              ? "bg-brand-50 text-brand-700 ring-1 ring-brand-200"
                              : "text-ink-600 hover:bg-line-soft hover:text-ink-900",
                          )}
                        >
                          {n}
                        </button>
                      ),
                    )}
                    <IconButton
                      label="Next page"
                      size={28}
                      disabled={safePage === totalPages}
                      onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                    >
                      <IconChevronRight size={14} />
                    </IconButton>
                  </nav>
                </div>
              </div>
            )}
          </Card>

          <MemoryNotice className="mt-4" />
        </div>
      </div>

      <Modal
        open={pendingDelete !== null}
        onClose={() => setPendingDelete(null)}
        tone="danger"
        title="Delete this resume?"
        description={
          pendingDelete
            ? `${pendingDelete.employeeName} — ${pendingDelete.designation}. This removes the resume only. The employee record, master skills, master projects and templates are not affected.`
            : undefined
        }
        footer={
          <>
            <Button onClick={() => setPendingDelete(null)}>Cancel</Button>
            <Button tone="danger" onClick={confirmDelete} data-autofocus>
              Delete
            </Button>
          </>
        }
      />
    </>
  );
}

/* ---------------- table header cell ---------------- */

function Th({
  children,
  className,
  sortable,
  active,
  dir,
  onSort,
}: {
  children: React.ReactNode;
  className?: string;
  sortable?: boolean;
  active?: boolean;
  dir?: SortDir;
  onSort?: () => void;
}) {
  return (
    <th
      scope="col"
      aria-sort={active ? (dir === "asc" ? "ascending" : "descending") : undefined}
      className={cx(
        "whitespace-nowrap border-b border-line px-4 py-2.5 text-[13px] font-medium text-ink-600",
        className,
      )}
    >
      {sortable ? (
        <button
          type="button"
          onClick={onSort}
          className={cx(
            "press -mx-1 inline-flex items-center gap-1 rounded px-1 py-0.5 hover:text-ink-900",
            active && "text-brand-700",
          )}
        >
          {children}
          <IconSort
            size={12}
            className={cx(
              "transition-transform duration-[180ms]",
              active ? "text-brand-600" : "text-ink-400",
              active && dir === "desc" && "rotate-180",
            )}
          />
        </button>
      ) : (
        children
      )}
    </th>
  );
}

function pageNumbers(current: number, total: number): (number | "…")[] {
  if (total <= 5) return Array.from({ length: total }, (_, i) => i + 1);
  if (current <= 3) return [1, 2, 3, "…", total];
  if (current >= total - 2) return [1, "…", total - 2, total - 1, total];
  return [1, "…", current, "…", total];
}

function ResumeRowActions({
  resume,
  open,
  onToggle,
  onDelete,
}: {
  resume: Resume;
  open: boolean;
  onToggle: (open: boolean) => void;
  onDelete: () => void;
}) {
  const { duplicateResume, notify } = useStore();

  const handleDuplicate = () => {
    const duplicated = duplicateResume(resume.id);
    if (duplicated) {
      notify("success", "Resume duplicated", `${resume.employeeName} — ${resume.designation}`);
    }
    onToggle(false);
  };

  return (
    <div className={cx("relative flex justify-end", open ? "z-50" : "z-10")}>
      <IconButton
        label="Actions"
        tone="neutral"
        onClick={() => onToggle(!open)}
        className="opacity-70 transition-opacity duration-[120ms] group-hover:opacity-100 focus-within:opacity-100"
      >
        <IconMoreVertical size={16} />
      </IconButton>
      <Popover
        open={open}
        onClose={() => onToggle(false)}
        align="right"
        strategy="fixed"
        className="w-36"
      >
        <div className="flex flex-col py-1">
          <Link
            href={`/resumes/${resume.id}/view`}
            className="flex items-center gap-2 px-3 py-1.5 text-[13px] text-ink-700 hover:bg-line-soft hover:text-ink-900"
          >
            <IconEye size={14} /> View
          </Link>
          <Link
            href={`/resumes/${resume.id}/edit`}
            className="flex items-center gap-2 px-3 py-1.5 text-[13px] text-ink-700 hover:bg-line-soft hover:text-ink-900"
          >
            <IconEdit size={14} /> Edit
          </Link>
          <button
            type="button"
            onClick={handleDuplicate}
            className="flex w-full items-center gap-2 px-3 py-1.5 text-left text-[13px] text-ink-700 hover:bg-line-soft hover:text-ink-900"
          >
            <IconCopy size={14} /> Duplicate
          </button>
          <button
            type="button"
            onClick={() => {
              onToggle(false);
              onDelete();
            }}
            className="flex w-full items-center gap-2 px-3 py-1.5 text-left text-[13px] text-danger hover:bg-danger-soft hover:text-danger"
          >
            <IconTrash size={14} /> Delete
          </button>
        </div>
      </Popover>
    </div>
  );
}
