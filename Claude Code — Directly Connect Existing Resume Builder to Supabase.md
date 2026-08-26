# Direct Supabase Integration — Resume Builder

I have an existing Resume Builder application in this repository.

I want you to **analyze the existing application first and then directly connect this application to my Supabase project**.

This is not only a code-analysis task.

The final result must be a working integration where:

**Existing Frontend → Supabase → PostgreSQL Database**

and real data entered into the application is stored and retrieved from Supabase.

---

# IMPORTANT: DIRECT SUPABASE IMPLEMENTATION

After analyzing the project, I want you to:

1. Connect to my existing Supabase project.
2. Create the required database schema directly in that Supabase project.
3. Create the required tables.
4. Create relationships/foreign keys.
5. Create indexes where appropriate.
6. Enable Row Level Security.
7. Create the required RLS policies.
8. Create required database functions/triggers if genuinely needed.
9. Connect the existing frontend to that Supabase project.
10. Replace appropriate mock/local-only persistence with real database persistence.
11. Test the complete create/read/update/delete flow.

Do not merely give me SQL and ask me to manually create everything if the available Supabase connection/tooling allows you to apply it directly.

If direct access to my Supabase project is not currently available, STOP and clearly tell me exactly what Supabase connection/credentials/CLI configuration you need from me. Do not pretend that the database has been created.

---

# SECURITY

Never ask me to put a Supabase service-role/secret key into frontend code.

Never commit secrets into Git.

Use environment variables.

The browser/client should use the appropriate public Supabase credentials.

Database administration/migrations must use a secure server-side/CLI/connected environment where appropriate.

---

# PHASE 1 — ANALYZE FIRST

Before creating anything:

Inspect the complete existing project.

Understand:

- Framework
- Routes
- Components
- Forms
- State management
- Hooks
- Types/interfaces
- Mock data
- LocalStorage/sessionStorage
- Existing APIs
- Resume editor
- Resume preview
- Templates
- Dashboard
- Resume creation
- Resume editing
- Resume deletion
- Resume duplication
- User profile
- Authentication
- AI features
- File uploads
- Export/download
- Sharing
- Settings
- Any other persistent functionality

Do not immediately create a generic database.

Determine what the actual application needs to persist.

---

# PHASE 2 — IDENTIFY PERSISTENT DATA

Create an internal data inventory.

For every piece of application data determine:

| Data | Persistent? | Owner | Database location | Reason |
|---|---|---|---|---|

Identify:

- User data
- Resume data
- Resume metadata
- Personal information
- Summary
- Experience
- Education
- Skills
- Projects
- Certifications
- Languages
- Awards
- Publications
- Volunteer experience
- Custom sections
- Template configuration
- Styling configuration
- Section ordering
- Resume status
- Resume versions/history if required
- Uploaded files if required
- AI-generated content if actually used
- Other persistent data discovered in the project

Do not create database entities for data that is purely temporary UI state.

---

# PHASE 3 — DESIGN THE DATABASE

Based on your analysis, design the appropriate PostgreSQL schema.

Choose intelligently between:

- relational tables
- JSONB
- arrays
- foreign keys
- junction tables

Do not blindly normalize everything.

Do not blindly put everything into one JSON column either.

The schema must balance:

- prototype simplicity
- data integrity
- maintainability
- future scalability

Before implementation, explain the proposed schema and why each important table exists.

---

# PHASE 4 — CREATE THE SCHEMA DIRECTLY IN SUPABASE

Once the schema is determined, create it in the connected Supabase project.

Create:

- tables
- columns
- primary keys
- foreign keys
- constraints
- indexes
- timestamps
- defaults
- RLS
- RLS policies
- triggers/functions only where needed

Make the database reproducible through migration files in the repository.

For example:

supabase/
  migrations/
    <timestamp>_initial_schema.sql

Do not rely exclusively on manually created dashboard objects.

The repository should contain the migration history.

---

# PHASE 5 — AUTHENTICATION

Inspect the current application.

If authentication already exists:

Integrate the existing authentication flow with Supabase appropriately.

If authentication does not exist:

Determine whether the prototype requires authenticated users.

If user-owned resumes are being persisted, prefer a secure user identity model rather than making private resume data publicly accessible.

Do not introduce unnecessary authentication complexity if the prototype intentionally operates in demo/guest mode.

Document the decision.

---

# PHASE 6 — ROW LEVEL SECURITY

For user-owned data, implement RLS.

Expected ownership model:

authenticated user
        ↓
user_id
        ↓
user-owned resume
        ↓
user-owned resume content

Users must not be able to access another user's private resume by modifying a URL or resume ID.

Test:

User A → Resume A → allowed

