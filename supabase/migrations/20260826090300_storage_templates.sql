-- ============================================================
-- Storage: template source documents
--
-- The templates screen already accepts a real DOCX file but, before
-- this integration, only its name and size survived — the bytes were
-- dropped. Binary files do not belong in Postgres, so the file goes
-- to a private Storage bucket and the row keeps a reference
-- (resume_templates.storage_path).
--
-- Generated resumes are NOT stored: the DOCX is assembled in the
-- browser from the resume content plus the template layout on every
-- download, so there is nothing to persist.
-- ============================================================

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'resume-templates',
  'resume-templates',
  false,                      -- private: reachable only through a signed URL
  10485760,                   -- 10 MB
  array[
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'application/msword'
  ]
)
on conflict (id) do update set
  public             = excluded.public,
  file_size_limit    = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

-- Same boundary as the tables: signed-in staff only, anonymous nothing.
drop policy if exists "resume_templates_storage_select" on storage.objects;
drop policy if exists "resume_templates_storage_insert" on storage.objects;
drop policy if exists "resume_templates_storage_update" on storage.objects;
drop policy if exists "resume_templates_storage_delete" on storage.objects;

create policy "resume_templates_storage_select"
  on storage.objects for select to authenticated
  using (bucket_id = 'resume-templates');

create policy "resume_templates_storage_insert"
  on storage.objects for insert to authenticated
  with check (bucket_id = 'resume-templates');

create policy "resume_templates_storage_update"
  on storage.objects for update to authenticated
  using (bucket_id = 'resume-templates')
  with check (bucket_id = 'resume-templates');

create policy "resume_templates_storage_delete"
  on storage.objects for delete to authenticated
  using (bucket_id = 'resume-templates');
