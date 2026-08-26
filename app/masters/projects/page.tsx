"use client";

import { useMemo, useState } from "react";
import { useStore } from "@/lib/store";
import { PageHeader, MemoryNotice } from "@/components/shell/AppShell";
import {
  Button,
  Card,
  Chip,
  EmptyState,
  Field,
  Input,
  Modal,
  SearchInput,
  SectionBand,
} from "@/components/ui/Primitives";
import { IconInfo, IconPlus } from "@/components/ui/Icon";
import { TokenPicker } from "@/components/builder/Inputs";
import { matches } from "@/lib/utils";

export default function ProjectMasterPage() {
  const { projects, resumes, skills, createProject, notify } = useStore();
  const [query, setQuery] = useState("");
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({
    title: "",
    client: "",
    domain: "",
    database: "",
    description: "",
    technologies: [] as string[],
    responsibilities: "",
  });

  const techOptions = useMemo(() => Array.from(new Set(skills.map((s) => s.name))).sort(), [skills]);

  const usage = useMemo(() => {
    const counts = new Map<string, number>();
    for (const r of resumes) {
      for (const p of r.projects) {
        if (p.sourceId) counts.set(p.sourceId, (counts.get(p.sourceId) ?? 0) + 1);
      }
    }
    return counts;
  }, [resumes]);

  const filtered = projects.filter((p) =>
    matches(`${p.title} ${p.client} ${p.domain} ${p.technologies.join(" ")} ${p.description}`, query),
  );

  function save() {
    if (!form.title.trim()) return;
    const created = createProject({
      title: form.title.trim(),
      client: form.client.trim() || "Internal",
      domain: form.domain.trim() || "General",
      description: form.description.trim(),
      technologies: form.technologies,
      database: form.database.trim(),
      responsibilities: form.responsibilities
        .split("\n")
        .map((r) => r.trim())
        .filter(Boolean),
    });
    notify("success", "Project created", `${created.title} is reusable across every resume.`);
    setForm({
      title: "",
      client: "",
      domain: "",
      database: "",
      description: "",
      technologies: [],
      responsibilities: "",
    });
    setOpen(false);
  }

  return (
    <>
      <PageHeader
        title="Project master"
        subtitle="Reusable project records. A resume takes a copy, so client-specific rewrites never touch what is stored here."
        actions={
          <Button tone="primary" icon={<IconPlus size={16} />} onClick={() => setOpen(true)}>
            Add project
          </Button>
        }
      />

      <div className="px-4 py-8 md:px-8">
        <div className="mx-auto flex max-w-[1180px] flex-col gap-4">
          <SearchInput
            value={query}
            onValueChange={setQuery}
            placeholder="Search project, domain or technology"
            label="Search projects"
            className="max-w-[400px]"
          />

          {filtered.length === 0 ? (
            <Card>
              <EmptyState
                title="No projects found"
                detail={`Nothing matches “${query}”.`}
                action={
                  <Button
                    icon={<IconPlus size={15} />}
                    onClick={() => {
                      setForm((f) => ({ ...f, title: query.trim() }));
                      setOpen(true);
                    }}
                  >
                    Add {query.trim() ? `“${query.trim()}”` : "a project"}
                  </Button>
                }
              />
            </Card>
          ) : (
            <div className="flex flex-col gap-2">
              {filtered.map((p) => {
                const used = usage.get(p.id) ?? 0;
                return (
                  <SectionBand
                    key={p.id}
                    title={p.title}
                    subtitle={`${p.domain} · ${p.client} · used on ${used} ${used === 1 ? "resume" : "resumes"}`}
                    open={expanded[p.id] ?? false}
                    onToggle={() => setExpanded((e) => ({ ...e, [p.id]: !(e[p.id] ?? false) }))}
                    tone="white"
                  >
                    <div className="flex flex-col gap-4">
                      <div className="flex flex-wrap gap-1.5">
                        {p.technologies.map((t) => (
                          <Chip key={t} tone="neutral">
                            {t}
                          </Chip>
                        ))}
                        {p.database && <Chip tone="neutral">{p.database}</Chip>}
                      </div>

                      <div>
                        <h4 className="font-display text-[13px] font-semibold text-ink-900">
                          Description
                        </h4>
                        <p className="mt-1 text-[13px] leading-relaxed text-ink-700">
                          {p.description || "No description recorded."}
                        </p>
                      </div>

                      {p.responsibilities.length > 0 && (
                        <div>
                          <h4 className="font-display text-[13px] font-semibold text-ink-900">
                            Responsibilities
                          </h4>
                          <ul className="mt-1 ml-4 list-disc space-y-1 text-[13px] leading-relaxed text-ink-700">
                            {p.responsibilities.map((r, i) => (
                              <li key={i}>{r}</li>
                            ))}
                          </ul>
                        </div>
                      )}

                      <p className="flex items-start gap-2 rounded-[6px] border border-line bg-canvas px-3 py-2 text-xs text-ink-600">
                        <IconInfo size={13} className="mt-0.5 shrink-0 text-ink-400" />
                        Read-only here. Recruiters edit their own copy inside the resume builder.
                      </p>
                    </div>
                  </SectionBand>
                );
              })}
            </div>
          )}

          <MemoryNotice />
        </div>
      </div>

      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title="Add a project"
        description="Available to every resume builder once saved."
        width="md"
        footer={
          <>
            <Button onClick={() => setOpen(false)}>Cancel</Button>
            <Button tone="primary" onClick={save} disabled={!form.title.trim()}>
              Add project
            </Button>
          </>
        }
      >
        <div className="grid gap-4 pb-4">
          <Field label="Project title" required htmlFor="pj-title">
            <Input
              id="pj-title"
              data-autofocus
              value={form.title}
              onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
              placeholder="e.g. Loyalty Rewards Platform"
            />
          </Field>
          <div className="grid gap-4 sm:grid-cols-3">
            <Field label="Client" htmlFor="pj-client">
              <Input
                id="pj-client"
                value={form.client}
                onChange={(e) => setForm((f) => ({ ...f, client: e.target.value }))}
                placeholder="e.g. ABC Technologies"
              />
            </Field>
            <Field label="Domain" htmlFor="pj-domain">
              <Input
                id="pj-domain"
                value={form.domain}
                onChange={(e) => setForm((f) => ({ ...f, domain: e.target.value }))}
                placeholder="e.g. Retail"
              />
            </Field>
            <Field label="Database" htmlFor="pj-db">
              <Input
                id="pj-db"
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
          <Field label="Description" htmlFor="pj-desc">
            <textarea
              id="pj-desc"
              rows={4}
              value={form.description}
              onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
              placeholder="What the product does and who uses it."
              className="w-full resize-y rounded-[6px] border border-line bg-white px-3 py-2 text-sm leading-relaxed text-ink-900 placeholder:text-ink-400 focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-600/25"
            />
          </Field>
          <Field label="Responsibilities" hint="One per line" htmlFor="pj-resp">
            <textarea
              id="pj-resp"
              rows={5}
              value={form.responsibilities}
              onChange={(e) => setForm((f) => ({ ...f, responsibilities: e.target.value }))}
              placeholder={"Built the rewards ledger.\nIntegrated the points redemption API."}
              className="w-full resize-y rounded-[6px] border border-line bg-white px-3 py-2 text-sm leading-relaxed text-ink-900 placeholder:text-ink-400 focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-600/25"
            />
          </Field>
        </div>
      </Modal>
    </>
  );
}
