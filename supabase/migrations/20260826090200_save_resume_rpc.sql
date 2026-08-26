-- ============================================================
-- save_resume(payload jsonb) -> resumes
--
-- Why this function exists (the only one the app genuinely needs):
--
-- A resume is one parent row plus five ordered child collections. The
-- editor saves the whole document at once, and reordering means the
-- child rows have to be rewritten as a set, not patched one by one.
-- Doing that from the browser would be ~12 sequential REST calls with
-- no transaction: a mid-flight failure would leave a resume with its
-- projects deleted and not yet re-inserted.
--
-- This function does the whole save in ONE statement batch inside ONE
-- implicit transaction: upsert the parent, delete the children, replay
-- them from the payload with their array index as `position`. Either
-- the entire save lands or none of it does.
--
-- SECURITY INVOKER on purpose: the caller's RLS still applies, so an
-- unauthenticated caller cannot use this as a back door.
-- ============================================================

create or replace function public.save_resume(payload jsonb)
returns public.resumes
language plpgsql
security invoker
set search_path = ''
as $$
declare
  rid   text := nullif(payload->>'id', '');
  saved public.resumes;
begin
  if rid is null then
    raise exception 'save_resume: payload.id is required';
  end if;

  ------------------------------------------------------------------
  -- 1. Parent row
  ------------------------------------------------------------------
  insert into public.resumes as r (
    id, employee_id, client_id, template_id, template_version,
    employee_name, employee_code, qualification, designation,
    experience_years, experience_months, experience_label,
    status, submission_date, education, certifications, sections
  )
  values (
    rid,
    payload->>'employee_id',
    payload->>'client_id',
    payload->>'template_id',
    coalesce((payload->>'template_version')::integer, 1),
    coalesce(payload->>'employee_name', ''),
    coalesce(payload->>'employee_code', ''),
    coalesce(payload->>'qualification', ''),
    coalesce(payload->>'designation', ''),
    coalesce((payload->>'experience_years')::integer, 0),
    coalesce((payload->>'experience_months')::integer, 0),
    coalesce(payload->>'experience_label', ''),
    coalesce(payload->>'status', 'Draft'),
    nullif(payload->>'submission_date', '')::date,
    coalesce(payload->>'education', ''),
    array(select jsonb_array_elements_text(coalesce(payload->'certifications', '[]'::jsonb))),
    coalesce(payload->'sections', '[]'::jsonb)
  )
  on conflict (id) do update set
    employee_id       = excluded.employee_id,
    client_id         = excluded.client_id,
    template_id       = excluded.template_id,
    template_version  = excluded.template_version,
    employee_name     = excluded.employee_name,
    employee_code     = excluded.employee_code,
    qualification     = excluded.qualification,
    designation       = excluded.designation,
    experience_years  = excluded.experience_years,
    experience_months = excluded.experience_months,
    experience_label  = excluded.experience_label,
    status            = excluded.status,
    submission_date   = excluded.submission_date,
    education         = excluded.education,
    certifications    = excluded.certifications,
    sections          = excluded.sections,
    updated_at        = now()
  returning r.* into saved;

  ------------------------------------------------------------------
  -- 2. Replace the ordered children.
  --    Responsibilities cascade from resume_projects, but they are
  --    deleted explicitly first so the intent is readable.
  ------------------------------------------------------------------
  delete from public.resume_project_responsibilities where resume_id = rid;
  delete from public.resume_projects        where resume_id = rid;
  delete from public.resume_summary_blocks  where resume_id = rid;
  delete from public.resume_skill_groups    where resume_id = rid;
  delete from public.resume_experience      where resume_id = rid;

  insert into public.resume_summary_blocks (id, resume_id, position, source_id, text)
  select
    b.value->>'id',
    rid,
    (b.ord - 1)::integer,
    nullif(b.value->>'source_id', ''),
    coalesce(b.value->>'text', '')
  from jsonb_array_elements(coalesce(payload->'summary_blocks', '[]'::jsonb))
       with ordinality as b(value, ord);

  insert into public.resume_skill_groups (id, resume_id, position, category, skills)
  select
    g.value->>'id',
    rid,
    (g.ord - 1)::integer,
    coalesce(g.value->>'category', ''),
    array(select jsonb_array_elements_text(coalesce(g.value->'skills', '[]'::jsonb)))
  from jsonb_array_elements(coalesce(payload->'skill_groups', '[]'::jsonb))
       with ordinality as g(value, ord);

  insert into public.resume_experience (id, resume_id, position, company, role, period, location)
  select
    e.value->>'id',
    rid,
    (e.ord - 1)::integer,
    coalesce(e.value->>'company', ''),
    coalesce(e.value->>'role', ''),
    coalesce(e.value->>'period', ''),
    coalesce(e.value->>'location', '')
  from jsonb_array_elements(coalesce(payload->'experience', '[]'::jsonb))
       with ordinality as e(value, ord);

  insert into public.resume_projects (
    id, resume_id, position, source_id, title, role, technologies, database_name, description
  )
  select
    p.value->>'id',
    rid,
    (p.ord - 1)::integer,
    nullif(p.value->>'source_id', ''),
    coalesce(p.value->>'title', ''),
    coalesce(p.value->>'role', ''),
    array(select jsonb_array_elements_text(coalesce(p.value->'technologies', '[]'::jsonb))),
    coalesce(p.value->>'database_name', ''),
    coalesce(p.value->>'description', '')
  from jsonb_array_elements(coalesce(payload->'projects', '[]'::jsonb))
       with ordinality as p(value, ord);

  insert into public.resume_project_responsibilities (id, project_id, resume_id, position, text)
  select
    r2.value->>'id',
    p.value->>'id',
    rid,
    (r2.ord - 1)::integer,
    coalesce(r2.value->>'text', '')
  from jsonb_array_elements(coalesce(payload->'projects', '[]'::jsonb))
       with ordinality as p(value, ord)
  cross join lateral jsonb_array_elements(coalesce(p.value->'responsibilities', '[]'::jsonb))
       with ordinality as r2(value, ord);

  return saved;
end;
$$;

comment on function public.save_resume(jsonb) is
  'Atomically upserts a resume and replaces its ordered child collections from a JSON payload.';

-- Executable only by signed-in users. RLS would block anonymous writes
-- anyway; this removes the function from the anon surface entirely.
revoke all on function public.save_resume(jsonb) from public;
grant execute on function public.save_resume(jsonb) to authenticated;
-- The server-side seeder runs as service_role before anyone has signed in.
grant execute on function public.save_resume(jsonb) to service_role;
