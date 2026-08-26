# Resume Builder — front-end module

A recruiter takes an existing employee, tailors that profile for one client's
requirement, and downloads a professional resume — without retyping or
formatting anything.

Backed by **Supabase (PostgreSQL)**. Sign in, and every employee, client,
skill, project, summary, template and resume is read from and written to the
database — changes survive a refresh and are shared by the whole team. See
[`supabase/README.md`](supabase/README.md) for the schema and the security
model.

## Running it

```bash
npm install
cp .env.local.example .env.local   # then fill in the three Supabase values
npm run dev                        # http://localhost:3000
```

Sign in at `/login`. When `NEXT_PUBLIC_DEMO_EMAIL` and
`NEXT_PUBLIC_DEMO_PASSWORD` are set, that screen shows and pre-fills the
workspace credentials, so signing in is one click. While the database is empty the app offers
**Load starter data**, which seeds the sample master records from `lib/seed.ts`.

Other scripts:

```bash
npm run build             # production build
npm run typecheck         # tsc --noEmit
npm run verify:ui         # Playwright walk-through of the whole flow (dev server must be running)
npm run verify:supabase   # end-to-end persistence test, asserted against PostgreSQL itself
```

`verify:supabase` needs credentials for a test account:

```bash
TEST_EMAIL=<workspace email> TEST_PASSWORD=<workspace password> npm run verify:supabase
```

It creates and deletes real rows, so keep it pointed at a local or staging
database — never production.

`npm run verify:ui` drives a real browser through every screen, asserts the
behaviour below, and writes screenshots to `tests/screenshots/`. Point it
elsewhere with `BASE_URL=http://localhost:3210 npm run verify:ui`.

## Stack

React 19 · Next.js 15 (App Router) · TypeScript · Tailwind CSS v4 ·
Supabase (PostgreSQL, Auth, Storage) · `@dnd-kit` for drag and drop ·
`docx` for client-side document generation.

Data access is layered: `lib/supabase/` holds the clients, `lib/services/`
holds the queries and the row/domain mapping, and `lib/store.tsx` is the only
thing components talk to. No component issues a Supabase query directly.

## Routes

| Route | What it is |
| --- | --- |
| `/resumes` | Resume list — search, filters, sorting, pagination, delete |
| `/resumes/create` | Resume builder, new |
| `/resumes/:id/edit` | Resume builder, existing |
| `/resumes/:id/view` | Read-only client-facing document + download + print |
| `/masters/templates` | Template master — upload, version, activate |
| `/masters/skills` | Skill master |
| `/masters/projects` | Project master |
| `/masters/summaries` | Professional summary library |

Other sidebar destinations render a short "outside this module" page — they
belong to the wider product, not to this brief.

## The rule the whole design protects

A resume is a **client-specific profile**. The employee's master record is
never modified, and neither is a master skill, project, or summary.

The only sanctioned crossing point between master and resume data is
`cloneProjectForResume` in [lib/store.tsx](lib/store.tsx), which deep-copies a
project. Selecting an employee likewise *snapshots* their fields onto the
resume ([components/builder/StepBasic.tsx](components/builder/StepBasic.tsx)),
so later master edits never leak in and resume edits never leak out. Deleting a
resume removes the resume only.

## Builder flow

The sample UI defines a four-step wizard; the PRD asks for a two-column
workspace with a live preview. The builder does both: the stepper chrome from
the sample, with the live document docked on the right through steps 1–3 and
full-bleed on step 4.

1. **Basic Information** — employee, client (+ create), qualification,
   client-specific designation, relevant experience, status, submission date,
   education, certifications.
2. **Skills & Summary** — Skill set first, then Professional summary, matching
   the order the document prints them in. Searchable skill master and summary
   library: drag or click to add, reorder groups and chips, edit any point
   inline, and create new master skills and summaries without leaving the
   builder.
