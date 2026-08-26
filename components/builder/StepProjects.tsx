"use client";

import { useMemo, useState } from "react";
import type { Resume, ResumeProject } from "@/lib/types";
import { useStore } from "@/lib/store";
import { cx, matches, move, uid } from "@/lib/utils";
import {
  Button,
  Card,
  Field,
  IconButton,
  Input,
  Modal,
  Tooltip,
} from "@/components/ui/Primitives";
import {
  IconChevronDown,
  IconEdit,
  IconInfo,
  IconPlus,
  IconTrash,
} from "@/components/ui/Icon";
import { AutoTextarea, PickerPanel, TokenPicker } from "./Inputs";
import { DragBoard, DraggableSource, DropList, SortableRow } from "./Sortable";

export function StepProjects({
  resume,
  patch,
  onTouch,
}: {
  resume: Resume;
  patch: (p: Partial<Resume>) => void;
  onTouch: (section: "projects" | "experience") => void;
}) {
  const { projects, skills, cloneProjectForResume, createProject, notify } = useStore();

  const [query, setQuery] = useState("");
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});
  const [projectModal, setProjectModal] = useState(false);
  const [newProject, setNewProject] = useState({
    title: "",
    domain: "",
    database: "",
    description: "",
    technologies: [] as string[],
  });

  const techOptions = useMemo(
    () => Array.from(new Set(skills.map((s) => s.name))).sort(),
    [skills],
  );

  const results = useMemo(
    () =>
      projects.filter((p) =>
        matches(`${p.title} ${p.client} ${p.domain} ${p.technologies.join(" ")}`, query),
      ),
    [projects, query],
  );

  const usedSourceIds = new Set(resume.projects.map((p) => p.sourceId).filter(Boolean));

  /* ---------------- add / remove projects ---------------- */

  function addProject(masterId: string) {
    const cloned = cloneProjectForResume(masterId);
    if (!cloned) return;
    patch({ projects: [...resume.projects, cloned] });
    setExpanded((e) => ({ ...e, [cloned.id]: true }));
    onTouch("projects");
  }

  function addBlankProject() {
    const blank: ResumeProject = {
      id: uid("rp"),
      sourceId: null,
      title: "",
      role: "",
      technologies: [],
      database: "",
      description: "",
      responsibilities: [{ id: uid("rr"), text: "" }],
    };
    patch({ projects: [...resume.projects, blank] });
    setExpanded((e) => ({ ...e, [blank.id]: true }));
    onTouch("projects");
  }

  function updateProject(id: string, p: Partial<ResumeProject>) {
    patch({
      projects: resume.projects.map((proj) => (proj.id === id ? { ...proj, ...p } : proj)),
    });
    onTouch("projects");
  }

  function removeProject(id: string) {
    patch({ projects: resume.projects.filter((p) => p.id !== id) });
    onTouch("projects");
  }

  /* ---------------- responsibilities ---------------- */

  function addResponsibility(projectId: string) {
    const project = resume.projects.find((p) => p.id === projectId);
    if (!project) return;
    updateProject(projectId, {
      responsibilities: [...project.responsibilities, { id: uid("rr"), text: "" }],
    });
  }

  function updateResponsibility(projectId: string, respId: string, text: string) {
    const project = resume.projects.find((p) => p.id === projectId);
    if (!project) return;
    updateProject(projectId, {
      responsibilities: project.responsibilities.map((r) =>
        r.id === respId ? { ...r, text } : r,
      ),
    });
  }

  function removeResponsibility(projectId: string, respId: string) {
    const project = resume.projects.find((p) => p.id === projectId);
    if (!project) return;
    updateProject(projectId, {
      responsibilities: project.responsibilities.filter((r) => r.id !== respId),
    });
  }

  function saveNewProject() {
    if (!newProject.title.trim()) return;
    const created = createProject({
      title: newProject.title.trim(),
      client: "Internal",
      domain: newProject.domain.trim() || "General",
      description: newProject.description.trim(),
      technologies: newProject.technologies,
      database: newProject.database.trim(),
      responsibilities: [],
    });
    addProject(created.id);
    notify(
      "success",
      "Project added to master",
      `${created.title} is now reusable across every resume.`,
    );
    setNewProject({ title: "", domain: "", database: "", description: "", technologies: [] });
    setProjectModal(false);
  }

  /* ---------------- drag wiring ---------------- */

  function handleDrop(sourceId: string, listId: string) {
    if (listId === "projects") addProject(sourceId);
  }

  function handleSort(listId: string, activeId: string, overId: string) {
    if (listId === "projects") {
      const from = resume.projects.findIndex((p) => p.id === activeId);
      const to = resume.projects.findIndex((p) => p.id === overId);
      if (from < 0 || to < 0) return;
      patch({ projects: move(resume.projects, from, to) });
      onTouch("projects");
      return;
    }
    if (listId.startsWith("resp:")) {
      const projectId = listId.slice(5);
      const project = resume.projects.find((p) => p.id === projectId);
      if (!project) return;
      const from = project.responsibilities.findIndex((r) => r.id === activeId);
      const to = project.responsibilities.findIndex((r) => r.id === overId);
      if (from < 0 || to < 0) return;
      updateProject(projectId, { responsibilities: move(project.responsibilities, from, to) });
    }
  }

  return (
    <DragBoard onDrop={handleDrop} onSort={handleSort}>
      <div className="flex flex-col gap-6">
        <Card padded={false}>
          <header className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-6 py-4">
            <div>
              <h2 className="font-display text-base font-semibold text-ink-900">Projects</h2>
              <p className="mt-0.5 text-sm text-ink-500">
                Adding a project copies it. Editing the copy never changes the project master.
              </p>
            </div>
            <span className="rounded-full bg-line-soft px-2.5 py-1 text-xs font-medium tabular-nums text-ink-600">
              {resume.projects.length} {resume.projects.length === 1 ? "project" : "projects"}
            </span>
          </header>

          <div className="grid gap-6 p-6 @[560px]:grid-cols-[240px_minmax(0,1fr)]">
            <PickerPanel
              title="Project master"
              hint="Drag a project onto the canvas, or click Add"
              query={query}
              onQueryChange={setQuery}
              placeholder="Search project"
              resultCount={results.length}
              totalCount={projects.length}
              emptyLabel="No projects in the master list yet."
              createAction={
                <Button
                  tone="outline-brand"
                  size="sm"
                  icon={<IconPlus size={14} />}
                  className="w-full"
                  onClick={() => {
                    setNewProject((p) => ({ ...p, title: query.trim() }));
                    setProjectModal(true);
                  }}
                >
                  {query.trim() ? `Create “${query.trim()}”` : "Create new project"}
                </Button>
              }
            >
              <div className="flex flex-col gap-1">
                {results.map((p) => {
                  const used = usedSourceIds.has(p.id);
                  return (
                    <DraggableSource
                      key={p.id}
                      id={`src-pj-${p.id}`}
                      sourceId={p.id}
                      label={p.title}
                      className="hover:bg-line-soft"
                    >
                      <div className="py-1 pr-1">
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <p className="truncate font-display text-[13px] font-medium text-ink-900">
                              {p.title}
                            </p>
                            <p className="truncate text-xs text-ink-500">
                              {p.domain} · {p.technologies.slice(0, 3).join(", ")}
                            </p>
                          </div>
                          <Button
                            size="sm"
                            tone="ghost"
                            className={cx(
                              "!h-7 shrink-0 !px-2 !text-xs",
                              used
                                ? "text-ink-400"
                                : "text-brand-600 hover:bg-brand-50",
                            )}
                            onClick={() => addProject(p.id)}
                          >
                            {used ? "Add again" : "Add"}
                          </Button>
                        </div>
                      </div>
                    </DraggableSource>
                  );
                })}
              </div>
            </PickerPanel>

            <div className="min-w-0">
              <div className="mb-3 flex items-center justify-between gap-2">
                <h3 className="font-display text-[13px] font-semibold text-ink-900">
                  Resume canvas
                </h3>
                <Button
                  size="sm"
                  tone="ghost"
                  icon={<IconPlus size={14} />}
                  onClick={addBlankProject}
                >
                  Add blank project
                </Button>
              </div>

              <DropList
                listId="projects"
                ids={resume.projects.map((p) => p.id)}
                label="Resume projects"
                emptyHint="Drag a project from the master list to start"
                className="p-1"
              >
                <div className="flex flex-col gap-2">
                  {resume.projects.map((p, i) => (
                    <ProjectCard
                      key={p.id}
                      project={p}
                      index={i}
                      open={expanded[p.id] ?? false}
                      techOptions={techOptions}
                      onToggle={() => setExpanded((e) => ({ ...e, [p.id]: !(e[p.id] ?? false) }))}
                      onChange={(patchP) => updateProject(p.id, patchP)}
                      onRemove={() => removeProject(p.id)}
                      onAddResponsibility={() => addResponsibility(p.id)}
                      onChangeResponsibility={(rid, text) =>
                        updateResponsibility(p.id, rid, text)
                      }
                      onRemoveResponsibility={(rid) => removeResponsibility(p.id, rid)}
                    />
                  ))}
                </div>
              </DropList>
            </div>
          </div>
        </Card>
      </div>

      <Modal
        open={projectModal}
        onClose={() => setProjectModal(false)}
        title="Create a project"
        description="Saved to the project master, then copied onto this resume."
        width="md"
        footer={
          <>
            <Button onClick={() => setProjectModal(false)}>Cancel</Button>
            <Button tone="primary" onClick={saveNewProject} disabled={!newProject.title.trim()}>
              Create project
            </Button>
          </>
        }
      >
        <div className="grid gap-4 pb-4">
          <Field label="Project title" required htmlFor="new-pj-title">
            <Input
              id="new-pj-title"
              data-autofocus
              value={newProject.title}
              onChange={(e) => setNewProject((p) => ({ ...p, title: e.target.value }))}
              placeholder="e.g. Loyalty Rewards Platform"
            />
          </Field>
          <div className="grid gap-4 @[520px]:grid-cols-2">
            <Field label="Domain" htmlFor="new-pj-domain">
              <Input
                id="new-pj-domain"
                value={newProject.domain}
                onChange={(e) => setNewProject((p) => ({ ...p, domain: e.target.value }))}
                placeholder="e.g. Retail"
              />
            </Field>
            <Field label="Database" htmlFor="new-pj-db">
              <Input
                id="new-pj-db"
                value={newProject.database}
                onChange={(e) => setNewProject((p) => ({ ...p, database: e.target.value }))}
                placeholder="e.g. PostgreSQL"
              />
            </Field>
          </div>
          <Field label="Technology stack">
            <TokenPicker
              label="Technology"
              options={techOptions}
              selected={newProject.technologies}
              onChange={(next) => setNewProject((p) => ({ ...p, technologies: next }))}
            />
          </Field>
          <Field label="Description" htmlFor="new-pj-desc">
            <textarea
              id="new-pj-desc"
              rows={4}
              value={newProject.description}
              onChange={(e) => setNewProject((p) => ({ ...p, description: e.target.value }))}
              placeholder="What the product does and who uses it."
              className="w-full resize-y rounded-[6px] border border-line bg-white px-3 py-2 text-sm leading-relaxed text-ink-900 placeholder:text-ink-400 focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-600/25"
            />
          </Field>
        </div>
      </Modal>
    </DragBoard>
  );
}

