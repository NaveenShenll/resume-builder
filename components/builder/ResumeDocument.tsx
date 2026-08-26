"use client";

import type { Resume, ResumeTemplate, SectionKey } from "@/lib/types";
import { cx, experienceText } from "@/lib/utils";

/* ============================================================
   The resume document.

   Design lives here (driven by the template's layout), content
   comes from the resume. The recruiter never formats anything.
   ============================================================ */

export function ResumeDocument({
  resume,
  template,
  clientName,
  /** The section that changed most recently. The nonce makes a repeat
      edit to the same section replay the highlight. */
  echo,
  scale = 1,
}: {
  resume: Resume;
  template: ResumeTemplate;
  clientName: string;
  echo?: EchoSignal | null;
  scale?: number;
}) {
  const visible = resume.sections.filter((s) => s.visible);
  const order = visible.map((s) => s.key);
  const has = (key: SectionKey) => order.includes(key);

  const Layout = template.layout === "modern-clean" ? ModernLayout : CorporateLayout;

  return (
    <div
      className="origin-top bg-white"
      style={scale !== 1 ? { transform: `scale(${scale})`, width: `${100 / scale}%` } : undefined}
    >
      <Layout
        resume={resume}
        clientName={clientName}
        order={order}
        has={has}
        echo={echo ?? null}
      />
    </div>
  );
}

export interface EchoSignal {
  key: SectionKey;
  /** Increments on every edit so the same section can flash twice. */
  nonce: number;
}

interface LayoutProps {
  resume: Resume;
  clientName: string;
  order: SectionKey[];
  has: (k: SectionKey) => boolean;
  echo: EchoSignal | null;
}

/* ============================================================
   SIGNATURE: the change-echo wrapper.
   Every section flashes and shows a rail marker the moment its
   content changes in the editor, so the recruiter can see where
   their edit landed in the document.
   ============================================================ */

function Echo({
  sectionKey,
  echo,
  children,
  className,
}: {
  sectionKey: SectionKey;
  echo: EchoSignal | null;
  children: React.ReactNode;
  className?: string;
}) {
  const live = echo?.key === sectionKey;
  const pulse = live ? echo!.nonce : 0;

  return (
    <div data-section={sectionKey} className={cx("relative", className)}>
      {live && (
        <>
          <span
            key={`rail-${pulse}`}
            aria-hidden="true"
            className="animate-rail absolute -left-[6px] top-0 h-full w-[3px] rounded-full bg-brand-600"
          />
          <span
            key={`flash-${pulse}`}
            aria-hidden="true"
            className="animate-echo pointer-events-none absolute -inset-x-1 -inset-y-0.5 rounded"
          />
        </>
      )}
      <div className="relative">{children}</div>
    </div>
  );
}

/* ============================================================
   CORPORATE TABLE LAYOUT

   A faithful rendering of the approved company DOCX
   (Madhavan Senior Java Developer, 19 Aug 2026):

     page     US Letter; 1440tw top/bottom, 1800tw left/right margins
     table    10260tw wide, indented -612tw, fixed layout
     columns  1713tw / 8547tw  ->  16.7% / 83.3%
     borders  single 0.5pt #000000 on every edge, inside and out
     labels   column 1 shaded #E0E0E0, vertically centred, on every row
     type     Times New Roman 12pt throughout, no per-run overrides
   ============================================================ */

const LABEL_FILL = "#E0E0E0";
const RULE = "#000000";

/** Column 1 — the shaded label cell. */
function Label({ children }: { children: React.ReactNode }) {
  return (
    <th
      scope="row"
      className="px-[6px] py-[3px] text-left align-middle font-normal"
      style={{ backgroundColor: LABEL_FILL, border: `1px solid ${RULE}` }}
    >
      {children}
    </th>
  );
}

