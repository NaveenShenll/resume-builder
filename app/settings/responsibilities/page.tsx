"use client";

import { useState } from "react";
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

export default function SettingsResponsibilitiesPage() {
  const {
    responsibilityGroups,
    createResponsibilityGroup,
    updateResponsibilityGroup,
    deleteResponsibilityGroup,
    notify,
  } = useStore();

  const [createOpen, setCreateOpen] = useState(false);
  const [newTitle, setNewTitle] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState("");
  const [deleteId, setDeleteId] = useState<string | null>(null);
  // Per-group new bullet state
  const [newBullets, setNewBullets] = useState<Record<string, string>>({});

  function create() {
    if (!newTitle.trim()) return;
    createResponsibilityGroup(newTitle.trim());
    notify("success", "Group created", newTitle.trim());
    setNewTitle("");
    setCreateOpen(false);
  }

  function renameGroup() {
    if (!editingId || !editTitle.trim()) return;
    updateResponsibilityGroup(editingId, { title: editTitle.trim() });
    notify("success", "Group renamed");
    setEditingId(null);
    setEditTitle("");
  }

  function addBullet(groupId: string, current: string[]) {
    const text = (newBullets[groupId] ?? "").trim();
    if (!text) return;
    updateResponsibilityGroup(groupId, { responsibilities: [...current, text] });
    setNewBullets((b) => ({ ...b, [groupId]: "" }));
  }

  function updateBullet(groupId: string, current: string[], idx: number, text: string) {
    const next = [...current];
    next[idx] = text;
    updateResponsibilityGroup(groupId, { responsibilities: next });
  }

  function removeBullet(groupId: string, current: string[], idx: number) {
    updateResponsibilityGroup(groupId, {
      responsibilities: current.filter((_, i) => i !== idx),
    });
  }

  const deleteTarget = responsibilityGroups.find((g) => g.id === deleteId);

  return (
    <>
      <PageHeader
        title="Common Responsibilities"
        subtitle="Reusable responsibility templates grouped by role. Apply them to projects in one click."
      />

      <div className="px-5 py-4">
        <div className="mb-4 flex justify-end">
          <Button tone="primary" icon={<IconPlus size={14} />} onClick={() => setCreateOpen(true)}>
            Add group
          </Button>
        </div>

        {responsibilityGroups.length === 0 ? (
          <Card>
            <p className="py-16 text-center text-[13px] text-ink-400">
              No groups yet — create the first one.
            </p>
          </Card>
        ) : (
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {responsibilityGroups.map((g) => (
              <Card key={g.id} padded={false} className="flex flex-col">
                {/* Card header */}
                <div className="flex items-center justify-between border-b border-line px-5 py-3">
                  <h3 className="font-display text-sm font-semibold text-ink-900">{g.title}</h3>
                  <div className="flex items-center gap-1">
                    <IconButton
                      label="Rename group"
                      tone="neutral"
                      size={28}
                      onClick={() => { setEditingId(g.id); setEditTitle(g.title); }}
                    >
                      <IconEdit size={12} />
                    </IconButton>
                    <IconButton
                      label="Delete group"
                      tone="danger"
                      size={28}
                      onClick={() => setDeleteId(g.id)}
                    >
                      <IconTrash size={12} />
                    </IconButton>
                  </div>
                </div>

                {/* Bullet list */}
                <div className="flex-1 px-5 py-3 space-y-1.5">
                  {g.responsibilities.length === 0 ? (
                    <p className="text-[13px] text-ink-400">No responsibilities yet.</p>
                  ) : (
                    g.responsibilities.map((r, i) => (
                      <div key={i} className="group/bullet flex items-start gap-2">
                        <span className="mt-2.5 size-1.5 shrink-0 rounded-full bg-ink-300" />
                        <input
                          value={r}
                          onChange={(e) => updateBullet(g.id, g.responsibilities, i, e.target.value)}
                          className="flex-1 rounded-[4px] border border-transparent bg-transparent py-1 px-1 text-[13px] leading-snug text-ink-800 hover:border-line hover:bg-white focus:border-brand-400 focus:outline-none focus:ring-1 focus:ring-brand-600/20"
                        />
                        <button
                          type="button"
                          aria-label="Remove"
                          onClick={() => removeBullet(g.id, g.responsibilities, i)}
                          className="mt-1.5 shrink-0 opacity-0 transition-opacity group-hover/bullet:opacity-100 text-ink-400 hover:text-danger"
                        >
                          <IconTrash size={12} />
                        </button>
                      </div>
                    ))
                  )}
                </div>

                {/* Add bullet */}
                <div className="border-t border-line px-5 py-3">
                  <div className="flex gap-2">
                    <input
                      value={newBullets[g.id] ?? ""}
                      onChange={(e) => setNewBullets((b) => ({ ...b, [g.id]: e.target.value }))}
                      placeholder="Add a responsibility…"
                      onKeyDown={(e) => e.key === "Enter" && addBullet(g.id, g.responsibilities)}
                      className="flex-1 rounded-[6px] border border-dashed border-line bg-white px-2 py-1.5 text-[13px] text-ink-800 placeholder:text-ink-400 focus:border-brand-400 focus:outline-none"
                    />
                    <Button size="sm" onClick={() => addBullet(g.id, g.responsibilities)}>
                      Add
                    </Button>
                  </div>
                </div>
              </Card>
            ))}
          </div>
        )}
      </div>

      {/* Create group modal */}
      <Modal
        open={createOpen}
        onClose={() => { setCreateOpen(false); setNewTitle(""); }}
        title="Create responsibility group"
        description="Name it after a role, e.g. Frontend Developer or Backend Developer."
        footer={
          <>
            <Button onClick={() => { setCreateOpen(false); setNewTitle(""); }}>Cancel</Button>
            <Button tone="primary" onClick={create} disabled={!newTitle.trim()}>
              Create group
            </Button>
          </>
        }
      >
        <Field label="Group title" required htmlFor="new-rg-title">
          <Input
            id="new-rg-title"
            data-autofocus
            value={newTitle}
            onChange={(e) => setNewTitle(e.target.value)}
            placeholder="e.g. Frontend Developer"
            onKeyDown={(e) => e.key === "Enter" && create()}
          />
        </Field>
      </Modal>

      {/* Rename modal */}
      <Modal
        open={!!editingId}
        onClose={() => setEditingId(null)}
        title="Rename group"
        footer={
          <>
            <Button onClick={() => setEditingId(null)}>Cancel</Button>
            <Button tone="primary" onClick={renameGroup} disabled={!editTitle.trim()}>
              Rename
            </Button>
          </>
        }
      >
        <Field label="Group title" required htmlFor="edit-rg-title">
          <Input
            id="edit-rg-title"
            data-autofocus
            value={editTitle}
            onChange={(e) => setEditTitle(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && renameGroup()}
          />
        </Field>
      </Modal>

      {/* Delete confirm */}
      <Modal
        open={!!deleteId}
        onClose={() => setDeleteId(null)}
        tone="danger"
        title="Delete this group?"
        description={`"${deleteTarget?.title}" and all its responsibility bullets will be permanently removed.`}
        footer={
          <>
            <Button onClick={() => setDeleteId(null)}>Cancel</Button>
            <Button
              tone="danger"
              data-autofocus
              onClick={() => {
                if (deleteId) deleteResponsibilityGroup(deleteId);
                notify("info", "Group deleted");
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
