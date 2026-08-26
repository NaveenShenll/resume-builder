"use client";

import { useMemo, useState } from "react";
import { useStore } from "@/lib/store";
import { PageHeader, MemoryNotice } from "@/components/shell/AppShell";
import {
  Button,
  Card,
  EmptyState,
  Field,
  Input,
  Modal,
  SearchInput,
} from "@/components/ui/Primitives";
import { IconPlus, IconSummary } from "@/components/ui/Icon";
import { matches, normalizeKey } from "@/lib/utils";

export default function SummaryMasterPage() {
  const { summaries, resumes, createSummary, notify } = useStore();
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ label: "", role: "", bullets: "" });

  const usage = useMemo(() => {
    const counts = new Map<string, number>();
    for (const r of resumes) {
      const seen = new Set<string>();
      for (const b of r.summaryBlocks) {
        if (b.sourceId && !seen.has(b.sourceId)) {
          seen.add(b.sourceId);
          counts.set(b.sourceId, (counts.get(b.sourceId) ?? 0) + 1);
        }
      }
    }
    return counts;
  }, [resumes]);

  const filtered = summaries.filter((s) =>
    matches(`${s.label} ${s.role} ${s.bullets.join(" ")}`, query),
  );

  const duplicate =
    form.label.trim().length > 0 &&
    summaries.some((s) => normalizeKey(s.label) === normalizeKey(form.label));

  function save() {
    const bullets = form.bullets
      .split("\n")
      .map((b) => b.trim())
      .filter(Boolean);
    if (!form.label.trim() || bullets.length === 0) return;
    const created = createSummary(form.label, form.role, bullets);
    notify("success", "Summary created", `${created.label} is reusable across every resume.`);
    setForm({ label: "", role: "", bullets: "" });
    setOpen(false);
  }

  return (
    <>
      <PageHeader
        title="Professional summaries"
        subtitle="Reusable summary blocks recruiters drag into a resume, then reword for the client without changing the library copy."
        actions={
          <Button tone="primary" icon={<IconPlus size={16} />} onClick={() => setOpen(true)}>
            Add summary
          </Button>
        }
      />

      <div className="px-4 py-8 md:px-8">
        <div className="mx-auto flex max-w-[1180px] flex-col gap-4">
          <SearchInput
            value={query}
            onValueChange={setQuery}
            placeholder="Search summary, role or wording"
            label="Search summaries"
            className="max-w-[400px]"
          />

          {filtered.length === 0 ? (
            <Card>
              <EmptyState
                title="No summaries found"
                detail={`Nothing matches “${query}”.`}
                action={
                  <Button
                    icon={<IconPlus size={15} />}
                    onClick={() => {
                      setForm((f) => ({ ...f, label: query.trim() }));
                      setOpen(true);
                    }}
                  >
                    Add {query.trim() ? `“${query.trim()}”` : "a summary"}
                  </Button>
                }
              />
            </Card>
          ) : (
            <div className="grid gap-4 lg:grid-cols-2">
              {filtered.map((s) => {
                const used = usage.get(s.id) ?? 0;
                return (
                  <Card key={s.id} className="animate-rise flex flex-col">
                    <div className="mb-3 flex items-start gap-3">
                      <span className="flex size-9 shrink-0 items-center justify-center rounded-[6px] bg-brand-50 text-brand-600">
                        <IconSummary size={17} />
                      </span>
                      <div className="min-w-0 flex-1">
                        <h2 className="truncate font-display text-sm font-semibold text-ink-900">
                          {s.label}
                        </h2>
                        <p className="text-xs text-ink-500">
                          {s.role} · {s.bullets.length} points · used on {used}{" "}
                          {used === 1 ? "resume" : "resumes"}
                        </p>
                      </div>
                    </div>
                    <ul className="ml-4 list-disc space-y-1.5 text-[13px] leading-relaxed text-ink-700">
                      {s.bullets.map((b, i) => (
                        <li key={i}>{b}</li>
                      ))}
                    </ul>
                  </Card>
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
        title="Add a summary"
        description="Available to every resume builder once saved."
        width="md"
        footer={
          <>
            <Button onClick={() => setOpen(false)}>Cancel</Button>
            <Button
              tone="primary"
              onClick={save}
              disabled={!form.label.trim() || !form.bullets.trim() || duplicate}
            >
              Add summary
            </Button>
          </>
        }
      >
        <div className="grid gap-4 pb-4">
          <Field
            label="Label"
            required
            hint="How it appears in the library"
            error={duplicate ? `“${form.label.trim()}” already exists.` : undefined}
            htmlFor="sm-label"
          >
            <Input
              id="sm-label"
              data-autofocus
              value={form.label}
              onChange={(e) => setForm((f) => ({ ...f, label: e.target.value }))}
              placeholder="e.g. Senior Platform Engineer"
              invalid={duplicate}
            />
          </Field>
          <Field label="Role" htmlFor="sm-role">
            <Input
              id="sm-role"
              value={form.role}
              onChange={(e) => setForm((f) => ({ ...f, role: e.target.value }))}
              placeholder="e.g. Platform Engineer"
            />
          </Field>
          <Field label="Points" required hint="One per line" htmlFor="sm-bullets">
            <textarea
              id="sm-bullets"
              rows={6}
              value={form.bullets}
              onChange={(e) => setForm((f) => ({ ...f, bullets: e.target.value }))}
              placeholder={"8+ years designing distributed systems.\nLed the migration to Kubernetes across 40 services."}
              className="w-full resize-y rounded-[6px] border border-line bg-white px-3 py-2 text-sm leading-relaxed text-ink-900 placeholder:text-ink-400 focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-600/25"
            />
          </Field>
        </div>
      </Modal>
    </>
  );
}
