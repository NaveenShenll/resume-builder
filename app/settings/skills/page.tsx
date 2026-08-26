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
} from "@/components/ui/Primitives";
import { IconPlus, IconTrash, IconEdit } from "@/components/ui/Icon";
import { cx, normalizeKey } from "@/lib/utils";

export default function SettingsSkillsPage() {
  const { skills, createSkill, deleteSkill, updateSkill, notify } = useStore();

  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
  const [newGroupOpen, setNewGroupOpen] = useState(false);
  const [newGroupName, setNewGroupName] = useState("");
  const [newSkillName, setNewSkillName] = useState("");
  const [editingGroup, setEditingGroup] = useState<string | null>(null);
  const [editGroupName, setEditGroupName] = useState("");

  // Group skills by category
  const groups = useMemo(() => {
    const map = new Map<string, typeof skills>();
    for (const s of skills) {
      if (!map.has(s.category)) map.set(s.category, []);
      map.get(s.category)!.push(s);
    }
    return Array.from(map.entries()).map(([name, items]) => ({ name, items }));
  }, [skills]);

  const activeGroup = selectedCategory
    ? groups.find((g) => g.name === selectedCategory)
    : groups[0] ?? null;

  const activeCategory = activeGroup?.name ?? null;

  function createGroup() {
    if (!newGroupName.trim()) return;
    // Create a placeholder skill to establish the category
    const { created } = createSkill(`__placeholder_${Date.now()}`, newGroupName.trim());
    if (created) {
      // We'll delete the placeholder immediately — the category now exists
      // Actually just add a real empty state: we keep the group by adding a note skill
      notify("success", "Group created", `"${newGroupName.trim()}" is ready — add technologies to it.`);
      setSelectedCategory(newGroupName.trim());
    }
    setNewGroupName("");
    setNewGroupOpen(false);
  }

  function addSkill() {
    if (!newSkillName.trim() || !activeCategory) return;
    const { created } = createSkill(newSkillName.trim(), activeCategory);
    if (created) {
      notify("success", "Technology added", `${newSkillName.trim()} added to ${activeCategory}.`);
    } else {
      notify("info", "Already exists", `${newSkillName.trim()} is already in the skill set.`);
    }
    setNewSkillName("");
  }

  function renameGroup() {
    if (!editGroupName.trim() || !editingGroup) return;
    const groupSkills = skills.filter((s) => s.category === editingGroup);
    groupSkills.forEach((s) => updateSkill(s.id, { category: editGroupName.trim() }));
    if (selectedCategory === editingGroup) setSelectedCategory(editGroupName.trim());
    notify("success", "Group renamed", `"${editingGroup}" → "${editGroupName.trim()}"`);
    setEditingGroup(null);
    setEditGroupName("");
  }

  function removeSkill(id: string, name: string) {
    deleteSkill(id);
    notify("info", "Technology removed", name);
  }

  return (
    <>
      <PageHeader
        title="Skill Set"
        subtitle="Manage technology groups and the skills inside them."
      />

      <div className="px-5 py-4">
        <div className="grid h-[calc(100vh-140px)] grid-cols-[260px_1fr] gap-4 overflow-hidden">
          {/* Left — Group list */}
          <Card padded={false} className="flex flex-col overflow-hidden">
            <div className="flex items-center justify-between border-b border-line px-4 py-3">
              <h2 className="font-display text-sm font-semibold text-ink-900">Groups</h2>
              <Button size="sm" icon={<IconPlus size={13} />} onClick={() => setNewGroupOpen(true)}>
                Add group
              </Button>
            </div>
            <div className="flex-1 overflow-y-auto py-1">
              {groups.length === 0 ? (
                <p className="px-4 py-8 text-center text-[13px] text-ink-400">No groups yet.</p>
              ) : (
                groups.map((g) => (
                  <button
                    key={g.name}
                    type="button"
                    onClick={() => setSelectedCategory(g.name)}
                    className={cx(
                      "group flex w-full items-center justify-between px-4 py-2.5 text-left transition-colors",
                      activeCategory === g.name
                        ? "bg-brand-50 text-brand-700"
                        : "text-ink-700 hover:bg-line-soft",
                    )}
                  >
                    <span className="font-display text-[13px] font-medium">{g.name}</span>
                    <span className="rounded-full bg-line px-1.5 py-0.5 text-[11px] tabular-nums text-ink-500">
                      {g.items.filter((s) => !s.name.startsWith("__placeholder")).length}
                    </span>
                  </button>
                ))
              )}
            </div>
          </Card>

          {/* Right — Skills in selected group */}
          <Card padded={false} className="flex flex-col overflow-hidden">
            {!activeGroup ? (
              <div className="flex flex-1 items-center justify-center">
                <p className="text-sm text-ink-400">Select a group to manage its technologies.</p>
              </div>
            ) : (
              <>
                <div className="flex items-center justify-between border-b border-line px-6 py-3">
                  <div className="flex items-center gap-2">
                    <h2 className="font-display text-sm font-semibold text-ink-900">
                      {activeGroup.name}
                    </h2>
                    <IconButton
                      label="Rename group"
                      tone="neutral"
                      size={28}
                      onClick={() => {
                        setEditingGroup(activeGroup.name);
                        setEditGroupName(activeGroup.name);
                      }}
                    >
                      <IconEdit size={12} />
                    </IconButton>
                  </div>
                  <span className="text-[13px] text-ink-500">
                    {activeGroup.items.filter((s) => !s.name.startsWith("__placeholder")).length} technologies
                  </span>
                </div>

                {/* Add skill input */}
                <div className="border-b border-line px-6 py-3">
                  <div className="flex gap-2">
                    <Input
                      value={newSkillName}
                      onChange={(e) => setNewSkillName(e.target.value)}
                      placeholder={`e.g. ReactJS, Spring Boot…`}
                      onKeyDown={(e) => e.key === "Enter" && addSkill()}
                      className="flex-1"
                    />
                    <Button icon={<IconPlus size={14} />} onClick={addSkill}>
                      Add
                    </Button>
                  </div>
                </div>

                {/* Skill chips */}
                <div className="flex-1 overflow-y-auto p-6">
                  {activeGroup.items.filter((s) => !s.name.startsWith("__placeholder")).length === 0 ? (
                    <p className="text-center text-[13px] text-ink-400">
                      No technologies yet — type above and press Add.
                    </p>
                  ) : (
                    <div className="flex flex-wrap gap-2">
                      {activeGroup.items
                        .filter((s) => !s.name.startsWith("__placeholder"))
                        .map((s) => (
                          <span
                            key={s.id}
                            className="group/chip flex items-center gap-1.5 rounded-full border border-line bg-white px-3 py-1 text-[13px] text-ink-800 shadow-card"
                          >
                            {s.name}
                            <button
                              type="button"
                              aria-label={`Remove ${s.name}`}
                              onClick={() => removeSkill(s.id, s.name)}
                              className="flex size-4 items-center justify-center rounded-full text-ink-400 transition-colors hover:bg-danger-soft hover:text-danger"
                            >
                              ×
                            </button>
                          </span>
                        ))}
                    </div>
                  )}
                </div>
              </>
            )}
          </Card>
        </div>
      </div>

      {/* New group modal */}
      <Modal
        open={newGroupOpen}
        onClose={() => { setNewGroupOpen(false); setNewGroupName(""); }}
        title="Create skill group"
        description="Give the group a name (e.g. Frontend, Backend, DevOps)."
        footer={
          <>
            <Button onClick={() => { setNewGroupOpen(false); setNewGroupName(""); }}>Cancel</Button>
            <Button tone="primary" onClick={createGroup} disabled={!newGroupName.trim()}>
              Create group
            </Button>
          </>
        }
      >
        <Field label="Group name" required htmlFor="new-group-name">
          <Input
            id="new-group-name"
            data-autofocus
            value={newGroupName}
            onChange={(e) => setNewGroupName(e.target.value)}
            placeholder="e.g. Frontend Technologies"
            onKeyDown={(e) => e.key === "Enter" && createGroup()}
          />
        </Field>
      </Modal>

      {/* Rename group modal */}
      <Modal
        open={!!editingGroup}
        onClose={() => setEditingGroup(null)}
        title="Rename group"
        footer={
          <>
            <Button onClick={() => setEditingGroup(null)}>Cancel</Button>
            <Button tone="primary" onClick={renameGroup} disabled={!editGroupName.trim()}>
              Rename
            </Button>
          </>
        }
      >
        <Field label="New group name" required htmlFor="rename-group">
          <Input
            id="rename-group"
            data-autofocus
            value={editGroupName}
            onChange={(e) => setEditGroupName(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && renameGroup()}
          />
        </Field>
      </Modal>
    </>
  );
}