3. **Project Details** — searchable project master. Adding a project copies it;
   the copy's title, role, technology stack, database, description and
   responsibilities are all editable and reorderable. Employment history sits
   below.
4. **Preview** — the finished document, then Download DOCX.

`Sections` (in the preview toolbar) reorders sections and hides the ones a
client's format does not use. Order and visibility drive both the preview and
the download.

### The signature interaction

Every edit makes the live preview flash the section that changed and mark it
with a brand-coloured rail — so a recruiter always sees where their edit landed
in the document. Implemented as the `Echo` wrapper in
[components/builder/ResumeDocument.tsx](components/builder/ResumeDocument.tsx),
driven by an `{key, nonce}` signal so a repeat edit to the same section replays
the highlight.

## Templates

Templates are versioned and activated from the Template Master. Only one
template is active at a time; activating another deactivates the previous one.
Uploading a file under an existing name creates the **next version** rather than
overwriting — earlier versions are kept, because each resume stores the
`templateId` + `templateVersion` it was generated with and keeps rendering and
downloading on that version. The view page says so explicitly when a resume sits
on a superseded template.

`Download DOCX` builds a real `.docx` in the browser from the resume content
plus the layout recorded on its template (`corporate-table` or `modern-clean`),
in [lib/docx.ts](lib/docx.ts). Files are named the way the company already names
them: `Madhavan. S Senior Java Developer (22Aug2026).docx`.

### Measured against the supplied company file

`corporate-table` is not an approximation. It reproduces
`Madhavan Senior Java Developer (19Aug2026).docx` measurement for measurement,
in the on-screen preview and in the generated `.docx`:

| | Value |
| --- | --- |
| Page | US Letter, 12240 x 15840 tw |
| Margins | 1440 top/bottom, 1800 left/right |
| Table | 10260 tw wide, -612 tw indent, fixed layout |
| Columns | 1713 / 8547 tw (16.7% / 83.3%) |
| Borders | single, sz 4 (0.5pt), `#000000`, inside and out |
| Label column | shaded `#E0E0E0`, vertically centred, every row |
| Type | Times New Roman, sz 24 (12pt), no per-run overrides |
| Rows | header, Name, Qualification, Designation, Experience, Skill Set, Professional Summary, Project #N |

Row detail matches too: `Name:` bold, `Qualification` without a colon,
`Title: ` + bold title, bold inline `Technology:` / `Database:` labels,
justified descriptions, and bulleted responsibilities.

Because that template has no Experience, Education or Certifications rows,
those sections ship **hidden by default** — supported, and one toggle away in
Arrange sections, but off unless a client's format asks for them.

The Experience row prints free text (`8+ Years`) exactly as the company file
does. The numeric years/months stay on the record so the list page's
experience-band filter keeps working; the label just overrides what prints.

**Prototype limitation, stated plainly:** uploaded `.docx` files are stored and
versioned, but substituting `{{placeholders}}` inside an uploaded file's own XML
requires a server step. Generation is driven by the layout recorded against the
template instead. The placeholder contract is documented on the Template Master
page.

## Design system

Sampled from the approved screenshots in `sample ui/` and defined once as
tokens in [app/globals.css](app/globals.css).

| | |
| --- | --- |
| Brand | `#1B5FE0`, hover `#1748B0`, tint `#EEF4FF` |
| Ink | `#101828` → `#344054` → `#667085` → `#98A2B3` |
| Lines | `#E4E7EC` borders, `#EFF1F5` header bars |
| Canvas / Surface | `#F6F8FC` / `#FFFFFF` |
| Status | success `#DCFCE7`/`#15803D`, draft `#EEF1F5`/`#475467`, danger `#DC2626` |
| Type | Poppins (display, UI chrome) + Inter (body, data) |
| Radius | 8px card, 6px control, 999px pill |

**Spacing is a strict 8px system** — 8 / 16 / 24 / 32 / 40 / 48 / 64. 4px appears
only as the gap between an icon and its label inside a single control.

