"use client";

import { useState } from "react";
import type { Resume } from "@/lib/types";
import { useStore } from "@/lib/store";
import { formatExperience } from "@/lib/utils";
import { Button, Card, Field, Input, Modal, Select } from "@/components/ui/Primitives";
import { Combobox } from "./Inputs";
import { IconInfo, IconPlus } from "@/components/ui/Icon";

const QUALIFICATIONS = [
  "MCA",
  "MBA",
  "M.Tech Software Engineering",
  "M.Sc Statistics",
  "B.E. Computer Science",
  "B.E. Electronics",
  "B.Tech Computer Science",
  "B.Tech Information Technology",
  "B.Sc Computer Science",
  "BCA",
  "Diploma in Computer Engineering",
];

export function StepBasic({
  resume,
  patch,
  errors,
  isNew,
}: {
  resume: Resume;
  patch: (p: Partial<Resume>) => void;
  errors: Record<string, string>;
  isNew: boolean;
}) {
  const { employees, clients, createClient, notify } = useStore();
  const [clientModalOpen, setClientModalOpen] = useState(false);
  const [newClient, setNewClient] = useState({ name: "", industry: "" });

  const employee = employees.find((e) => e.id === resume.employeeId);

  /** Selecting an employee snapshots their master record onto the resume.
      Later master edits never flow back in, and edits here never flow out. */
  function selectEmployee(id: string) {
    const e = employees.find((x) => x.id === id);
    if (!e) return;
    patch({
      employeeId: e.id,
      employeeName: e.name,
      employeeCode: e.code,
      qualification: e.qualification,
      // Pre-filled as a starting point — both are client-specific and editable.
      designation: resume.designation || e.designation,
      experienceYears: resume.experienceYears || e.totalExperienceYears,
      experienceMonths: resume.experienceMonths || e.totalExperienceMonths,
      education: resume.education || e.education,
      certifications:
        resume.certifications.length > 0 ? resume.certifications : [...e.certifications],
    });
  }

  function saveClient() {
    if (!newClient.name.trim()) return;
    const created = createClient(newClient.name, newClient.industry || "Not specified");
    patch({ clientId: created.id });
    setNewClient({ name: "", industry: "" });
    setClientModalOpen(false);
    notify("success", "Client added", `${created.name} is now available for every resume.`);
  }

  return (
    <div className="flex flex-col gap-6">
      <Card>
        <div className="mb-6 flex items-start justify-between gap-4">
          <div>
            <h2 className="font-display text-base font-semibold text-ink-900">Basic information</h2>
            <p className="mt-1 text-sm text-ink-500">
              Designation and experience are recorded against this client only.
            </p>
          </div>
        </div>

        <div className="grid gap-5 @[520px]:grid-cols-2">
            <Field
              label="Employee"
              required
              error={errors.employeeId}
              hint={employee ? `${employee.code} · ${employee.location}` : "Pick the employee to build this resume from"}
              className="@[520px]:col-span-2"
            >
              <Combobox
                label="Select employee"
                items={employees}
                value={resume.employeeId}
                onSelect={selectEmployee}
                getLabel={(e) => e.name}
                getSub={(e) =>
                  `${e.code} · ${e.designation} · ${formatExperience(e.totalExperienceYears, e.totalExperienceMonths)}`
                }
                placeholder="Search employee"
                emptyLabel="Select employee"
                invalid={Boolean(errors.employeeId)}
              />
            </Field>

            <Field label="Client" required error={errors.clientId}>
              <div className="flex items-center gap-2">
                <div className="min-w-0 flex-1">
                  <Combobox
                    label="Select client"
                    items={clients}
                    value={resume.clientId}
                    onSelect={(id) => patch({ clientId: id })}
                    getLabel={(c) => c.name}
                    getSub={(c) => c.industry}
                    placeholder="Search client"
                    emptyLabel="Select client"
                    invalid={Boolean(errors.clientId)}
                  />
                </div>
                <Button
                  tone="primary"
                  onClick={() => setClientModalOpen(true)}
                  aria-label="Add a new client"
                  className="!w-10 !px-0"
                >
                  <IconPlus size={16} />
                </Button>
              </div>
            </Field>

            <Field label="Qualification" htmlFor="qualification">
              <Select
                id="qualification"
                value={resume.qualification}
                onChange={(e) => patch({ qualification: e.target.value })}
              >
                <option value="">Select qualification</option>
                {Array.from(new Set([...QUALIFICATIONS, resume.qualification].filter(Boolean))).map(
                  (q) => (
                    <option key={q} value={q}>
                      {q}
                    </option>
                  ),
                )}
              </Select>
            </Field>

            <Field
              label="Designation for client"
              required
              error={errors.designation}
              hint={
                employee && employee.designation !== resume.designation
                  ? `Master designation: ${employee.designation}`
                  : "Free text — this is what the client sees"
              }
              htmlFor="designation"
              className="@[520px]:col-span-2"
            >
              <Input
                id="designation"
                value={resume.designation}
                onChange={(e) => patch({ designation: e.target.value })}
                placeholder="e.g. Senior React Developer"
                invalid={Boolean(errors.designation)}
              />
            </Field>

            <Field
              label="Relevant experience"
              required
              error={errors.experience}
              hint={
                employee
                  ? `Total at company: ${formatExperience(employee.totalExperienceYears, employee.totalExperienceMonths)}`
                  : undefined
              }
              className="@[520px]:col-span-2"
            >
              <div className="flex items-center gap-3">
                <div className="flex items-center gap-2">
                  <Input
                    type="number"
                    min={0}
                    max={50}
                    value={resume.experienceYears}
                    onChange={(e) =>
                      patch({ experienceYears: clamp(Number(e.target.value), 0, 50) })
                    }
                    aria-label="Experience years"
                    className="w-[76px] px-2 text-center tabular-nums"
                    invalid={Boolean(errors.experience)}
                  />
                  <span className="text-sm text-ink-600">Years</span>
                </div>
                <div className="flex items-center gap-2">
                  <Input
                    type="number"
                    min={0}
                    max={11}
                    value={resume.experienceMonths}
                    onChange={(e) =>
                      patch({ experienceMonths: clamp(Number(e.target.value), 0, 11) })
                    }
                    aria-label="Experience months"
                    className="w-[76px] px-2 text-center tabular-nums"
                  />
                  <span className="text-sm text-ink-600">Months</span>
                </div>
              </div>
            </Field>

            <Field
              label="Experience shown on the resume"
              hint={
                resume.experienceLabel.trim()
                  ? "Overrides the calculated value in the document"
                  : `Leave empty to print “${formatExperience(resume.experienceYears, resume.experienceMonths)}”`
              }
              htmlFor="experience-label"
              className="@[520px]:col-span-2"
            >
              <Input
                id="experience-label"
                value={resume.experienceLabel}
                onChange={(e) => patch({ experienceLabel: e.target.value })}
                placeholder="e.g. 8+ Years"
              />
            </Field>

            <Field label="Status" htmlFor="status">
              <Select
                id="status"
                value={resume.status}
                onChange={(e) => patch({ status: e.target.value as Resume["status"] })}
              >
                {["Draft", "Ready", "Submitted", "Archived"].map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </Select>
            </Field>

            <Field
              label="Submission date"
              hint="Leave empty until the resume goes to the client"
              htmlFor="submitted"
            >
              <Input
                id="submitted"
                type="date"
                value={resume.submissionDate ?? ""}
                onChange={(e) => patch({ submissionDate: e.target.value || null })}
              />
            </Field>
        </div>
      </Card>

      {isNew && (
        <p className="flex items-start gap-2 rounded-[8px] border border-brand-100 bg-brand-50 px-4 py-3 text-[13px] text-brand-800">
          <IconInfo size={15} className="mt-0.5 shrink-0" />
          The employee master record is never modified. This resume holds its own copy of every
          field, so the same employee can be presented differently to each client.
        </p>
      )}

      <Modal
        open={clientModalOpen}
        onClose={() => setClientModalOpen(false)}
        title="Add a client"
        description="New clients become available to every resume in this session."
        footer={
          <>
            <Button onClick={() => setClientModalOpen(false)}>Cancel</Button>
            <Button tone="primary" onClick={saveClient} disabled={!newClient.name.trim()}>
              Add client
            </Button>
          </>
        }
      >
        <div className="grid gap-4 pb-4">
          <Field label="Client name" required htmlFor="new-client-name">
            <Input
              id="new-client-name"
              data-autofocus
              value={newClient.name}
              onChange={(e) => setNewClient((c) => ({ ...c, name: e.target.value }))}
              placeholder="e.g. Vertex Financial"
            />
          </Field>
          <Field label="Industry" htmlFor="new-client-industry">
            <Input
              id="new-client-industry"
              value={newClient.industry}
              onChange={(e) => setNewClient((c) => ({ ...c, industry: e.target.value }))}
              placeholder="e.g. Banking & Financial Services"
            />
          </Field>
        </div>
      </Modal>
    </div>
  );
}

function clamp(v: number, min: number, max: number) {
  if (Number.isNaN(v)) return min;
  return Math.min(max, Math.max(min, Math.trunc(v)));
}
