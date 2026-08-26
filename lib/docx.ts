import {
  AlignmentType,
  BorderStyle,
  Document,
  HeadingLevel,
  Packer,
  Paragraph,
  ShadingType,
  Table,
  TableCell,
  TableRow,
  TextRun,
  VerticalAlign,
  WidthType,
} from "docx";
import type { Resume, ResumeProject, ResumeTemplate, SectionKey } from "./types";
import { experienceText } from "./utils";

/* ============================================================
   DOCX generation.

   Front end only: the document is assembled in the browser from
   the resume content plus the *layout* recorded on the template
   the resume was generated with, so every resume keeps rendering
   in the format it was approved under.

   The `corporate-table` layout below reproduces the approved
   company file (Madhavan Senior Java Developer, 19 Aug 2026)
   measurement for measurement:

     page     Letter 12240 x 15840 tw
     margins  1440 top/bottom, 1800 left/right
     table    10260 tw wide, -612 tw indent, fixed layout
     columns  1713 / 8547 tw
     borders  single sz=4 (0.5pt) #000000, inside and out
     labels   column 1 shaded E0E0E0, vertically centred
     type     Times New Roman, sz 24 (12pt)

   Note on uploaded files: parsing an arbitrary uploaded .docx and
   substituting {{placeholders}} inside its own XML needs a server
   step. Uploaded templates are therefore preserved and versioned
   here, and the layout key drives generation.
   ============================================================ */

const FONT = "Times New Roman";
const SIZE = 24; // half-points -> 12pt
const LABEL_FILL = "E0E0E0";
const RULE = { style: BorderStyle.SINGLE, size: 4, color: "000000" } as const;
const CELL_BORDERS = { top: RULE, bottom: RULE, left: RULE, right: RULE };
const LABEL_W = 1713;
const VALUE_W = 8547;
const TABLE_W = LABEL_W + VALUE_W; // 10260
const CELL_MARGINS = { top: 30, bottom: 30, left: 90, right: 90 };

const BRAND = "1B5FE0";

/** Placeholder contract the uploaded DOCX templates are authored against. */
export const TEMPLATE_PLACEHOLDERS = [
  "{{employee_name}}",
  "{{qualification}}",
  "{{designation}}",
  "{{experience}}",
  "{{skills}}",
  "{{professional_summary}}",
  "{{#projects}} … {{/projects}}",
  "{{project_title}}",
  "{{technology_stack}}",
  "{{database}}",
  "{{project_description}}",
  "{{#responsibilities}} … {{/responsibilities}}",
  "{{experience_section}}",
  "{{education}}",
  "{{certifications}}",
] as const;

function text(value: string, opts: { bold?: boolean; size?: number; color?: string } = {}) {
  return new TextRun({
    text: value,
    bold: opts.bold,
    size: opts.size ?? SIZE,
    color: opts.color,
    font: FONT,
  });
}

/** A plain body paragraph with no extra spacing — Word inherits the rest. */
function para(children: TextRun[], opts: { justified?: boolean } = {}) {
  return new Paragraph({
    children,
    alignment: opts.justified ? AlignmentType.JUSTIFIED : undefined,
    spacing: { after: 0 },
  });
}

function bullet(value: string) {
  return new Paragraph({
    children: [text(value)],
    bullet: { level: 0 },
    spacing: { after: 0 },
  });
}

/** "Technology: Java, Spring Boot" — bold label, plain value. */
function inlineField(label: string, value: string) {
  return para([text(`${label} `, { bold: true }), text(value)]);
}

function labelCell(label: string) {
  return new TableCell({
    children: [para([text(label)])],
    borders: CELL_BORDERS,
    width: { size: LABEL_W, type: WidthType.DXA },
    shading: { type: ShadingType.CLEAR, fill: LABEL_FILL, color: "auto" },
    verticalAlign: VerticalAlign.CENTER,
    margins: CELL_MARGINS,
  });
}

function valueCell(children: Paragraph[]) {
  return new TableCell({
    children: children.length > 0 ? children : [para([text("")])],
    borders: CELL_BORDERS,
    width: { size: VALUE_W, type: WidthType.DXA },
    verticalAlign: VerticalAlign.TOP,
    margins: CELL_MARGINS,
  });
}

function row(label: string, body: Paragraph[]) {
  return new TableRow({ children: [labelCell(label), valueCell(body)] });
}

/* ---------------- section content builders ---------------- */

function skillParagraphs(resume: Resume) {
  return resume.skillGroups
    .filter((g) => g.skills.length > 0)
    .map((g) => inlineField(`${g.category}:`, g.skills.join(", ")));
}

function summaryParagraphs(resume: Resume) {
  return resume.summaryBlocks.filter((b) => b.text.trim()).map((b) => bullet(b.text));
}

