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
  Select,
  StatusPill,
} from "@/components/ui/Primitives";
import { IconPlus } from "@/components/ui/Icon";
import { SKILL_CATEGORIES } from "@/lib/types";
import { cx, matches, normalizeKey } from "@/lib/utils";

export default function SkillMasterPage() {
  const { skills, resumes, createSkill, notify } = useStore();
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("all");
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ name: "", category: SKILL_CATEGORIES[0] as string });

  const usage = useMemo(() => {
    const counts = new Map<string, number>();
    for (const r of resumes) {
      for (const g of r.skillGroups) {
        for (const s of g.skills) {
          const k = normalizeKey(s);
          counts.set(k, (counts.get(k) ?? 0) + 1);
        }
      }
    }
    return counts;
  }, [resumes]);

  const categories = useMemo(
    () => Array.from(new Set(skills.map((s) => s.category))).sort(),
    [skills],
  );

  const filtered = skills.filter(
    (s) =>
      matches(`${s.name} ${s.category} ${s.description}`, query) &&
      (category === "all" || s.category === category),
  );

  const duplicate =
    form.name.trim().length > 0 &&
    skills.some((s) => normalizeKey(s.name) === normalizeKey(form.name));

  function save() {
    if (!form.name.trim()) return;
    const { skill, created } = createSkill(form.name, form.category);
    notify(
      created ? "success" : "info",
      created ? "Skill created" : "Skill already exists",
      created
        ? `${skill.name} is available in every resume builder.`
        : `${skill.name} is already in the master under ${skill.category}.`,
    );
    if (created) {
      setForm({ name: "", category: SKILL_CATEGORIES[0] as string });
      setOpen(false);
    }
  }

  return (
    <>
      <PageHeader
        title="Skill master"
        subtitle="One reusable list behind every resume. Names are normalised, so React, react and REACT never become three records."
        actions={
          <Button tone="primary" icon={<IconPlus size={16} />} onClick={() => setOpen(true)}>
            Add skill
          </Button>
        }
      />

      <div className="px-4 py-8 md:px-8">
        <div className="mx-auto flex max-w-[1440px] flex-col gap-4">
          <Card padded={false}>
            <div className="flex flex-col gap-3 border-b border-line p-4 sm:flex-row sm:items-center">
              <SearchInput
                value={query}
                onValueChange={setQuery}
                placeholder="Search skill or category"
                label="Search skills"
                className="w-full sm:max-w-[320px]"
              />
              <div className="sm:ml-auto sm:w-[260px]">
                <Select
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  aria-label="Filter by category"
                >
                  <option value="all">All categories ({skills.length})</option>
                  {categories.map((c) => (
                    <option key={c} value={c}>
                      {c} ({skills.filter((s) => s.category === c).length})
                    </option>
                  ))}
                </Select>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full min-w-[760px] border-collapse text-left">
                <caption className="sr-only">Master skills with category and usage.</caption>
                <thead>
                  <tr className="bg-line-soft">
                    <th scope="col" className="border-b border-line py-2.5 pl-6 pr-4 text-[13px] font-medium text-ink-600">
                      Skill
                    </th>
                    <th scope="col" className="border-b border-line px-4 py-2.5 text-[13px] font-medium text-ink-600">
                      Category
                    </th>
                    <th scope="col" className="border-b border-line px-4 py-2.5 text-[13px] font-medium text-ink-600">
                      Description
                    </th>
                    <th scope="col" className="border-b border-line px-4 py-2.5 text-[13px] font-medium text-ink-600">
                      Used on
                    </th>
                    <th scope="col" className="border-b border-line py-2.5 pl-4 pr-6 text-right text-[13px] font-medium text-ink-600">
                      Status
                    </th>
                  </tr>
                </thead>
                <tbody className="stagger-rows">
                  {filtered.map((s) => {
                    const used = usage.get(normalizeKey(s.name)) ?? 0;
                    return (
                      <tr
                        key={s.id}
                        className="border-b border-line last:border-b-0 transition-colors duration-[120ms] hover:bg-brand-50/40"
                      >
                        <td className="py-2.5 pl-6 pr-4 align-middle font-display text-sm font-medium text-ink-900">
                          {s.name}
                        </td>
                        <td className="px-4 py-2.5 align-middle">
                          <span className="rounded-full bg-line-soft px-2.5 py-1 text-xs font-medium text-ink-600">
                            {s.category}
                          </span>
                        </td>
                        <td className="px-4 py-2.5 align-middle text-[13px] text-ink-600">
                          {s.description || "—"}
                        </td>
                        <td className="px-4 py-2.5 align-middle">
                          <span
                            className={cx(
                              "text-[13px] tabular-nums",
                              used > 0 ? "text-ink-700" : "text-ink-400",
                            )}
                          >
                            {used} {used === 1 ? "resume" : "resumes"}
                          </span>
                        </td>
                        <td className="py-2.5 pl-4 pr-6 text-right align-middle">
                          <StatusPill status={s.status} />
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {filtered.length === 0 && (
              <div className="border-t border-line">
                <EmptyState
                  title="No skills match"
                  detail={`Nothing found for “${query}”${category !== "all" ? ` in ${category}` : ""}.`}
                  action={
                    <Button
                      icon={<IconPlus size={15} />}
                      onClick={() => {
                        setForm((f) => ({ ...f, name: query.trim() }));
                        setOpen(true);
                      }}
                    >
                      Add {query.trim() ? `“${query.trim()}”` : "a skill"}
                    </Button>
                  }
                />
              </div>
            )}

            <div className="border-t border-line px-4 py-3">
              <p className="text-[13px] tabular-nums text-ink-600">
                {filtered.length} of {skills.length} skills
              </p>
            </div>
          </Card>

          <MemoryNotice />
        </div>
      </div>

      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title="Add a skill"
        description="Available immediately in every resume builder."
        footer={
          <>
            <Button onClick={() => setOpen(false)}>Cancel</Button>
            <Button tone="primary" onClick={save} disabled={!form.name.trim() || duplicate}>
              Add skill
            </Button>
          </>
        }
      >
        <div className="grid gap-4 pb-4">
          <Field
            label="Skill name"
            required
            error={duplicate ? `“${form.name.trim()}” already exists in the master list.` : undefined}
            htmlFor="skill-name"
          >
            <Input
              id="skill-name"
              data-autofocus
              value={form.name}
              onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
              placeholder="e.g. Svelte"
              invalid={duplicate}
            />
          </Field>
          <Field label="Category" required htmlFor="skill-category">
            <Select
              id="skill-category"
              value={form.category}
              onChange={(e) => setForm((f) => ({ ...f, category: e.target.value }))}
            >
              {SKILL_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </Select>
          </Field>
        </div>
      </Modal>
    </>
  );
}
