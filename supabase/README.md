# Supabase setup

Four migrations, applied in filename order:

| File | What it creates |
|---|---|
| `20260826090000_initial_schema.sql` | 13 tables, constraints, indexes, `updated_at` triggers |
| `20260826090100_rls_policies.sql` | RLS on every table + 52 `authenticated`-only policies |
| `20260826090200_save_resume_rpc.sql` | `save_resume(jsonb)` — transactional resume save |
| `20260826090300_storage_templates.sql` | private `resume-templates` bucket + its policies |

## Applying them

**Option A — Supabase CLI (recommended, keeps migration history in the project):**

```bash
npx supabase link --project-ref <project-ref>   # asks for the DB password
npx supabase db push
```

**Option B — dashboard SQL editor:** paste each file's contents in the order
above and run them. They are idempotent, so re-running is safe.

## Then

1. Copy `.env.local.example` to `.env.local` and fill in the three values from
   **Project Settings → API**.
2. `npm run dev` and open the app. There is a single workspace account. Set
   `NEXT_PUBLIC_DEMO_EMAIL` to pre-fill the email field; the password is never
   given to the browser (a NEXT_PUBLIC_ value ends up in the JS bundle) and is
   not in this repository, which is public.
3. Sign in. The app offers **Load starter data** while the database is empty —
   that calls `POST /api/admin/seed` (first run only — it refuses once the
   database has content), which upserts the sample employees,
   clients, skills, project/summary libraries, responsibility banks, templates
   and demo resumes from `lib/seed.ts`.

## Security model

Shared team workspace, one account. Every policy requires the `authenticated`
role, so the publishable key on its own reads nothing — a signed-out visitor
changing a resume id in the URL gets zero rows, not someone else's data.
`resumes.created_by` records who created each resume and is the hook for
tightening to per-user ownership later without reshaping anything.

Self-service sign-up is **disabled** on the project (`disable_signup = true`),
so the one provisioned account is the only way in. To add more accounts, use
**Authentication → Users → Add user** with *Auto Confirm User* ticked. To let
people register themselves again, re-enable sign-ups in Supabase *and* set
`NEXT_PUBLIC_ALLOW_SIGNUP=true`.

The sign-in screen does not reveal the password, so reaching the URL is not
enough on its own. Anyone who *has* the password can still read and edit
everything, since the whole team shares one account — give people their own
accounts (**Authentication → Users → Add user**, *Auto Confirm User* ticked)
once you need to know who changed what, or revoke one person's access.

The `service_role` key is used in exactly one place — `app/api/admin/seed/route.ts`,
which runs server-side and checks for a session first. It is never sent to the browser.
