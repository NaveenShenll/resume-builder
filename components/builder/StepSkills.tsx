"use client";

import { useMemo, useState } from "react";
import type { Resume, ResumeSkillGroup, ResumeSummaryBlock } from "@/lib/types";
import { SKILL_CATEGORIES } from "@/lib/types";
import { useStore } from "@/lib/store";
import { cx, matches, move, normalizeKey, uid } from "@/lib/utils";
import {
  Button,
  Card,
  Chip,
  Field,
  IconButton,
  Input,
  Modal,
  Select,
} from "@/components/ui/Primitives";
import {
  IconChevronDown,
  IconGrip,
  IconPlus,
  IconTrash,
} from "@/components/ui/Icon";
import { AutoTextarea, PickerPanel } from "./Inputs";
import { DragBoard, DraggableSource, DropList, SortableChip, SortableRow } from "./Sortable";

export function StepSkills({
  resume,
  patch,
  onTouch,
}: {
  resume: Resume;
  patch: (p: Partial<Resume>) => void;
  onTouch: (section: "skills" | "summary") => void;
}) {
  const { skills, summaries, createSkill, createSummary, notify } = useStore();

  const [skillQuery, setSkillQuery] = useState("");
  const [summaryQuery, setSummaryQuery] = useState("");
  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>({});
  const [skillModal, setSkillModal] = useState(false);
  const [summaryModal, setSummaryModal] = useState(false);
  const [newSkill, setNewSkill] = useState({ name: "", category: SKILL_CATEGORIES[0] as string });
  const [newSummary, setNewSummary] = useState({ label: "", role: "", bullets: "" });

  /* ---------------- skills ---------------- */

  const selectedNames = useMemo(
    () => new Set(resume.skillGroups.flatMap((g) => g.skills.map(normalizeKey))),
    [resume.skillGroups],
  );

  const skillResults = useMemo(
    () => skills.filter((s) => s.status === "Active" && matches(`${s.name} ${s.category}`, skillQuery)),
    [skills, skillQuery],
  );

  const groupedResults = useMemo(() => {
    const map = new Map<string, typeof skillResults>();
    for (const s of skillResults) {
      const list = map.get(s.category) ?? [];
      list.push(s);
      map.set(s.category, list);
    }
    return Array.from(map.entries());
  }, [skillResults]);

  function addSkillByName(name: string, category: string) {
    const key = normalizeKey(name);
    let groups = resume.skillGroups;
    const existingGroup = groups.find((g) => g.category === category);

    if (existingGroup?.skills.some((s) => normalizeKey(s) === key)) return;

    if (existingGroup) {
      groups = groups.map((g) =>
        g.id === existingGroup.id ? { ...g, skills: [...g.skills, name] } : g,
      );
    } else {
      groups = [...groups, { id: uid("rg"), category, skills: [name] }];
      setOpenGroups((o) => ({ ...o, [category]: true }));
    }
    patch({ skillGroups: groups });
    onTouch("skills");
  }

  function addSkillById(skillId: string) {
    const skill = skills.find((s) => s.id === skillId);
    if (!skill) return;
    addSkillByName(skill.name, skill.category);
  }

  function removeSkill(groupId: string, name: string) {
    const groups = resume.skillGroups
      .map((g) => (g.id === groupId ? { ...g, skills: g.skills.filter((s) => s !== name) } : g))
      .filter((g) => g.skills.length > 0);
    patch({ skillGroups: groups });
    onTouch("skills");
  }

  function removeGroup(groupId: string) {
    patch({ skillGroups: resume.skillGroups.filter((g) => g.id !== groupId) });
    onTouch("skills");
  }

  function saveNewSkill() {
    const name = newSkill.name.trim();
    if (!name) return;
    const { skill, created } = createSkill(name, newSkill.category);
    addSkillByName(skill.name, skill.category);
    notify(
      created ? "success" : "info",
      created ? "Skill added to master" : "Skill already exists",
      created
        ? `${skill.name} is now reusable across every resume.`
        : `${skill.name} was already in the master list under ${skill.category}. Added to this resume.`,
    );
    setNewSkill({ name: "", category: SKILL_CATEGORIES[0] as string });
    setSkillModal(false);
  }

  /* ---------------- summaries ---------------- */

  const summaryResults = useMemo(
    () => summaries.filter((s) => matches(`${s.label} ${s.role} ${s.bullets.join(" ")}`, summaryQuery)),
    [summaries, summaryQuery],
  );

  function addSummaryById(summaryId: string) {
    const master = summaries.find((s) => s.id === summaryId);
    if (!master) return;
    const existing = new Set(resume.summaryBlocks.map((b) => normalizeKey(b.text)));
    const additions: ResumeSummaryBlock[] = master.bullets
      .filter((b) => !existing.has(normalizeKey(b)))
      .map((text) => ({ id: uid("rsb"), sourceId: master.id, text }));
    if (additions.length === 0) {
      notify("info", "Already added", `Every point from ${master.label} is already in this resume.`);
      return;
    }
    patch({ summaryBlocks: [...resume.summaryBlocks, ...additions] });
    onTouch("summary");
  }

  function addBlankSummary() {
    patch({
      summaryBlocks: [...resume.summaryBlocks, { id: uid("rsb"), sourceId: null, text: "" }],
    });
    onTouch("summary");
  }

  function updateBlock(id: string, text: string) {
    patch({
      summaryBlocks: resume.summaryBlocks.map((b) => (b.id === id ? { ...b, text } : b)),
    });
    onTouch("summary");
  }

  function removeBlock(id: string) {
    patch({ summaryBlocks: resume.summaryBlocks.filter((b) => b.id !== id) });
    onTouch("summary");
  }

  function saveNewSummary() {
    const bullets = newSummary.bullets
      .split("\n")
      .map((b) => b.trim())
      .filter(Boolean);
    if (!newSummary.label.trim() || bullets.length === 0) return;
    const created = createSummary(newSummary.label, newSummary.role, bullets);
    patch({
      summaryBlocks: [
        ...resume.summaryBlocks,
        ...bullets.map((text) => ({ id: uid("rsb"), sourceId: created.id, text })),
      ],
    });
    onTouch("summary");
    notify(
      "success",
      "Summary saved to master",
      `${created.label} is now reusable across every resume.`,
    );
    setNewSummary({ label: "", role: "", bullets: "" });
    setSummaryModal(false);
  }

  /* ---------------- drag wiring ---------------- */

  function handleDrop(sourceId: string, listId: string) {
    if (listId === "summary") {
      addSummaryById(sourceId);
      return;
    }
    if (listId === "skill-groups" || listId.startsWith("group:")) {
      addSkillById(sourceId);
    }
  }

  function handleSort(listId: string, activeId: string, overId: string) {
    if (listId === "summary") {
      const from = resume.summaryBlocks.findIndex((b) => b.id === activeId);
      const to = resume.summaryBlocks.findIndex((b) => b.id === overId);
      if (from < 0 || to < 0) return;
      patch({ summaryBlocks: move(resume.summaryBlocks, from, to) });
      onTouch("summary");
      return;
    }
    if (listId === "skill-groups") {
      const from = resume.skillGroups.findIndex((g) => g.id === activeId);
      const to = resume.skillGroups.findIndex((g) => g.id === overId);
      if (from < 0 || to < 0) return;
      patch({ skillGroups: move(resume.skillGroups, from, to) });
      onTouch("skills");
      return;
    }
    if (listId.startsWith("group:")) {
      const groupId = listId.slice(6);
      const group = resume.skillGroups.find((g) => g.id === groupId);
      if (!group) return;
      const from = group.skills.findIndex((s) => `${groupId}::${s}` === activeId);
      const to = group.skills.findIndex((s) => `${groupId}::${s}` === overId);
      if (from < 0 || to < 0) return;
      patch({
        skillGroups: resume.skillGroups.map((g) =>
          g.id === groupId ? { ...g, skills: move(g.skills, from, to) } : g,
        ),
      });
      onTouch("skills");
    }
  }

  const totalSkills = resume.skillGroups.reduce((n, g) => n + g.skills.length, 0);

  return (
    <DragBoard onDrop={handleDrop} onSort={handleSort}>
      <div className="flex flex-col gap-6">
        {/* ============ SKILLS ============ */}
        <Card padded={false}>
          <header className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-6 py-4">
            <div>
              <h2 className="font-display text-base font-semibold text-ink-900">Skill set</h2>
              <p className="mt-0.5 text-sm text-ink-500">
                Skills group by category. Both the group order and the order inside a group carry
                through to the document.
              </p>
            </div>
            <span className="rounded-full bg-line-soft px-2.5 py-1 text-xs font-medium tabular-nums text-ink-600">
              {totalSkills} {totalSkills === 1 ? "skill" : "skills"} in{" "}
              {resume.skillGroups.length} {resume.skillGroups.length === 1 ? "group" : "groups"}
            </span>
          </header>

          <div className="grid gap-6 p-6 @[560px]:grid-cols-[240px_minmax(0,1fr)]">
            <PickerPanel
              title="Skill master"
              hint="Drag or click a skill to add it"
              query={skillQuery}
              onQueryChange={setSkillQuery}
              placeholder="Search skill or category"
              resultCount={skillResults.length}
              totalCount={skills.filter((s) => s.status === "Active").length}
              createAction={
                <Button
                  tone="outline-brand"
                  size="sm"
                  icon={<IconPlus size={14} />}
                  className="w-full"
                  onClick={() => {
                    setNewSkill((s) => ({ ...s, name: skillQuery.trim() }));
                    setSkillModal(true);
                  }}
                >
                  {skillQuery.trim() ? `Create “${skillQuery.trim()}”` : "Create new skill"}
                </Button>
              }
            >
              <div className="flex flex-col gap-3">
                {groupedResults.map(([category, list]) => (
                  <div key={category}>
                    <p className="px-2 pb-1 font-display text-[11px] font-semibold uppercase tracking-wide text-ink-400">
                      {category}
                    </p>
                    <div className="flex flex-col">
                      {list.map((s) => {
                        const added = selectedNames.has(normalizeKey(s.name));
                        return (
                          <DraggableSource
                            key={s.id}
                            id={`src-sk-${s.id}`}
                            sourceId={s.id}
                            label={s.name}
                            disabled={added}
                            className={cx(!added && "hover:bg-line-soft")}
                          >
                            <button
                              type="button"
                              disabled={added}
                              onClick={() => addSkillById(s.id)}
                              className={cx(
                                "flex w-full items-center justify-between gap-2 rounded-[6px] px-1 py-1.5 text-left",
                                added
                                  ? "cursor-default text-ink-400"
                                  : "text-ink-700 hover:text-brand-800",
                              )}
                            >
                              <span className="truncate text-[13px]">{s.name}</span>
                              {added ? (
                                <span className="shrink-0 text-[11px] font-medium text-success-fg">
                                  Added
                                </span>
                              ) : (
                                <IconPlus size={13} className="shrink-0 text-ink-400" />
                              )}
                            </button>
                          </DraggableSource>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            </PickerPanel>

            <div className="min-w-0">
              <h3 className="mb-3 font-display text-[13px] font-semibold text-ink-900">
                On this resume
              </h3>
              <DropList
                listId="skill-groups"
                ids={resume.skillGroups.map((g) => g.id)}
                label="Resume skill groups"
                emptyHint="Drag skills here — they group themselves by category"
                className="p-1"
              >
                <div className="flex flex-col gap-2">
                  {resume.skillGroups.map((g) => (
                    <SkillGroupCard
                      key={g.id}
                      group={g}
                      open={openGroups[g.category] ?? true}
                      onToggle={() =>
                        setOpenGroups((o) => ({ ...o, [g.category]: !(o[g.category] ?? true) }))
                      }
                      onRemoveSkill={(name) => removeSkill(g.id, name)}
                      onRemoveGroup={() => removeGroup(g.id)}
                    />
                  ))}
                </div>
              </DropList>
            </div>
          </div>
        </Card>

        {/* ============ SUMMARY ============ */}
        <Card padded={false}>
          <header className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-6 py-4">
            <div>
              <h2 className="font-display text-base font-semibold text-ink-900">
                Professional summary
              </h2>
              <p className="mt-0.5 text-sm text-ink-500">
                Search the library, drag points across, then edit the wording for this client.
              </p>
            </div>
            <span className="rounded-full bg-line-soft px-2.5 py-1 text-xs font-medium tabular-nums text-ink-600">
              {resume.summaryBlocks.length} {resume.summaryBlocks.length === 1 ? "point" : "points"}
            </span>
          </header>

          <div className="grid gap-6 p-6 @[560px]:grid-cols-[240px_minmax(0,1fr)]">
            <PickerPanel
              title="Summary library"
              hint="Drag a summary in, or use Add all points"
              query={summaryQuery}
              onQueryChange={setSummaryQuery}
              placeholder="Search summary"
              resultCount={summaryResults.length}
              totalCount={summaries.length}
              emptyLabel="No summaries in the library yet."
              createAction={
                <Button
                  tone="outline-brand"
                  size="sm"
                  icon={<IconPlus size={14} />}
                  className="w-full"
                  onClick={() => setSummaryModal(true)}
                >
                  Create new summary
                </Button>
              }
            >
              <div className="flex flex-col gap-1">
                {summaryResults.map((s) => (
                  <DraggableSource
                    key={s.id}
                    id={`src-sm-${s.id}`}
                    sourceId={s.id}
                    label={s.label}
                    className="hover:bg-line-soft"
                  >
                    <div className="py-1 pr-1">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="truncate font-display text-[13px] font-medium text-ink-900">
                            {s.label}
                          </p>
                          <p className="text-xs text-ink-500">
                            {s.role} · {s.bullets.length} points
                          </p>
                        </div>
                        <Button
                          size="sm"
                          tone="ghost"
                          className="!h-7 shrink-0 !px-2 !text-xs text-brand-600 hover:bg-brand-50"
                          onClick={() => addSummaryById(s.id)}
                        >
                          Add all
                        </Button>
                      </div>
                      <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-ink-500">
                        {s.bullets[0]}
                      </p>
                    </div>
                  </DraggableSource>
                ))}
              </div>
            </PickerPanel>

            <div className="min-w-0">
              <div className="mb-3 flex items-center justify-between gap-2">
                <h3 className="font-display text-[13px] font-semibold text-ink-900">
                  On this resume
                </h3>
                <Button
                  size="sm"
                  tone="ghost"
                  icon={<IconPlus size={14} />}
                  onClick={addBlankSummary}
                >
                  Write a point
                </Button>
              </div>

              <DropList
                listId="summary"
                ids={resume.summaryBlocks.map((b) => b.id)}
                label="Resume summary points"
                emptyHint="Drag a summary from the library, or write your own point"
                className="p-1"
              >
                <div className="flex flex-col gap-1.5">
                  {resume.summaryBlocks.map((b, i) => (
                    <SortableRow
                      key={b.id}
                      id={b.id}
                      listId="summary"
                      label={b.text.slice(0, 40) || `Point ${i + 1}`}
                      className="rounded-[6px] border border-transparent bg-white px-1 py-0.5 hover:border-line"
                    >
                      <div className="flex items-start gap-1">
                        <span className="mt-2 size-1.5 shrink-0 rounded-full bg-ink-300" aria-hidden="true" />
                        <AutoTextarea
                          value={b.text}
                          onChange={(v) => updateBlock(b.id, v)}
                          ariaLabel={`Summary point ${i + 1}`}
                          placeholder="Write a summary point"
                        />
                        <IconButton
                          label={`Remove summary point ${i + 1}`}
                          tone="neutral"
                          size={28}
                          className="mt-0.5 opacity-0 transition-opacity duration-[120ms] group-hover/row:opacity-100 focus-visible:opacity-100"
                          onClick={() => removeBlock(b.id)}
                        >
                          <IconTrash size={13} />
                        </IconButton>
                      </div>
                    </SortableRow>
                  ))}
                </div>
              </DropList>
            </div>
          </div>
        </Card>
      </div>

      {/* ============ create skill ============ */}
      <Modal
        open={skillModal}
        onClose={() => setSkillModal(false)}
        title="Create a skill"
        description="Saved to the skill master, then added to this resume. Duplicate names are merged automatically."
        footer={
          <>
            <Button onClick={() => setSkillModal(false)}>Cancel</Button>
            <Button tone="primary" onClick={saveNewSkill} disabled={!newSkill.name.trim()}>
              Create skill
            </Button>
          </>
        }
      >
        <div className="grid gap-4 pb-4">
          <Field label="Skill name" required htmlFor="new-skill-name">
            <Input
              id="new-skill-name"
              data-autofocus
              value={newSkill.name}
              onChange={(e) => setNewSkill((s) => ({ ...s, name: e.target.value }))}
              placeholder="e.g. Svelte"
            />
          </Field>
          <Field label="Category" required htmlFor="new-skill-category">
            <Select
              id="new-skill-category"
              value={newSkill.category}
              onChange={(e) => setNewSkill((s) => ({ ...s, category: e.target.value }))}
            >
              {SKILL_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </Select>
          </Field>
          {newSkill.name.trim() &&
            skills.some((s) => normalizeKey(s.name) === normalizeKey(newSkill.name)) && (
              <p className="animate-fade rounded-[6px] border border-warn-bg bg-warn-bg/60 px-3 py-2 text-xs text-warn-fg">
                A skill named “{newSkill.name.trim()}” already exists. It will be reused rather than
                duplicated.
              </p>
            )}
        </div>
      </Modal>

      {/* ============ create summary ============ */}
      <Modal
        open={summaryModal}
        onClose={() => setSummaryModal(false)}
        title="Create a summary"
        description="Saved to the summary library and added to this resume."
        width="md"
        footer={
          <>
            <Button onClick={() => setSummaryModal(false)}>Cancel</Button>
            <Button
              tone="primary"
              onClick={saveNewSummary}
              disabled={!newSummary.label.trim() || !newSummary.bullets.trim()}
            >
              Create summary
            </Button>
          </>
        }
      >
        <div className="grid gap-4 pb-4">
          <Field label="Label" required hint="How it appears in the library" htmlFor="new-sm-label">
            <Input
              id="new-sm-label"
              data-autofocus
              value={newSummary.label}
              onChange={(e) => setNewSummary((s) => ({ ...s, label: e.target.value }))}
              placeholder="e.g. Senior Platform Engineer"
            />
          </Field>
          <Field label="Role" htmlFor="new-sm-role">
            <Input
              id="new-sm-role"
              value={newSummary.role}
              onChange={(e) => setNewSummary((s) => ({ ...s, role: e.target.value }))}
              placeholder="e.g. Platform Engineer"
            />
          </Field>
          <Field label="Points" required hint="One per line" htmlFor="new-sm-bullets">
            <textarea
              id="new-sm-bullets"
              rows={6}
              value={newSummary.bullets}
              onChange={(e) => setNewSummary((s) => ({ ...s, bullets: e.target.value }))}
              placeholder={"8+ years designing distributed systems.\nLed the migration to Kubernetes across 40 services."}
              className="w-full resize-y rounded-[6px] border border-line bg-white px-3 py-2 text-sm leading-relaxed text-ink-900 placeholder:text-ink-400 focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-600/25"
            />
          </Field>
        </div>
      </Modal>
    </DragBoard>
  );
}

/* ---------------- skill group card ---------------- */

function SkillGroupCard({
  group,
  open,
  onToggle,
  onRemoveSkill,
  onRemoveGroup,
}: {
  group: ResumeSkillGroup;
  open: boolean;
  onToggle: () => void;
  onRemoveSkill: (name: string) => void;
  onRemoveGroup: () => void;
}) {
  const listId = `group:${group.id}`;
  return (
    <SortableRow
      id={group.id}
      listId="skill-groups"
      label={group.category}
      handleAlign="start"
      handleClassName="mt-3"
      className="rounded-[8px] border border-line bg-white"
    >
      <div>
        <div className="flex items-center gap-2 px-3 py-2">
          <button
            type="button"
            onClick={onToggle}
            aria-expanded={open}
            className="flex min-w-0 flex-1 items-center gap-2 text-left"
          >
            <IconChevronDown
              size={14}
              className={cx(
                "shrink-0 text-ink-400 transition-transform duration-[180ms]",
                !open && "-rotate-90",
              )}
            />
            <span className="truncate font-display text-[13px] font-semibold text-ink-900">
              {group.category}
            </span>
            <span className="shrink-0 rounded-full bg-line-soft px-2 py-0.5 text-[11px] font-medium tabular-nums text-ink-600">
              {group.skills.length}
            </span>
          </button>
          <IconButton
            label={`Remove all ${group.category} skills`}
            tone="danger"
            size={28}
            onClick={onRemoveGroup}
          >
            <IconTrash size={13} />
          </IconButton>
        </div>

        {open && (
          <div className="animate-fade border-t border-line px-3 py-2.5">
            <DropList
              listId={listId}
              ids={group.skills.map((s) => `${group.id}::${s}`)}
              strategy="grid"
              label={`${group.category} skills`}
            >
              <div className="flex flex-wrap gap-1.5">
                {group.skills.map((s) => (
                  <SortableChip key={s} id={`${group.id}::${s}`} listId={listId} label={s}>
                    <Chip
                      onRemove={() => onRemoveSkill(s)}
                      dragHandle={
                        <IconGrip size={11} className="-ml-0.5 shrink-0 cursor-grab opacity-60" />
                      }
                    >
                      {s}
                    </Chip>
                  </SortableChip>
                ))}
              </div>
            </DropList>
          </div>
        )}
      </div>
    </SortableRow>
  );
}