function experienceParagraphs(resume: Resume) {
  return resume.experience.flatMap((x) => [
    para([text(x.role, { bold: true })]),
    para([text([x.company, x.location, x.period].filter(Boolean).join(" — "))]),
  ]);
}

/** One project cell, in the template's own order and labelling. */
function projectParagraphs(p: ResumeProject) {
  const out: Paragraph[] = [
    para([text("Title: ", { bold: true }), text(p.title || "Untitled project", { bold: true })]),
  ];
  if (p.role.trim()) out.push(inlineField("Role:", p.role));
  if (p.technologies.length) out.push(inlineField("Technology:", p.technologies.join(", ")));
  if (p.database.trim()) out.push(inlineField("Database:", p.database));
  if (p.description.trim()) {
    out.push(para([text("Description:", { bold: true })]));
    out.push(para([text(p.description)], { justified: true }));
  }
  const resp = p.responsibilities.filter((r) => r.text.trim());
  if (resp.length) {
    out.push(para([text("Responsibilities:", { bold: true })]));
    resp.forEach((r) => out.push(bullet(r.text)));
  }
  return out;
}

/* ---------------- corporate (table) layout ---------------- */

function corporateDocument(resume: Resume, order: SectionKey[]): Document {
  const rows: TableRow[] = [
    new TableRow({
      children: [
        new TableCell({
          children: [para([text("Professional Experience Details:", { bold: true })])],
          columnSpan: 2,
          borders: CELL_BORDERS,
          shading: { type: ShadingType.CLEAR, fill: LABEL_FILL, color: "auto" },
          verticalAlign: VerticalAlign.CENTER,
          margins: CELL_MARGINS,
        }),
      ],
    }),
  ];

  for (const key of order) {
    if (key === "employee") {
      rows.push(row("Name:", [para([text(resume.employeeName, { bold: true })])]));
      rows.push(row("Qualification", [para([text(resume.qualification)])]));
      rows.push(row("Designation:", [para([text(resume.designation)])]));
      rows.push(row("Experience:", [para([text(experienceText(resume))])]));
    }
    if (key === "skills" && resume.skillGroups.length) {
      rows.push(row("Skill Set:", skillParagraphs(resume)));
    }
    if (key === "summary" && resume.summaryBlocks.length) {
      rows.push(row("Professional Summary", summaryParagraphs(resume)));
    }
    if (key === "experience" && resume.experience.length) {
      rows.push(row("Experience Details:", experienceParagraphs(resume)));
    }
    if (key === "projects") {
      resume.projects.forEach((p, i) => {
        rows.push(row(`Project #${i + 1}`, projectParagraphs(p)));
      });
    }
    if (key === "education" && resume.education) {
      rows.push(row("Education:", [para([text(resume.education)])]));
    }
    if (key === "certifications" && resume.certifications.length) {
      rows.push(row("Certifications:", resume.certifications.map((c) => bullet(c))));
    }
  }

  return new Document({
    styles: { default: { document: { run: { font: FONT, size: SIZE } } } },
    sections: [
      {
        properties: {
          page: {
            size: { width: 12240, height: 15840 },
            margin: { top: 1440, bottom: 1440, left: 1800, right: 1800 },
          },
        },
        children: [
          new Table({
            rows,
            width: { size: TABLE_W, type: WidthType.DXA },
            // The table is wider than the text column and hangs into the
            // left margin, exactly as the source file does.
            indent: { size: -612, type: WidthType.DXA },
            columnWidths: [LABEL_W, VALUE_W],
            layout: "fixed",
            borders: {
              top: RULE,
              bottom: RULE,
              left: RULE,
              right: RULE,
              insideHorizontal: RULE,
              insideVertical: RULE,
            },
          }),
        ],
      },
    ],
  });
}

/* ---------------- modern (flowing) layout ---------------- */

