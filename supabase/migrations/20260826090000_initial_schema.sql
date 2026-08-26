-- ============================================================
-- Resume Builder — initial schema
--
-- Design notes (why the tables are shaped this way):
--
-- 1. MASTER vs RESUME. The application's core rule is that master
--    records are reusable and shared, while a resume holds a frozen
--    CLIENT-SPECIFIC COPY of what it took from those masters. The
--    schema mirrors that: resumes carry snapshot columns
--    (employee_name, qualification, designation, ...) and copied
--    text, never a live join back to the master for display.
--    Master ids are still kept where they exist (employee_id,
--    source_id) for provenance and usage counting only.
--
-- 2. Ordered child tables, not one JSON blob. Every nested item the
--    UI can drag, edit or delete already has a stable id in the
--    front end (summary block, skill group, experience row, project,
--    project responsibility), so each maps to a row with an explicit
--    `position`. That buys real foreign keys for provenance — which
--    is exactly what the "used on N resumes" counters on the masters
--    screens need — plus per-item integrity.
--
-- 3. JSONB / arrays where normalising would be noise. `sections` is
--    a fixed 7-entry visibility+order list; certifications, skill
--    names, technologies and responsibility lists are short ordered
--    string lists that are never queried individually. Those stay as
--    jsonb / text[] instead of becoming junction tables.
--
-- 4. text primary keys. The application generates prefixed opaque ids
--    ("rs_", "sk_", "pj_"...) and the seeded master data uses readable
--    ids ("sk_java"). Keeping text PKs means no id remapping layer and
--    the seed stays legible. Ids are opaque to the UI either way.
--
-- 5. Security model: shared team workspace. This is an internal
--    recruitment tool — employees, skills, projects and templates are
--    company-wide data that the whole team edits. So RLS is enabled on
--    every table and every policy requires the `authenticated` role:
--    signed-in staff share one dataset, anonymous callers get nothing.
--    `resumes.created_by` records authorship for audit and is the hook
--    for tightening to per-user ownership later without a reshape.
-- ============================================================

-- ---------- helpers ----------

create or replace function public.set_updated_at()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

comment on function public.set_updated_at is
  'Trigger helper: stamps updated_at on every UPDATE.';

-- ============================================================
-- MASTER RECORDS (shared, reusable)
-- ============================================================

create table if not exists public.employees (
  id                        text primary key,
  code                      text not null unique,
  name                      text not null,
  designation               text not null default '',
  qualification             text not null default '',
  total_experience_years    integer not null default 0 check (total_experience_years between 0 and 60),
  total_experience_months   integer not null default 0 check (total_experience_months between 0 and 11),
  email                     text not null default '',
  location                  text not null default '',
  education                 text not null default '',
  certifications            text[] not null default '{}',
  default_skill_ids         text[] not null default '{}',
  default_project_ids       text[] not null default '{}',
  created_at                timestamptz not null default now(),
  updated_at                timestamptz not null default now()
);

comment on table public.employees is
  'Employee master record. Never modified by resume editing — a resume snapshots it.';