/* ============================================================
   PROJECT CARD
   ============================================================ */

function ProjectCard({
  project,
  index,
  open,
  techOptions,
  onToggle,
  onChange,
  onRemove,
  onAddResponsibility,
  onChangeResponsibility,
  onRemoveResponsibility,
}: {
  project: ResumeProject;
  index: number;
  open: boolean;
  techOptions: string[];
  onToggle: () => void;
  onChange: (p: Partial<ResumeProject>) => void;
  onRemove: () => void;
  onAddResponsibility: () => void;
  onChangeResponsibility: (id: string, text: string) => void;
  onRemoveResponsibility: (id: string) => void;
}) {
  const [confirmRemove, setConfirmRemove] = useState(false);
  const respListId = `resp:${project.id}`;

  return (
    <>
      <SortableRow
        id={project.id}
        listId="projects"
        label={project.title || `Project ${index + 1}`}
        handleClassName="mt-3.5"
        className={cx(
          "rounded-[8px] border bg-white transition-colors duration-[180ms]",
          open ? "border-brand-400 shadow-raised" : "border-line",
        )}
      >
        <div>
          <div className={cx("flex items-center gap-2 px-3 py-2.5", open && "bg-line-soft/70")}>
            <button
              type="button"
              onClick={onToggle}
              aria-expanded={open}
              className="flex min-w-0 flex-1 items-center gap-2 text-left"
            >
              <span className="shrink-0 font-display text-[13px] font-semibold tabular-nums text-ink-400">
                {index + 1}.
              </span>
              <span className="min-w-0">
                <span className="block truncate font-display text-sm font-semibold text-ink-900">
                  {project.title || "Untitled project"}
                </span>
                <span className="block truncate text-xs text-ink-500">
                  {project.responsibilities.filter((r) => r.text.trim()).length} responsibilities
                  {project.technologies.length > 0 &&
                    ` · ${project.technologies.slice(0, 3).join(", ")}`}
                  {project.sourceId === null && " · manual entry"}
                </span>
              </span>
            </button>
            <Tooltip text={open ? "Collapse" : "Edit details"}>
              <IconButton
                label={open ? `Collapse ${project.title}` : `Edit ${project.title}`}
                tone="brand"
                size={28}
                onClick={onToggle}
              >
                <IconEdit size={13} />
              </IconButton>
            </Tooltip>
            <IconButton
              label={`Remove ${project.title || "project"} from resume`}
              tone="danger"
              size={28}
              onClick={() => setConfirmRemove(true)}
            >
              <IconTrash size={13} />
            </IconButton>
            <IconButton
              label={open ? "Collapse project" : "Expand project"}
              tone={open ? "solid" : "neutral"}
              size={28}
              onClick={onToggle}
            >
              <IconChevronDown
                size={14}
                className={cx("transition-transform duration-[180ms]", open && "rotate-180")}
              />
            </IconButton>
          </div>

          {open && (
            <div className="animate-fade space-y-5 border-t border-line p-4">
              <div className="grid gap-4 @[520px]:grid-cols-2">
                <Field label="Project title" htmlFor={`${project.id}-title`}>
                  <Input
                    id={`${project.id}-title`}
                    value={project.title}
                    onChange={(e) => onChange({ title: e.target.value })}
                    placeholder="Project name"
                  />
                </Field>
                <Field
                  label="Role on this project"
                  hint="Shown to the client alongside the project"
                  htmlFor={`${project.id}-role`}
                >
                  <Input
                    id={`${project.id}-role`}
                    value={project.role}
                    onChange={(e) => onChange({ role: e.target.value })}
                    placeholder="e.g. Senior React Developer"
                  />
                </Field>
              </div>

              <div className="grid gap-4 @[680px]:grid-cols-[minmax(0,1fr)_180px]">
                <Field label="Technology stack">
                  <TokenPicker
                    label="Technology"
                    options={techOptions}
                    selected={project.technologies}
                    onChange={(next) => onChange({ technologies: next })}
                  />
                </Field>
                <Field label="Database" htmlFor={`${project.id}-db`}>
                  <Input
                    id={`${project.id}-db`}
                    value={project.database}
                    onChange={(e) => onChange({ database: e.target.value })}
                    placeholder="e.g. MongoDB"
                  />
                </Field>
              </div>

              <Field label="Description" htmlFor={`${project.id}-desc`}>
                <textarea
                  id={`${project.id}-desc`}
                  rows={4}
                  value={project.description}
                  onChange={(e) => onChange({ description: e.target.value })}
                  placeholder="Describe the product for this client."
                  className="w-full resize-y rounded-[6px] border border-line bg-white px-3 py-2 text-[13px] leading-relaxed text-ink-900 placeholder:text-ink-400 hover:border-ink-300 focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-600/25"
                />
              </Field>

              <div>
                <div className="mb-2 flex items-center justify-between gap-2">
                  <h4 className="font-display text-[13px] font-medium text-ink-800">
                    Responsibilities
                  </h4>
                  <Button
                    size="sm"
                    tone="ghost"
                    icon={<IconPlus size={14} />}
                    onClick={onAddResponsibility}
                  >
                    Add responsibility
                  </Button>
                </div>

                <DropList
                  listId={respListId}
                  ids={project.responsibilities.map((r) => r.id)}
                  label={`Responsibilities for ${project.title || "project"}`}
                  emptyHint="No responsibilities yet — add the first one"
                >
                  <div className="flex flex-col gap-1">
                    {project.responsibilities.map((r, i) => (
                      <SortableRow
                        key={r.id}
                        id={r.id}
                        listId={respListId}
                        label={r.text.slice(0, 40) || `Responsibility ${i + 1}`}
                        className="rounded-[6px] border border-transparent hover:border-line hover:bg-white"
                      >
                        <div className="flex items-start gap-1">
                          <span
                            className="mt-3 size-1.5 shrink-0 rounded-full bg-ink-300"
                            aria-hidden="true"
                          />
                          <AutoTextarea
                            value={r.text}
                            onChange={(v) => onChangeResponsibility(r.id, v)}
                            ariaLabel={`Responsibility ${i + 1}`}
                            placeholder="What they did on this project"
                          />
                          <IconButton
                            label={`Remove responsibility ${i + 1}`}
                            size={28}
                            className="mt-1 opacity-0 transition-opacity duration-[120ms] group-hover/row:opacity-100 focus-visible:opacity-100"
                            onClick={() => onRemoveResponsibility(r.id)}
                          >
                            <IconTrash size={13} />
                          </IconButton>
                        </div>
                      </SortableRow>
                    ))}
                  </div>
                </DropList>
              </div>

              {project.sourceId && (
                <p className="flex items-start gap-2 rounded-[6px] border border-line bg-canvas px-3 py-2 text-xs text-ink-600">
                  <IconInfo size={13} className="mt-0.5 shrink-0 text-ink-400" />
                  This is a resume-specific copy. The project master keeps its original wording.
                </p>
              )}
            </div>
          )}
        </div>
      </SortableRow>

      <Modal
        open={confirmRemove}
        onClose={() => setConfirmRemove(false)}
        tone="danger"
        title="Remove this project from the resume?"
        description={`${project.title || "This project"} and its edited responsibilities will be dropped from this resume. The project master is not affected.`}
        footer={
          <>
            <Button onClick={() => setConfirmRemove(false)}>Cancel</Button>
            <Button
              tone="danger"
              data-autofocus
              onClick={() => {
                setConfirmRemove(false);
                onRemove();
              }}
            >
              Remove
            </Button>
          </>
        }
      />
    </>
  );
}