/** Column 2 — the content cell. */
function Value({
  children,
  sectionKey,
  echo,
}: {
  children: React.ReactNode;
  sectionKey: SectionKey;
  echo: EchoSignal | null;
}) {
  return (
    <td className="px-[6px] py-[3px] align-top" style={{ border: `1px solid ${RULE}` }}>
      <Echo sectionKey={sectionKey} echo={echo}>
        {children}
      </Echo>
    </td>
  );
}

/** "Technology: Java, Spring Boot" — bold label, plain value, one line. */
function InlineField({ label, value }: { label: string; value: string }) {
  return (
    <p>
      <strong className="font-bold">{label} </strong>
      {value}
    </p>
  );
}

function Bullets({ items }: { items: { id: string; text: string }[] }) {
  const shown = items.filter((i) => i.text.trim());
  if (shown.length === 0) return null;
  return (
    <ul className="pl-8 list-disc list-outside">
      {shown.map((i) => (
        <li key={i.id} className="pl-1">{i.text}</li>
      ))}
    </ul>
  );
}

function CorporateLayout({ resume, order, has, echo }: LayoutProps) {
  const rows: React.ReactNode[] = [];

  for (const key of order) {
    if (key === "employee") continue; // rendered as the identity rows below

    if (key === "skills" && resume.skillGroups.length > 0) {
      rows.push(
        <tr key="skills">
          <Label>Skill Set:</Label>
          <Value sectionKey="skills" echo={echo}>
            {resume.skillGroups
              .filter((g) => g.skills.length > 0)
              .map((g) => (
                <InlineField key={g.id} label={`${g.category}:`} value={g.skills.join(", ")} />
              ))}
          </Value>
        </tr>,
      );
    }

    if (key === "summary" && resume.summaryBlocks.length > 0) {
      rows.push(
        <tr key="summary">
          <Label>Professional Summary</Label>
          <Value sectionKey="summary" echo={echo}>
            <Bullets items={resume.summaryBlocks} />
          </Value>
        </tr>,
      );
    }

    if (key === "experience" && resume.experience.length > 0) {
      rows.push(
        <tr key="experience">
          <Label>Experience Details:</Label>
          <Value sectionKey="experience" echo={echo}>
            {resume.experience.map((x) => (
              <div key={x.id} className="mb-[6px] last:mb-0">
                <p>
                  <strong className="font-bold">{x.role}</strong>
                </p>
                <p>{[x.company, x.location, x.period].filter(Boolean).join(" — ")}</p>
              </div>
            ))}
          </Value>
        </tr>,
      );
    }

    if (key === "projects") {
      resume.projects.forEach((p, i) => {
        rows.push(
          <tr key={p.id}>
            <Label>{`Project #${i + 1}`}</Label>
            <Value sectionKey="projects" echo={echo}>
              <p>
                <strong className="font-bold">Title: </strong>
                <strong className="font-bold">{p.title || "Untitled project"}</strong>
              </p>
              {p.role.trim() && <InlineField label="Role:" value={p.role} />}
              {p.technologies.length > 0 && (
                <InlineField label="Technology:" value={p.technologies.join(", ")} />
              )}
              {p.database.trim() && <InlineField label="Database:" value={p.database} />}
              {p.description.trim() && (
                <>
                  <p>
                    <strong className="font-bold">Description:</strong>
                  </p>
                  <p className="text-justify">{p.description}</p>
                </>
              )}
              {p.responsibilities.some((r) => r.text.trim()) && (
                <>
                  <p>
                    <strong className="font-bold">Responsibilities:</strong>
                  </p>
                  <Bullets items={p.responsibilities} />
                </>
              )}
            </Value>
          </tr>,
        );
      });
    }

    if (key === "education" && resume.education) {
      rows.push(
        <tr key="education">
          <Label>Education:</Label>
          <Value sectionKey="education" echo={echo}>
            <p>{resume.education}</p>
          </Value>
        </tr>,
      );
    }

    if (key === "certifications" && resume.certifications.length > 0) {
      rows.push(
        <tr key="certifications">
          <Label>Certifications:</Label>
          <Value sectionKey="certifications" echo={echo}>
            <Bullets items={resume.certifications.map((c, i) => ({ id: `c${i}`, text: c }))} />
          </Value>
        </tr>,
      );
    }
  }

  const empty = rows.length === 0 && !has("employee");

  return (
    /* The page: Letter width with the template's own margins. The table is
       wider than the text column and hangs into the left margin, which is
       what the -612tw table indent does in Word. */
    <div
      className="doc-body text-[12pt] leading-[1.2]"
      style={{
        fontFamily: '"Times New Roman", Times, serif',
        color: "#000",
        padding: "1in 0.55in 1in 0.825in",
      }}
    >
      <table className="w-full border-collapse" style={{ tableLayout: "fixed" }}>
        <colgroup>
          <col style={{ width: "16.7%" }} />
          <col style={{ width: "83.3%" }} />
        </colgroup>
        <tbody>
          <tr>
            <td
              colSpan={2}
              className="px-[6px] py-[3px] align-middle"
              style={{ backgroundColor: LABEL_FILL, border: `1px solid ${RULE}` }}
            >
              <strong className="font-bold">Professional Experience Details:</strong>
            </td>
          </tr>

          {has("employee") && (
            <>
              <tr>
                <Label>Name:</Label>
                <Value sectionKey="employee" echo={echo}>
                  <p>
                    <strong className="font-bold">{resume.employeeName || "—"}</strong>
                  </p>
                </Value>
              </tr>
              <tr>
                <Label>Qualification</Label>
                <Value sectionKey="employee" echo={echo}>
                  <p>{resume.qualification || "—"}</p>
                </Value>
              </tr>
              <tr>
                <Label>Designation:</Label>
                <Value sectionKey="employee" echo={echo}>
                  <p>{resume.designation || "—"}</p>
                </Value>
              </tr>
              <tr>
                <Label>Experience:</Label>
                <Value sectionKey="employee" echo={echo}>
                  <p>{experienceText(resume)}</p>
                </Value>
              </tr>
            </>
          )}

          {rows}
        </tbody>
      </table>

      {empty && (
        <p className="py-12 text-center" style={{ color: "#666" }}>
          Every section is hidden. Turn one on from Arrange sections.
        </p>
      )}
    </div>
  );
}

