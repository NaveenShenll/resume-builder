"use client";

import { useMemo, useState } from "react";
import { useStore } from "@/lib/store";
import { PageHeader } from "@/components/shell/AppShell";
import {
  Button,
  Card,
  Field,
  IconButton,
  Input,
  Modal,
  SearchInput,
} from "@/components/ui/Primitives";
import { IconChevronDown, IconEdit, IconPlus, IconTrash } from "@/components/ui/Icon";
import { TokenPicker } from "@/components/builder/Inputs";
import { cx, matches, uid } from "@/lib/utils";

export default function SettingsProjectsPage() {
  const { projects, skills, responsibilityGroups, createProject, updateProject, deleteProject, notify } =
    useStore();

  const [query, setQuery] = useState("");
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});
  const [createOpen, setCreateOpen] = useState(false);
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [form, setForm] = useState({
    title: "",
    domain: "",
    database: "",
    description: "",
    technologies: [] as string[],
    responsibilities: [] as string[],
    newResp: "",
  });

  const techOptions = useMemo(
    () => Array.from(new Set(skills.map((s) => s.name))).sort(),
    [skills],
  );

  const filtered = useMemo(
    () =>
      projects.filter((p) =>
        matches(`${p.title} ${p.domain} ${p.technologies.join(" ")} ${p.description}`, query),
      ),
    [projects, query],
  );

  function save() {
    if (!form.title.trim()) return;
    const created = createProject({
      title: form.title.trim(),
      client: "Internal",
      domain: form.domain.trim() || "General",
      description: form.description.trim(),
      technologies: form.technologies,
      database: form.database.trim(),
      responsibilities: form.responsibilities.filter(Boolean),
    });
    notify("success", "Project created", created.title);
    setForm({ title: "", domain: "", database: "", description: "", technologies: [], responsibilities: [], newResp: "" });
    setCreateOpen(false);
    setExpanded((e) => ({ ...e, [created.id]: true }));
  }

  function addRespToForm() {
    if (!form.newResp.trim()) return;
    setForm((f) => ({ ...f, responsibilities: [...f.responsibilities, f.newResp.trim()], newResp: "" }));
  }

  function patchProject(id: string, field: string, value: unknown) {
    updateProject(id, { [field]: value } as never);
  }

  function addRespToProject(id: string, currentResps: string[], text: string) {
    if (!text.trim()) return;
    patchProject(id, "responsibilities", [...currentResps, text.trim()]);
  }

  function removeRespFromProject(id: string, currentResps: string[], idx: number) {
    patchProject(id, "responsibilities", currentResps.filter((_, i) => i !== idx));
  }

  const deleteTarget = projects.find((p) => p.id === deleteId);

  return (
    <>
      <PageHeader
        title="Projects"
        subtitle="Master project library. Projects are copied — never shared — when added to a resume."
      />

      <div className="px-5 py-4">
        <Card padded={false} className="overflow-visible">
          {/* Toolbar */}
          <div className="flex items-center justify-between gap-4 border-b border-line px-6 py-3">
            <SearchInput
              value={query}
              onValueChange={setQuery}
              placeholder="Search projects…"
              label="Search projects"
              className="w-full max-w-xs"
            />
            <Button tone="primary" icon={<IconPlus size={14} />} onClick={() => setCreateOpen(true)}>
              Add project
            </Button>
          </div>

          {/* Project list */}
          <div className="divide-y divide-line">
            {filtered.length === 0 ? (
              <p className="px-6 py-16 text-center text-[13px] text-ink-400">
                {projects.length === 0 ? "No projects yet — create the first one." : "No results."}
              </p>
            ) : (
              filtered.map((p) => {
                const open = expanded[p.id] ?? false;
                return (
                  <div key={p.id}>
                    {/* Row header */}
                    <div className="flex items-center gap-3 px-6 py-4">
                      <button
                        type="button"
                        onClick={() => setExpanded((e) => ({ ...e, [p.id]: !open }))}
                        className="flex min-w-0 flex-1 items-center gap-3 text-left"
                      >
                        <IconChevronDown
                          size={14}
                          className={cx("shrink-0 text-ink-400 transition-transform", open && "rotate-180")}
                        />
                        <div className="min-w-0">
                          <p className="font-display text-sm font-semibold text-ink-900">{p.title}</p>
                          <p className="mt-0.5 truncate text-xs text-ink-500">
                            {p.domain}
                            {p.technologies.length > 0 && ` · ${p.technologies.slice(0, 4).join(", ")}`}
                          </p>
                        </div>
                      </button>
                      <span className="shrink-0 rounded-full bg-line-soft px-2 py-0.5 text-[11px] tabular-nums text-ink-500">
                        {p.responsibilities.length} responsibilities
                      </span>
                      <IconButton
                        label="Delete project"
                        tone="danger"
                        size={28}
                        onClick={() => setDeleteId(p.id)}
                      >
                        <IconTrash size={13} />
                      </IconButton>
                    </div>

                    {/* Expanded editor */}
                    {open && (
                      <div className="animate-fade border-t border-line bg-canvas px-6 py-5 space-y-5">
                        <div className="grid gap-4 sm:grid-cols-2">
                          <Field label="Title" htmlFor={`${p.id}-title`}>
                            <Input
                              id={`${p.id}-title`}
                              value={p.title}
                              onChange={(e) => patchProject(p.id, "title", e.target.value)}
                            />
                          </Field>
                          <Field label="Domain" htmlFor={`${p.id}-domain`}>
                            <Input
                              id={`${p.id}-domain`}
                              value={p.domain}
                              onChange={(e) => patchProject(p.id, "domain", e.target.value)}
                              placeholder="e.g. Retail, Healthcare"
                            />
                          </Field>
                        </div>
                        <div className="grid gap-4 sm:grid-cols-[1fr_180px]">
                          <Field label="Technology stack">
                            <TokenPicker
                              label="Technology"
                              options={techOptions}
                              selected={p.technologies}
                              onChange={(next) => patchProject(p.id, "technologies", next)}
                            />
                          </Field>
                          <Field label="Database" htmlFor={`${p.id}-db`}>
                            <Input
                              id={`${p.id}-db`}
                              value={p.database}
                              onChange={(e) => patchProject(p.id, "database", e.target.value)}
                              placeholder="e.g. PostgreSQL"
                            />
                          </Field>
                        </div>
                        <Field label="Description" htmlFor={`${p.id}-desc`}>
                          <textarea
                            id={`${p.id}-desc`}
                            rows={3}
                            value={p.description}
                            onChange={(e) => patchProject(p.id, "description", e.target.value)}
                            className="w-full resize-y rounded-[6px] border border-line bg-white px-3 py-2 text-[13px] leading-relaxed text-ink-900 placeholder:text-ink-400 focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-600/25"
                          />
                        </Field>

                        {/* Responsibilities */}
                        <div>
                          <div className="mb-2 flex items-center justify-between">
                            <h4 className="font-display text-[13px] font-semibold text-ink-800">
                              Responsibilities
                            </h4>
                            {/* Quick-add from common groups */}
                            {responsibilityGroups.length > 0 && (
                              <div className="flex flex-wrap gap-1">
                                {responsibilityGroups.map((rg) => (
                                  <button
                                    key={rg.id}
                                    type="button"
                                    onClick={() =>
                                      patchProject(p.id, "responsibilities", [
                                        ...p.responsibilities,
                                        ...rg.responsibilities.filter(
                                          (r) => !p.responsibilities.includes(r),
                                        ),
                                      ])
                                    }
                                    className="rounded-full border border-brand-200 bg-brand-50 px-2 py-0.5 text-[11px] text-brand-700 hover:bg-brand-100"
                                  >
                                    + {rg.title}
                                  </button>
                                ))}
                              </div>
                            )}
                          </div>
                          <div className="space-y-1.5">
                            {p.responsibilities.map((r, i) => (
                              <div key={i} className="flex items-start gap-2">
                                <span className="mt-2.5 size-1.5 shrink-0 rounded-full bg-ink-300" />
                                <input
                                  value={r}
                                  onChange={(e) => {
                                    const next = [...p.responsibilities];
                                    next[i] = e.target.value;
                                    patchProject(p.id, "responsibilities", next);
                                  }}
                                  className="flex-1 rounded-[6px] border border-transparent bg-transparent px-2 py-1 text-[13px] text-ink-800 hover:border-line hover:bg-white focus:border-brand-400 focus:outline-none focus:ring-2 focus:ring-brand-600/20"
                                />
                                <IconButton
                                  label="Remove"
                                  size={28}
                                  onClick={() => removeRespFromProject(p.id, p.responsibilities, i)}
                                >
                                  <IconTrash size={12} />
                                </IconButton>
                              </div>
                            ))}
                            {/* Add responsibility inline */}
                            <ResponsibilityAdder
                              onAdd={(text) => addRespToProject(p.id, p.responsibilities, text)}
                            />
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </Card>
      </div>

      {/* Create project modal */}
      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Create project"
        width="md"
        footer={
          <>
            <Button onClick={() => setCreateOpen(false)}>Cancel</Button>
            <Button tone="primary" onClick={save} disabled={!form.title.trim()}>
              Create project
            </Button>
          </>
        }
      >
        <div className="space-y-4 pb-2">
          <Field label="Title" required htmlFor="new-pj-title">
            <Input
              id="new-pj-title"
              data-autofocus
              value={form.title}
              onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
              placeholder="e.g. E-Commerce Platform"
            />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Domain" htmlFor="new-pj-domain">
              <Input
                id="new-pj-domain"
                value={form.domain}
                onChange={(e) => setForm((f) => ({ ...f, domain: e.target.value }))}
                placeholder="e.g. Retail"
              />
            </Field>
            <Field label="Database" htmlFor="new-pj-db">
              <Input
                id="new-pj-db"
                value={form.database}
                onChange={(e) => setForm((f) => ({ ...f, database: e.target.value }))}
                placeholder="e.g. PostgreSQL"
              />
            </Field>
          </div>
          <Field label="Technology stack">
            <TokenPicker
              label="Technology"
              options={techOptions}
              selected={form.technologies}
              onChange={(next) => setForm((f) => ({ ...f, technologies: next }))}
            />
          </Field>
          <Field label="Description" htmlFor="new-pj-desc">
            <textarea
              id="new-pj-desc"
              rows={3}
              value={form.description}
              onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
              placeholder="What the project does."
              className="w-full resize-y rounded-[6px] border border-line bg-white px-3 py-2 text-[13px] leading-relaxed text-ink-900 placeholder:text-ink-400 focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-600/25"
            />
          </Field>
        </div>
      </Modal>

      {/* Delete confirm */}
      <Modal
        open={!!deleteId}
        onClose={() => setDeleteId(null)}
        tone="danger"
        title="Delete this project?"
        description={`"${deleteTarget?.title}" will be removed from the master library. Resumes that already use a copy of it are not affected.`}
        footer={
          <>
            <Button onClick={() => setDeleteId(null)}>Cancel</Button>
            <Button
              tone="danger"
              data-autofocus
              onClick={() => {
                if (deleteId) deleteProject(deleteId);
                notify("info", "Project deleted");
                setDeleteId(null);
              }}
            >
              Delete
            </Button>
          </>
        }
      />
    </>
  );
}

function ResponsibilityAdder({ onAdd }: { onAdd: (text: string) => void }) {
  const [value, setValue] = useState("");
  return (
    <div className="flex gap-2 pt-1">
      <input
        value={value}
        onChange={(e) => setValue(e.target.value)}
        placeholder="Add a responsibility…"
        onKeyDown={(e) => {
          if (e.key === "Enter" && value.trim()) { onAdd(value.trim()); setValue(""); }
        }}
        className="flex-1 rounded-[6px] border border-dashed border-line bg-white px-2 py-1.5 text-[13px] text-ink-800 placeholder:text-ink-400 focus:border-brand-400 focus:outline-none"
      />
      <Button
        size="sm"
        onClick={() => { if (value.trim()) { onAdd(value.trim()); setValue(""); } }}
      >
        Add
      </Button>
    </div>
  );
}