function modernDocument(resume: Resume, order: SectionKey[], clientName: string): Document {
  const children: Paragraph[] = [];
  const run = (v: string, o: { bold?: boolean; size?: number; color?: string } = {}) =>
    new TextRun({ text: v, bold: o.bold, size: o.size ?? 20, color: o.color, font: "Calibri" });

  const heading = (label: string) =>
    new Paragraph({
      children: [run(label.toUpperCase(), { bold: true, size: 22, color: BRAND })],
      heading: HeadingLevel.HEADING_2,
      spacing: { before: 260, after: 100 },
      border: { bottom: { style: BorderStyle.SINGLE, size: 4, color: "E4E7EC", space: 4 } },
    });

  const cbullet = (v: string) =>
    new Paragraph({ children: [run(v)], bullet: { level: 0 }, spacing: { after: 60 } });

  for (const key of order) {
    if (key === "employee") {
      children.push(
        new Paragraph({
          children: [run(resume.employeeName, { bold: true, size: 40 })],
          spacing: { after: 40 },
        }),
        new Paragraph({
          children: [run(resume.designation, { bold: true, size: 24, color: BRAND })],
          spacing: { after: 80 },
        }),
        new Paragraph({
          children: [
            run(
              [
                `Experience: ${experienceText(resume)}`,
                resume.qualification ? `Qualification: ${resume.qualification}` : "",
                clientName ? `Prepared for: ${clientName}` : "",
              ]
                .filter(Boolean)
                .join("   |   "),
              { size: 18, color: "555555" },
            ),
          ],
          spacing: { after: 160 },
          border: { bottom: { style: BorderStyle.SINGLE, size: 12, color: BRAND, space: 6 } },
        }),
      );
    }
    if (key === "skills" && resume.skillGroups.length) {
      children.push(heading("Skills"));
      resume.skillGroups
        .filter((g) => g.skills.length > 0)
        .forEach((g) =>
          children.push(
            new Paragraph({
              children: [run(`${g.category}: `, { bold: true }), run(g.skills.join(", "))],
              spacing: { after: 60 },
            }),
          ),
        );
    }
    if (key === "summary" && resume.summaryBlocks.length) {
      children.push(heading("Professional Summary"));
      resume.summaryBlocks
        .filter((b) => b.text.trim())
        .forEach((b) => children.push(cbullet(b.text)));
    }
    if (key === "experience" && resume.experience.length) {
      children.push(heading("Experience"));
      resume.experience.forEach((x) => {
        children.push(new Paragraph({ children: [run(x.role, { bold: true })] }));
        children.push(
          new Paragraph({
            children: [run([x.company, x.location, x.period].filter(Boolean).join(" · "))],
            spacing: { after: 100 },
          }),
        );
      });
    }
    if (key === "projects" && resume.projects.length) {
      children.push(heading("Projects"));
      resume.projects.forEach((p, i) => {
        children.push(
          new Paragraph({
            children: [
              run(`${String(i + 1).padStart(2, "0")}  `, { bold: true, color: BRAND }),
              run(p.title || "Untitled project", { bold: true }),
              p.role.trim() ? run(` — ${p.role}`, { color: "555555" }) : run(""),
            ],
            spacing: { after: 40 },
          }),
        );
        const meta = [...p.technologies, p.database].filter(Boolean).join(" · ");
        if (meta)
          children.push(
            new Paragraph({
              children: [run(meta, { size: 18, color: "555555" })],
              spacing: { after: 60 },
            }),
          );
        if (p.description.trim())
          children.push(
            new Paragraph({
              children: [run(p.description)],
              alignment: AlignmentType.JUSTIFIED,
              spacing: { after: 60 },
            }),
          );
        p.responsibilities
          .filter((r) => r.text.trim())
          .forEach((r) => children.push(cbullet(r.text)));
      });
    }
    if (key === "education" && resume.education) {
      children.push(heading("Education"), new Paragraph({ children: [run(resume.education)] }));
    }
    if (key === "certifications" && resume.certifications.length) {
      children.push(heading("Certifications"));
      resume.certifications.forEach((c) => children.push(cbullet(c)));
    }
  }

  return new Document({
    styles: { default: { document: { run: { font: "Calibri", size: 20 } } } },
    sections: [
      {
        properties: {
          page: { margin: { top: 900, bottom: 900, left: 900, right: 900 } },
        },
        children,
      },
    ],
  });
}

/* ---------------- public API ---------------- */

/** "Madhavan_S Senior Java Developer (22Aug2026).docx" — the company's own
    file-naming convention, as seen on the uploaded template. */
export function docxFileName(resume: Resume, clientName: string): string {
  const safe = (v: string) => v.replace(/[^\w\s.-]/g, "").trim().replace(/\s+/g, " ");
  const d = new Date();
  const stamp = `${String(d.getDate()).padStart(2, "0")}${d.toLocaleString("en-GB", {
    month: "short",
  })}${d.getFullYear()}`;
  const who = safe(resume.employeeName) || "Resume";
  const role = safe(resume.designation) || safe(clientName) || "Profile";
  return `${who} ${role} (${stamp}).docx`;
}

/** Builds and downloads the resume as a .docx in the browser. */
export async function downloadResumeDocx(
  resume: Resume,
  template: ResumeTemplate,
  clientName: string,
): Promise<void> {
  const order = resume.sections.filter((s) => s.visible).map((s) => s.key);
  const doc =
    template.layout === "modern-clean"
      ? modernDocument(resume, order, clientName)
      : corporateDocument(resume, order);

  const blob = await Packer.toBlob(doc);
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = docxFileName(resume, clientName);
  document.body.appendChild(a);
  a.click();
  a.remove();
  // Revoke on the next tick so the download has already started.
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