create table if not exists public.clients (
  id          text primary key,
  name        text not null,
  industry    text not null default '',
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

comment on table public.clients is 'Client companies a resume can be prepared for.';

create table if not exists public.skills (
  id           text primary key,
  name         text not null,
  category     text not null,
  description  text not null default '',
  status       text not null default 'Active' check (status in ('Active','Inactive')),
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);

comment on table public.skills is
  'Skill master. Resumes copy skill NAMES, not ids, so renaming here never rewrites history.';

create table if not exists public.project_masters (
  id                text primary key,
  title             text not null,
  client            text not null default '',
  domain            text not null default '',
  description       text not null default '',
  technologies      text[] not null default '{}',
  database_name     text not null default '',
  responsibilities  text[] not null default '{}',
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now()
);

comment on table public.project_masters is
  'Reusable project library. Cloned (deep-copied) into a resume, never referenced live.';

create table if not exists public.summary_masters (
  id          text primary key,
  label       text not null,
  role        text not null default '',
  bullets     text[] not null default '{}',
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

comment on table public.summary_masters is 'Reusable professional-summary bullet sets.';

create table if not exists public.responsibility_groups (
  id                text primary key,
  title             text not null,
  responsibilities  text[] not null default '{}',
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now()
);

comment on table public.responsibility_groups is
  'Role-titled responsibility phrase banks used to fill project responsibilities.';

create table if not exists public.resume_templates (
  id             text primary key,
  name           text not null,
  version        integer not null check (version > 0),
  status         text not null default 'Inactive' check (status in ('Active','Inactive')),
  layout         text not null check (layout in ('corporate-table','modern-clean')),
  file_name      text not null default '',
  file_size      bigint not null default 0,
  -- Path inside the `resume-templates` storage bucket, when the source
  -- DOCX was actually uploaded. Large binaries never live in Postgres.
  storage_path   text,
  uploaded_by    text not null default '',
  superseded_by  text references public.resume_templates(id) on delete set null,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  unique (name, version)
);

comment on table public.resume_templates is
  'Versioned document layouts. Superseded versions are retained so old resumes stay reproducible.';

-- ============================================================
-- RESUMES (client-specific snapshots)
-- ============================================================

create table if not exists public.resumes (
  id                  text primary key,
  employee_id         text not null references public.employees(id) on delete restrict,
  client_id           text not null references public.clients(id) on delete restrict,
  template_id         text not null references public.resume_templates(id) on delete restrict,
  template_version    integer not null default 1,

  -- Snapshot of the employee at creation time. Intentionally denormalised:
  -- later master edits must never leak into an already-prepared resume.
  employee_name       text not null default '',
  employee_code       text not null default '',
  qualification       text not null default '',
  designation         text not null default '',
  experience_years    integer not null default 0 check (experience_years between 0 and 60),
  experience_months   integer not null default 0 check (experience_months between 0 and 11),
  -- Free-text override for what the Experience row prints ("8+ Years").
  -- Empty means "derive from years and months".
  experience_label    text not null default '',

  status              text not null default 'Draft'
                        check (status in ('Draft','Ready','Submitted','Archived')),
  submission_date     date,

  education           text not null default '',
  certifications      text[] not null default '{}',

  -- Fixed 7-entry section order + visibility. Never queried per item.
  sections            jsonb not null default '[]'::jsonb,

  created_by          uuid references auth.users(id) on delete set null default auth.uid(),
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now()
);

comment on table public.resumes is
  'One resume = one employee presented to one client. Holds its own copy of every field.';
comment on column public.resumes.created_by is
  'Audit trail of which signed-in user created it. Not used to restrict reads — the team shares data.';

create table if not exists public.resume_summary_blocks (
  id          text primary key,
  resume_id   text not null references public.resumes(id) on delete cascade,
  position    integer not null,
  -- Provenance only: which master summary this bullet came from. Never written back.
  source_id   text references public.summary_masters(id) on delete set null,
  text        text not null default ''
);

comment on table public.resume_summary_blocks is
  'Ordered professional-summary bullets belonging to one resume.';

create table if not exists public.resume_skill_groups (
  id          text primary key,
  resume_id   text not null references public.resumes(id) on delete cascade,
  position    integer not null,
  category    text not null default '',
  -- Plain names by design: the resume must survive a master rename.
  skills      text[] not null default '{}'
);

comment on table public.resume_skill_groups is
  'Ordered skill categories on one resume; skill names are copied strings, not master ids.';

create table if not exists public.resume_experience (
  id          text primary key,
  resume_id   text not null references public.resumes(id) on delete cascade,
  position    integer not null,
  company     text not null default '',
  role        text not null default '',
  period      text not null default '',
  location    text not null default ''
);

comment on table public.resume_experience is 'Ordered employment-history rows on one resume.';

create table if not exists public.resume_projects (
  id             text primary key,
  resume_id      text not null references public.resumes(id) on delete cascade,
  position       integer not null,
  -- Provenance only: the master project this was cloned from.
  source_id      text references public.project_masters(id) on delete set null,
  title          text not null default '',
  role           text not null default '',
  technologies   text[] not null default '{}',
  database_name  text not null default '',
  description    text not null default ''
);

comment on table public.resume_projects is
  'Ordered project entries on one resume — deep copies of project_masters.';

create table if not exists public.resume_project_responsibilities (
  id          text primary key,
  project_id  text not null references public.resume_projects(id) on delete cascade,
  resume_id   text not null references public.resumes(id) on delete cascade,
  position    integer not null,
  text        text not null default ''
);

comment on table public.resume_project_responsibilities is
  'Ordered responsibility bullets under one resume project. resume_id is denormalised for cheap cascade + reporting.';

-- ============================================================
-- INDEXES
-- ============================================================

create index if not exists employees_name_idx           on public.employees (name);
create index if not exists skills_category_idx          on public.skills (category);
create index if not exists skills_status_idx            on public.skills (status);
create index if not exists templates_status_idx         on public.resume_templates (status);

-- The resume list screen filters and sorts on exactly these columns.
create index if not exists resumes_employee_id_idx      on public.resumes (employee_id);
create index if not exists resumes_client_id_idx        on public.resumes (client_id);
create index if not exists resumes_template_idx         on public.resumes (template_id, template_version);
create index if not exists resumes_status_idx           on public.resumes (status);
create index if not exists resumes_submission_date_idx  on public.resumes (submission_date desc nulls last);
create index if not exists resumes_designation_idx      on public.resumes (designation);
create index if not exists resumes_created_by_idx       on public.resumes (created_by);

-- Child lookups are always "everything for this resume, in order".
create index if not exists rsb_resume_idx   on public.resume_summary_blocks (resume_id, position);
create index if not exists rsg_resume_idx   on public.resume_skill_groups (resume_id, position);
create index if not exists rex_resume_idx   on public.resume_experience (resume_id, position);
create index if not exists rpj_resume_idx   on public.resume_projects (resume_id, position);
create index if not exists rpr_project_idx  on public.resume_project_responsibilities (project_id, position);
create index if not exists rpr_resume_idx   on public.resume_project_responsibilities (resume_id);

-- Provenance indexes: these power the "used on N resumes" counters.
create index if not exists rsb_source_idx   on public.resume_summary_blocks (source_id);
create index if not exists rpj_source_idx   on public.resume_projects (source_id);

-- ============================================================
-- updated_at TRIGGERS
-- ============================================================

do $$
declare
  tbl text;
begin
  foreach tbl in array array[
    'employees','clients','skills','project_masters','summary_masters',
    'responsibility_groups','resume_templates','resumes'
  ]
  loop
    execute format(
      'drop trigger if exists set_updated_at on public.%I', tbl);
    execute format(
      'create trigger set_updated_at before update on public.%I '
      'for each row execute function public.set_updated_at()', tbl);
  end loop;
end;
$$;