**Motion** is three durations (120 / 180 / 260ms) on one curve
(`cubic-bezier(.2,.8,.2,1)`): nav pill morph, staggered table rows, chip
pop-in, accordion height with chevron rotate, animated dashed drop rails,
toast slide-up, button press, and the preview change-echo.
`prefers-reduced-motion: reduce` disables all of it.

### Layout notes worth knowing

The builder's editor column is 35–55% of the page depending on the step, so the
steps size themselves with **container queries** (`@container` /
`@[560px]:`), not viewport breakpoints. Sizing a nested two-column panel off
the viewport is what collapsed the project editor to 34px during development.

The live preview measures its own panel and scales the A4 page to fit, with
fixed 85% / 100% steps available.

## Accessibility floor

Visible labels on every field (never placeholder-only), errors next to the
field and cleared the moment the field becomes valid, 2px brand focus rings
that are never removed, keyboard-operable drag handles (Space to lift, arrows
to move) with live announcements, focus-trapped dialogs with Escape to close,
SVG icons only — no emoji, semantic tables with `scope` and `aria-sort`, a skip
link, and no horizontal page scroll at 390 / 768 / 1280 / 1440.

## Where things live

```
app/
  globals.css              design tokens, base styles, keyframes, print rules
  layout.tsx               fonts, store provider, app shell
  resumes/                 list, create, [id]/edit, [id]/view
  masters/                 templates, skills, projects, summaries
components/
  shell/AppShell.tsx       sidebar rail, topbar, page header, toasts
  ui/Icon.tsx              the whole icon set
  ui/Primitives.tsx        buttons, fields, chips, modal, popover, toggle…
  builder/ResumeBuilder.tsx  step orchestration, validation, save, download
  builder/Step*.tsx        the three editor steps
  builder/Sortable.tsx     drag-and-drop primitives
  builder/ResumeDocument.tsx  the document itself, both template layouts
  builder/LivePreview.tsx  docked preview panel
  resumes/FilterPanel.tsx  the list's filter popover
lib/
  types.ts                 domain model
  store.tsx                app store over Supabase, master → resume cloning
  supabase/                browser / server / service-role clients, row types
  services/                queries, row↔domain mapping, error translation
  seed.ts / seed-masters.ts  starter data, loaded by /api/admin/seed
  docx.ts                  client-side .docx generation
  utils.ts                 dates, experience, filters, dedup helpers
middleware.ts              session refresh + the sign-in gate
supabase/migrations/       the schema, as migrations
tests/ui-verify.mjs        Playwright walk-through
tests/e2e-supabase.mjs     persistence test, asserted against PostgreSQL
```

## Sample data

9 employees, 6 clients, 96 skills across 24 categories, 11 projects, 8 summary
blocks, 4 template versions and 11 resumes covering every status (Draft, Ready,
Submitted, Archived) — including one employee presented three different ways to
three different clients, which is the business rule this module exists for.

The skill categories are the union of both approved documents: the company Java
template's vocabulary (Programming Languages, Frameworks & Architecture,
Scripting Languages, Markup & Data Formats, Version Control, Development IDEs,
Web/Application Servers, API & Integration, Payment Integration, Cloud &
Services, Project Management, AI-Assisted Development, Development Practices)
plus the web-stack categories from the reference profile. A resume stores its
own category strings, so recruiters are never locked to the list.

**Open `/resumes` and the first row — Madhavan. S, Senior Java Developer, ABC
Technologies** — to see the supplied template reproduced from live data. Its
three projects, summary and skill categories are taken verbatim from the file;
download it and compare against the original.

The other ten resumes still reference **Corporate Resume v2**, which the v3
upload superseded. Open any of them to see the version notice: they keep
rendering and downloading on the version they were approved under.

Add, edit and delete freely — it is all in PostgreSQL now, so a refresh keeps
your changes. To get back to this starting point, clear the tables and press
**Load starter data** again.