/* ============================================================
   MODERN CLEAN LAYOUT — the alternate template
   ============================================================ */

function ModernLayout({ resume, clientName, order, has, echo }: LayoutProps) {
  const blocks = order.filter((k) => k !== "employee");

  return (
    <div
      className="doc-body px-12 py-12 text-[13px] leading-relaxed"
      style={{ fontFamily: "Calibri, Inter, sans-serif", color: "#1a1a1a" }}
    >
      {has("employee") && (
        <Echo sectionKey="employee" echo={echo} className="mb-8">
          <header className="border-b-2 pb-4" style={{ borderColor: "#1b5fe0" }}>
            <h1 className="text-[26px] font-semibold leading-tight tracking-[-0.02em] text-[#101828]">
              {resume.employeeName || "Employee name"}
            </h1>
            <p className="mt-1 text-[15px] font-medium" style={{ color: "#1b5fe0" }}>
              {resume.designation || "Designation"}
            </p>
            <div className="mt-3 flex flex-wrap gap-x-6 gap-y-1 text-[12px] text-[#555]">
              <span>
                <strong className="font-semibold text-[#333]">Experience</strong>{" "}
                {experienceText(resume)}
              </span>
              {resume.qualification && (
                <span>
                  <strong className="font-semibold text-[#333]">Qualification</strong>{" "}
                  {resume.qualification}
                </span>
              )}
              {clientName && (
                <span>
                  <strong className="font-semibold text-[#333]">Prepared for</strong> {clientName}
                </span>
              )}
            </div>
          </header>
        </Echo>
      )}

      <div className="space-y-7">
        {blocks.map((key) => {
          if (key === "summary" && resume.summaryBlocks.length > 0)
            return (
              <ModernBlock key={key} title="Professional Summary" sectionKey="summary" echo={echo}>
                <ul className="pl-8 list-disc list-outside space-y-1.5">
                  {resume.summaryBlocks.map((b) => (
                    <li key={b.id} className="pl-1">{b.text}</li>
                  ))}
                </ul>
              </ModernBlock>
            );

          if (key === "skills" && resume.skillGroups.length > 0)
            return (
              <ModernBlock key={key} title="Skills" sectionKey="skills" echo={echo}>
                <dl className="grid gap-2 sm:grid-cols-[180px_1fr]">
                  {resume.skillGroups
                    .filter((g) => g.skills.length > 0)
                    .map((g) => (
                      <div key={g.id} className="contents">
                        <dt className="font-semibold text-[#333]">{g.category}</dt>
                        <dd>{g.skills.join(" · ")}</dd>
                      </div>
                    ))}
                </dl>
              </ModernBlock>
            );

          if (key === "experience" && resume.experience.length > 0)
            return (
              <ModernBlock key={key} title="Experience" sectionKey="experience" echo={echo}>
                <div className="space-y-3">
                  {resume.experience.map((x) => (
                    <div key={x.id} className="border-l-2 pl-4" style={{ borderColor: "#e4e7ec" }}>
                      <p className="font-semibold">{x.role}</p>
                      <p className="text-[12px] text-[#555]">
                        {[x.company, x.location, x.period].filter(Boolean).join(" · ")}
                      </p>
                    </div>
                  ))}
                </div>
              </ModernBlock>
            );

          if (key === "projects" && resume.projects.length > 0)
            return (
              <ModernBlock key={key} title="Projects" sectionKey="projects" echo={echo}>
                <div className="space-y-5">
                  {resume.projects.map((p, i) => (
                    <div key={p.id}>
                      <p className="text-[14px] font-semibold">
                        <span className="mr-2" style={{ color: "#1b5fe0" }}>
                          {String(i + 1).padStart(2, "0")}
                        </span>
                        {p.title || "Untitled project"}
                        {p.role && <span className="font-normal text-[#555]"> — {p.role}</span>}
                      </p>
                      {(p.technologies.length > 0 || p.database) && (
                        <p className="mt-1 text-[12px] text-[#555]">
                          {[...p.technologies, p.database].filter(Boolean).join(" · ")}
                        </p>
                      )}
                      {p.description && <p className="mt-1.5 text-justify">{p.description}</p>}
                      {p.responsibilities.length > 0 && (
                        <ul className="pl-8 mt-1.5 list-disc list-outside space-y-1">
                          {p.responsibilities
                            .filter((r) => r.text.trim())
                            .map((r) => (
                              <li key={r.id} className="pl-1">{r.text}</li>
                            ))}
                        </ul>
                      )}
                    </div>
                  ))}
                </div>
              </ModernBlock>
            );

          if (key === "education" && resume.education)
            return (
              <ModernBlock key={key} title="Education" sectionKey="education" echo={echo}>
                <p>{resume.education}</p>
              </ModernBlock>
            );

          if (key === "certifications" && resume.certifications.length > 0)
            return (
              <ModernBlock
                key={key}
                title="Certifications"
                sectionKey="certifications"
                echo={echo}
              >
                <ul className="pl-8 list-disc list-outside space-y-1">
                  {resume.certifications.map((c, i) => (
                    <li key={`${c}-${i}`} className="pl-1">{c}</li>
                  ))}
                </ul>
              </ModernBlock>
            );

          return null;
        })}
      </div>
    </div>
  );
}

function ModernBlock({
  title,
  children,
  sectionKey,
  echo,
}: {
  title: string;
  children: React.ReactNode;
  sectionKey: SectionKey;
  echo: EchoSignal | null;
}) {
  return (
    <Echo sectionKey={sectionKey} echo={echo}>
      <section>
        <h2
          className="mb-2 text-[11px] font-semibold uppercase tracking-[0.14em]"
          style={{ color: "#1b5fe0" }}
        >
          {title}
        </h2>
        {children}
      </section>
    </Echo>
  );
}