User B → Resume A → denied

---

# PHASE 7 — CONNECT THE FRONTEND

Create a clean Supabase client/data-access layer.

Do not put raw Supabase queries into every React component.

Prefer something conceptually similar to:

lib/
  supabase/

services/
  resumeService.ts

Adapt this to the project's existing architecture.

Expose functions such as:

createResume()

getResume()

getUserResumes()

updateResume()

deleteResume()

duplicateResume()

Only implement functions that the existing application actually needs.

---

# PHASE 8 — REAL DATA PERSISTENCE

Connect every important persistent frontend action.

### Create

User creates resume

→ frontend

→ Supabase INSERT

→ PostgreSQL

→ return resume ID

### Read

User opens resume

→ Supabase SELECT

→ PostgreSQL

→ resume data

→ frontend state

### Update

User edits resume

→ frontend state

→ save/autosave

→ Supabase UPDATE

→ PostgreSQL

### Delete

User deletes resume

→ Supabase DELETE

→ PostgreSQL

→ frontend updates

---

# PHASE 9 — AUTOSAVE

If the current product uses autosave or the editor requires it:

Implement debounced autosave.

Do not write to PostgreSQL on every keystroke.

Provide useful UI states:

Saving...

Saved

Save failed

Retry

The editor should remain responsive.

---

# PHASE 10 — EXISTING MOCK DATA

Find all existing fake persistence mechanisms.

Examples:

- mock database
- hardcoded resume objects
- localStorage
- fake API
- temporary save functions
- static dashboard data

Determine which ones should be replaced with Supabase.

Do not remove useful demo data that is required for empty states or development.

---

# PHASE 11 — FILES

If the application supports files such as:

- profile images
- generated PDFs
- uploaded certificates
- other documents

use Supabase Storage where appropriate.

Do not store large binary files directly inside PostgreSQL.

Store file metadata/reference information in the database when needed.

---

# PHASE 12 — ERROR HANDLING

Implement proper handling for:

- failed database connection
- failed INSERT
- failed SELECT
- failed UPDATE
- failed DELETE
- unauthorized access
- invalid resume ID
- authentication errors
- network errors

Do not silently ignore database errors.

---

# PHASE 13 — DO NOT REDESIGN THE APPLICATION

Preserve the existing:

- UI
- UX
- components
- templates
- styling
- navigation
- interactions

Do not rewrite the application.

Only modify frontend code where necessary for Supabase integration.

---

# PHASE 14 — VERIFY THE ACTUAL SUPABASE DATABASE

After implementation, verify the database directly.

Confirm:

1. Tables exist.
2. Columns exist.
3. Relationships work.
4. RLS is enabled.
5. RLS policies work.
6. Inserts work.
7. Updates work.
8. Reads work.
9. Deletes work.
10. User ownership works.

Do not report success based only on frontend behavior.

Verify that data actually exists in PostgreSQL.

---

# PHASE 15 — END-TO-END TEST

Perform this complete test:

Create Resume
↓
Enter personal information
↓
Enter summary
↓
Add experience
↓
Add education
↓
Add skills
↓
Add projects
↓
Add certification
↓
Change template
↓
Save
↓
Verify data in Supabase
↓
Refresh browser
↓
Load resume
↓
Verify data appears
↓
Edit data
↓
Save
↓
Verify PostgreSQL updated
↓
Create second resume
↓
Verify first resume remains unchanged
↓
Delete second resume
↓
Verify deletion in Supabase

Also test unauthorized access if authentication exists.

---

# FINAL REPORT

When finished, report:

## Supabase project

- Connection status
- Supabase project used
- Whether schema was actually created

Do not reveal secrets.

## Database

List every table created and its purpose.

## Relationships

Explain important foreign-key relationships.

## Security

Explain RLS and ownership policies.

## Frontend

List files changed.

## Data flow

Explain:

Frontend
→ Supabase Client
→ Supabase
→ PostgreSQL
→ Supabase
→ Frontend

## Migrations

List migration files created.

## Environment

Tell me exactly which environment variables I need to configure locally.

## Testing

Tell me exactly how to verify the system.

## Problems

If anything could not be connected or implemented, explicitly say:

- what failed
- why it failed
- what access/configuration is missing
- what I need to do next

Never claim something was created in Supabase unless you actually verified it.

---

# MOST IMPORTANT REQUIREMENT

Do not build the backend based on assumptions.

**First understand my existing Resume Builder.**

Then:

**derive the data model → create the schema directly in Supabase → configure security → connect frontend → persist real data → verify the database.**

The final application must be able to:

**Create → Save → Read → Update → Delete → Refresh → Reopen**

with the actual data stored in Supabase PostgreSQL.