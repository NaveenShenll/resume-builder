-- ============================================================
-- Row Level Security — shared team workspace
--
-- Ownership model actually implemented:
--
--     anonymous / anon key alone   ->  no access to any table
--     signed-in staff member       ->  full access to the shared dataset
--
-- Why not per-user rows: every entity here is company-wide recruitment
-- data. Employees, skills, project and summary libraries and document
-- templates are curated once and reused by the whole team; a resume is
-- "employee X presented to client Y", not a personal document. Scoping
-- rows to their creator would give each recruiter an empty database.
--
-- So the security boundary is AUTHENTICATION, and it is enforced in the
-- database, not in the UI: with RLS on and every policy restricted to
-- the `authenticated` role, a leaked anon key (it ships in the JS
-- bundle by design) reads nothing. Tampering with a URL or a resume id
-- while signed out returns zero rows rather than someone else's data.
--
-- To tighten to per-user ownership later, replace the `resumes`
-- policies with `created_by = auth.uid()` and route the child tables
-- through an EXISTS on their parent resume. The columns are already
-- in place; no reshape needed.
-- ============================================================

do $$
declare
  tbl text;
begin
  foreach tbl in array array[
    'employees',
    'clients',
    'skills',
    'project_masters',
    'summary_masters',
    'responsibility_groups',
    'resume_templates',
    'resumes',
    'resume_summary_blocks',
    'resume_skill_groups',
    'resume_experience',
    'resume_projects',
    'resume_project_responsibilities'
  ]
  loop
    execute format('alter table public.%I enable row level security', tbl);

    -- Idempotent: drop before create so the migration can be re-run.
    execute format('drop policy if exists %I on public.%I', tbl || '_select_authenticated', tbl);
    execute format('drop policy if exists %I on public.%I', tbl || '_insert_authenticated', tbl);
    execute format('drop policy if exists %I on public.%I', tbl || '_update_authenticated', tbl);
    execute format('drop policy if exists %I on public.%I', tbl || '_delete_authenticated', tbl);

    execute format(
      'create policy %I on public.%I for select to authenticated using (true)',
      tbl || '_select_authenticated', tbl);
    execute format(
      'create policy %I on public.%I for insert to authenticated with check (true)',
      tbl || '_insert_authenticated', tbl);
    execute format(
      'create policy %I on public.%I for update to authenticated using (true) with check (true)',
      tbl || '_update_authenticated', tbl);
    execute format(
      'create policy %I on public.%I for delete to authenticated using (true)',
      tbl || '_delete_authenticated', tbl);
  end loop;
end;
$$;

-- No policy is created for the `anon` role anywhere. With RLS enabled and
-- no permissive policy, anonymous requests see an empty result set and
-- every write is rejected.
