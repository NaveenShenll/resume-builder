# Resume Builder Module — Product & Development Prompt

## 1. Objective

Build an internal **Resume Builder module** for an outsourcing/recruitment company.

The company has employees who are assigned/proposed to different client projects. When a client requests an employee resume, the recruitment team should be able to quickly create a professional client-specific resume using existing employee information, skills, summaries, projects, and a company-approved DOCX template.

The system should support:

* Resume listing
* Filtering/searching resumes
* Creating a resume from an employee
* Client-specific designation and experience
* Drag-and-drop content selection
* Searchable skills
* Searchable professional summaries
* Searchable projects
* Editable project information
* Editable responsibilities
* Resume preview
* Resume editing
* Resume deletion
* DOCX download
* Master resume template management
* Active template selection
* Rendering the resume using the active DOCX template

---

# 2. Important Business Rule

A resume is a **client-specific profile** of an employee.

The employee's master record must NOT be modified when creating or editing a resume.

For example:

Employee:

> Arun Kumar

Resume 1:

> Arun Kumar — Senior React Developer — Client A

Resume 2:

> Arun Kumar — Full Stack Developer — Client B

Resume 3:

> Arun Kumar — Frontend Developer — Client C

Changes made inside a resume must affect only that resume.

The employee's original master information remains unchanged.

---

# 3. Resume List Page

Create a page:

`/resumes`

The page should display all generated resumes in a professional admin/data-table interface.

## Header

Display:

**Resumes**

Primary action:

`+ Create Resume`

Also provide:

* Search
* Filters
* Reset filters

---

## Resume Table

The table must contain the following columns in this exact order:

| # | Employee | Designation | Experience | Client | Date Submitted | Actions |
| - | -------- | ----------- | ---------- | ------ | -------------- | ------- |

### Serial Number

Display a sequential serial number.

Example:

```text
1
2
3
4
5
```

Serial number should work correctly with pagination.

---

## Employee

Display:

* Employee name
* Optional employee ID/avatar

Example:

```text
Arun Kumar
EMP-1024
```

---

## Designation

Display the designation used specifically for this client request.

Example:

```text
Senior React Developer
```

Do not assume this must always equal the employee's current designation.

The recruiter must be able to customize it while creating the resume.

---

## Experience

Display the experience entered for the client requirement.

Example:

```text
6 Years
```

This should be resume-specific.

---

## Client

Display the client name.

Example:

```text
ABC Technologies
```

---

## Date Submitted

Display the date the resume was submitted to the client.

Example:

```text
21 Aug 2026
```

If the resume has not been submitted yet, display:

```text
Not Submitted
```

---

## Actions

Each row must have:

### View

Open:

`/resumes/:id/view`

### Edit

Open:

`/resumes/:id/edit`

### Delete

Show confirmation modal:

> Are you sure you want to delete this resume?

Actions:

`Cancel`

`Delete`

Do not delete immediately without confirmation.

---

# 4. Resume List Filters

The list page should support:

### Search

Search by:

* Employee name
* Client
* Designation

Example:

```text
Search resumes...
```

### Client Filter

Dropdown:

```text
All Clients
ABC Technologies
XYZ Solutions
...
```

### Designation Filter

Dropdown/searchable:

```text
All Designations
React Developer
Java Developer
QA Engineer
...
```

### Experience Filter

Allow filtering by experience range.

Example:

```text
0-2 Years
3-5 Years
6-8 Years
9+ Years
```

### Submission Date

Support:

* Today
* This week
* This month
* Custom date range

---

# 5. Resume View Page

Route:

`/resumes/:id/view`

This page should display the resume exactly as it will appear to the client.

The view should look like a professional resume document rather than an admin form.

The active resume template must be applied.

## Top Toolbar

Display:

```text
← Back to Resumes

[Edit] [Download DOCX] [Delete]
```

Optional:

`Print`

The main content area should show the complete formatted resume.

---

# 6. Resume View Content

The resume should contain the sections configured in the selected template.

Typical structure:

```text
EMPLOYEE NAME

DESIGNATION

Professional Summary

...

Skills

...

Experience

...

Projects

Project Title
Technology Stack
Description
Responsibilities

...

Education

...

Certifications

...
```

The exact visual layout must come from the active resume template.

Do not hard-code a single visual design if the system supports multiple templates.

---

# 7. Resume Create/Edit Page

Routes:

```text
/resumes/create
/resumes/:id/edit
```

This is the main Resume Builder.

The page should use a two-column workspace.

## Left Side

Content update / content selection panel.

## Right Side

Live resume preview/canvas.

Example:

```text
┌──────────────────────────┬──────────────────────────────┐
│                          │                              │
│   CONTENT / EDIT PANEL   │      LIVE RESUME PREVIEW     │
│                          │                              │
│   Employee               │      Resume                  │
│   Designation            │      Template                │
│   Experience             │      Preview                 │
│   Summary                │                              │
│   Skills                 │                              │
│   Experience             │                              │
│   Projects               │                              │
│                          │                              │
└──────────────────────────┴──────────────────────────────┘
```

The right side should update immediately when the user changes content.

---

# 8. Builder Header

At the top:

```text
Create Resume
```

or:

```text
Edit Resume
```

Display basic metadata:

```text
Employee: Arun Kumar
Client: ABC Technologies
```

Actions:

```text
Save Draft
Save Resume
Cancel
```

For existing resumes:

```text
Save Changes
Download DOCX
```

---

# 9. Employee Selection

When creating a new resume, first select an employee.

Provide a searchable employee selector.

Example:

```text
Select Employee

🔍 Search employee...

Arun Kumar
Rahul Sharma
Priya Singh
...
```

Once selected, retrieve the employee's master information.

Do not duplicate all master employee data permanently.

Create a resume-specific snapshot/reference.

---

# 10. Designation

After employee selection:

```text
Designation for Client

[ Senior React Developer ]
```

This field must be manually editable.

It is client-specific.

The employee's master designation must not be changed.

---

# 11. Experience

Provide a manual experience field.

Example:

```text
Relevant Experience

[ 6 ] Years [ 3 ] Months
```

This is the experience being presented to the client.

It can be different from the employee's total company experience.

---

# 12. Professional Summary

Professional Summary must support:

* Search
* Drag and drop
* Manual editing
* Creating new summary content

Example:

```text
Professional Summary

🔍 Search summary...

Senior React Developer
Full Stack Developer
Frontend Specialist
```

User can drag a summary into the resume.

After adding it, the content must remain editable.

Example:

```text
┌────────────────────────────────────┐
│ Professional Summary               │
│                                    │
│ Experienced software engineer...   │
│                                    │
│                         [Edit]     │
└────────────────────────────────────┘
```

The user must also be able to manually type a new summary without selecting one from the master library.

---

# 13. Skills

Skills must use a searchable drag-and-drop interface.

Example:

```text
Skills

🔍 Search skills...

React
React Native
TypeScript
Next.js
Node.js
AWS
Docker
```

User can:

* Search
* Drag skill to resume
* Click Add
* Remove skill
* Reorder skill
* Create a new skill

Example:

```text
Selected Skills

[React] [TypeScript] [Next.js] [AWS]
```

The selected skill order should be preserved in the resume.

---

# 14. Skill Master

Create a master skill table.

Suggested fields:

```text
skills

id
name
category
description
status
created_at
updated_at
```

When a user creates a new skill from the Resume Builder:

```text
+ Create New Skill
```

the skill should be added to the master skill table.

After creation, it should automatically become available for selection in future resumes.

Do not create duplicate skills with the same name.

Use validation/normalization to prevent duplicates such as:

```text
React
react
REACT
```

---

# 15. Projects

Projects are a major section of the Resume Builder.

Projects must support:

* Search
* Drag and drop
* Add
* Edit
* Remove
* Reorder
* Manual project creation

Example:

```text
Projects

🔍 Search project...

Banking Application
E-Commerce Platform
Insurance Portal
HR Management System
```

The recruiter can drag a project into the resume.

---

# 16. Project Structure

Each project should contain:

### Project Title

Example:

```text
Banking Application
```

### Technology Stack

Example:

```text
React
Node.js
AWS
PostgreSQL
Docker
```

Technology stack should support searchable selection from the Skill/Technology master.

Also allow manual entry.

### Project Description

Editable rich/plain text field.

Example:

```text
A large-scale banking application used by
enterprise customers for online transactions.
```

### Responsibilities

Responsibilities must support multiple items.

Example:

```text
Responsibilities

• Developed reusable React components
• Integrated REST APIs
• Implemented authentication
• Worked with AWS deployment
```

User should be able to:

* Add responsibility
* Edit responsibility
* Delete responsibility
* Reorder responsibility

---

# 17. Project Drag-and-Drop Experience

The interaction should be:

```text
Search Project
      ↓
Drag Project
      ↓
Drop into Resume Canvas
      ↓
Project appears
      ↓
Recruiter edits content
      ↓
Save
```

The original project in the master project table must not be modified by editing the resume.

Resume-specific project content should be stored separately.

---

# 18. Project Master vs Resume Project

Use separate concepts.

## Project Master

Reusable company/project information.

Example:

```text
Project:
Banking Application

Description:
Enterprise banking platform.

Technologies:
React, Node.js, AWS
```

## Resume Project

Client-specific version.

Example:

```text
Project:
Banking Application

Role:
Senior React Developer

Description:
Customized description for ABC Technologies.

Responsibilities:
Customized responsibilities for this client.

Technologies:
React, TypeScript, AWS
```

Editing the Resume Project must not modify the Project Master.

---

# 19. Resume Sections

The builder should be designed so sections can be reordered.

Potential sections:

```text
Employee Information
Professional Summary
Skills
Experience
Projects
Education
Certifications
Achievements
```

Each section should have:

* Drag handle
* Show/hide
* Edit
* Reorder

Example:

```text
☰ Professional Summary
☰ Skills
☰ Experience
☰ Projects
☰ Education
☰ Certifications
```

---

# 20. Resume Template System

The resume template must be managed from the **Master Module**.

The company will upload a DOCX file representing the official resume format.

The uploaded DOCX file is the source template.

Do not create a completely unrelated HTML resume design when a master DOCX template exists.

The system should use the active master template for the resume.

---

# 21. Template Master

Create a Resume Template Master section.

Example:

```text
Resume Templates

-------------------------------------------------
Template Name       Version    Status     Action
-------------------------------------------------
Corporate Resume    v1         Active     View/Edit
Modern Resume       v2         Inactive   Activate
-------------------------------------------------
```

Fields:

```text
id
template_name
template_file
version
status
created_at
updated_at
```

Status:

```text
Active
Inactive
```

Only one template should normally be active for the current resume generation workflow.

---

# 22. Upload Template

Master Module should allow:

```text
+ Upload Resume Template
```

Supported format:

```text
DOCX
```

The uploaded DOCX becomes the master resume template.

The system should preserve the original uploaded file.

Do not overwrite the original template file.

---

# 23. Active Template Rule

If a template is marked:

```text
Active
```

then:

* It becomes the current template.
* New resumes use this template.
* Resume View uses this template unless the resume has a stored historical template/version reference.
* DOCX generation uses this template.

When another template becomes active, automatically deactivate the previous active template.

---

# 24. Template Versioning

Templates should be versioned.

Example:

```text
Corporate Resume
v1
v2
v3
```

If the company uploads a new format, create a new template/version instead of destroying the old template.

This is important because old resumes may need to remain reproducible.

A resume should store the template version used to generate it.

Example:

```text
resume.template_id
resume.template_version
```

Therefore:

Old Resume:

```text
Corporate Resume v1
```

New Resume:

```text
Corporate Resume v2
```

---

# 25. DOCX Generation

After the recruiter saves the resume, provide:

```text
Download DOCX
```

The generated DOCX must follow the active/master DOCX template.

Populate the template with the resume-specific content:

* Employee name
* Designation
* Experience
* Professional summary
* Skills
* Experience
* Projects
* Project technology stack
* Project descriptions
* Responsibilities
* Education
* Certifications
* Other enabled sections

The generated document must preserve:

* Fonts
* Font sizes
* Heading styles
* Spacing
* Tables
* Margins
* Headers
* Footers
* Page structure
* Overall template design

as much as technically possible.

---

# 26. Template Placeholder Strategy

The uploaded DOCX template should use a predictable placeholder system.

Example:

```text
{{employee_name}}

{{designation}}

{{experience}}

{{professional_summary}}

{{skills}}

{{experience_section}}

{{projects}}
```

For projects:

```text
{{#projects}}

{{project_title}}

Technology Stack:
{{technology_stack}}

{{project_description}}

Responsibilities:
{{#responsibilities}}
• {{responsibility}}
{{/responsibilities}}

{{/projects}}
```

The implementation can use an appropriate DOCX templating library.

The exact implementation should be selected based on the technology stack.

---

# 27. Important Template Requirement

The uploaded DOCX template is the **source of truth for document formatting**.

Do not force the recruiter to manually format the resume.

Recruiter manages:

```text
CONTENT
```

Template manages:

```text
DESIGN
```

This separation is important.

---

# 28. Save Resume

When the user clicks:

```text
Save Resume
```

the system should save:

### Resume Metadata

```text
id
employee_id
client_id
designation
experience_years
experience_months
submission_date
status
template_id
template_version
created_at
updated_at
```

### Resume Content

Store the selected/customized content separately.

For example:

```text
resume_skills
resume_summary
resume_projects
resume_experience
```

The resume must be reproducible after saving.

---

# 29. Resume Status

Recommended statuses:

```text
Draft
Ready
Submitted
Archived
```

Default new resume:

```text
Draft
```

When submitted to client:

```text
Submitted
```

The Resume List should display the status if a status column is later added.

---

# 30. Delete Resume

Deleting a resume should:

1. Show confirmation.
2. Delete/archive the resume according to business rules.
3. Never delete the employee.
4. Never delete master skills.
5. Never delete master projects.
6. Never delete the master template.

---

# 31. View/Edit Separation

The application must clearly separate:

### View

Client-facing resume preview.

No editing controls inside the document.

Toolbar:

```text
Back
Edit
Download DOCX
Delete
```

### Edit

Recruiter workspace.

Left:

```text
Content controls
```

Right:

```text
Live resume preview
```

---

# 32. Recommended Resume Builder UX

Use a clean professional admin interface.

The builder should feel similar to a modern SaaS editor.

### Left panel

Scrollable content editor:

```text
EMPLOYEE
Designation
Experience

PROFESSIONAL SUMMARY

SKILLS

EXPERIENCE

PROJECTS

EDUCATION

CERTIFICATIONS
```

### Right panel

Large resume preview.

The preview should update immediately when content changes.

---

# 33. Drag-and-Drop Requirements

Drag-and-drop should be supported for:

* Skills
* Professional summaries
* Projects
* Responsibilities
* Resume sections

Use visible drag handles.

When dragging, show a clear drop indicator.

Example:

```text
━━━━━━━━━━━━ Drop here ━━━━━━━━━━━━
```

Do not make the entire UI draggable unnecessarily.

---

# 34. Search Requirements

Every searchable master content section should support:

* Instant search
* Partial matching
* Case-insensitive search
* Empty-state message
* Loading state
* No-result state

Example:

```text
🔍 Search projects...

No projects found.

[+ Create New Project]
```

---

# 35. Responsive Behavior

Desktop should be the primary target because recruiters will build resumes on desktop.

Minimum recommended layout:

```text
Left editor: 35%
Resume preview: 65%
```

On smaller screens:

```text
Editor
↓
Preview
```

---

# 36. Data Integrity Rules

Important rules:

1. Never modify employee master information from Resume Builder.
2. Never modify master project content when editing a resume project.
3. Never modify master skill records when editing a selected resume skill.
4. Never delete master data when deleting a resume.
5. Store the template/version used by each resume.
6. Prevent duplicate master skills.
7. Preserve resume-specific customizations.
8. Preserve the order of skills/projects/sections.
9. Save draft state.
10. Allow the user to continue editing a saved draft.

---

# 37. Suggested Database Structure

Core tables:

```text
employees

clients

resumes

resume_skills

resume_summaries

resume_projects

resume_project_responsibilities

resume_experience

skills

projects

project_technologies

professional_summaries

resume_templates

resume_template_versions
```

Depending on the existing application architecture, some of these may be combined.

---

# 38. Resume Relationship

Conceptually:

```text
Employee
   │
   ├── Resume → Client A
   │
   ├── Resume → Client B
   │
   └── Resume → Client C
```

Each Resume has:

```text
Employee
Client
Designation
Experience
Summary
Skills
Experience
Projects
Template Version
Status
Submission Date
```

---

# 39. Main User Flow

## Create

```text
Resume List
    ↓
Create Resume
    ↓
Select Employee
    ↓
Select Client
    ↓
Enter Designation
    ↓
Enter Client-specific Experience
    ↓
Select Summary
    ↓
Select Skills
    ↓
Select Experience
    ↓
Select Projects
    ↓
Edit Project Details
    ↓
Reorder Sections
    ↓
Preview
    ↓
Save
```

---

# 40. Generate

After save:

```text
Resume View
    ↓
Download DOCX
    ↓
System loads stored template version
    ↓
System injects resume-specific content
    ↓
Generate DOCX
    ↓
Download
```

---

# 41. Design Principles

Follow these principles throughout the implementation:

### Content and Design must be separate

Recruiter controls content.

Template controls visual design.

### Master and Resume data must be separate

Master data is reusable.

Resume data is client-specific.

### Reusability

A skill, project, or summary added to the master library should be reusable across multiple resumes.

### Customization

Recruiters must be able to customize copied content without affecting master data.

### Speed

The main goal is to reduce resume creation time.

A recruiter should be able to create a resume primarily by:

```text
Search → Drag → Drop → Edit → Save
```

rather than typing everything manually.

---

# 42. MVP Scope

For the first version, implement:

## Resume List

* Table
* Serial number
* Employee
* Designation
* Experience
* Client
* Date Submitted
* Actions
* Search
* Filters
* Pagination

## Resume View

* Full resume preview
* Active template
* Edit
* Download DOCX
* Delete

## Resume Builder

* Employee selection
* Client selection
* Designation
* Experience
* Professional summary search/drag/drop
* Skills search/drag/drop
* Manual skill creation
* Projects search/drag/drop
* Project title
* Technology stack
* Description
* Responsibilities
* Manual editing
* Reordering
* Live preview
* Save draft
* Save resume

## Template Master

* Upload DOCX
* List templates
* Activate template
* Versioning
* Store uploaded file
* Use active template for new resumes

## DOCX

* Generate DOCX from selected template
* Populate resume content
* Preserve template formatting as much as technically possible

---

# 43. Future Enhancements

Do not implement these in the first MVP unless architecture allows them cleanly:

* Client requirement matching
* Automatic employee matching
* AI-generated professional summaries
* AI project rewriting
* Skill-gap analysis
* Resume scoring
* Multiple resume templates
* Resume approval workflow
* Client portal
* Resume sharing link
* Resume submission tracking
* Analytics
* Bulk resume generation

The architecture should allow these features to be added later.

---

# 44. Acceptance Criteria

The feature is complete when:

* Recruiter can view all resumes in a list.
* Resume list has serial number, employee, designation, experience, client, date submitted, and actions.
* Recruiter can search and filter resumes.
* Recruiter can create a resume from an employee.
* Recruiter can enter a client-specific designation.
* Recruiter can enter client-specific experience.
* Recruiter can search and add professional summaries.
* Recruiter can drag and drop summaries.
* Recruiter can manually edit summaries.
* Recruiter can search and add skills.
* Recruiter can drag and drop skills.
* Recruiter can create new master skills.
* Recruiter can search and add projects.
* Recruiter can drag and drop projects.
* Recruiter can edit project title.
* Recruiter can edit technology stack.
* Recruiter can edit project description.
* Recruiter can add/edit/delete/reorder responsibilities.
* Editing a resume does not change employee master data.
* Editing a resume does not change master project data.
* Editing a resume does not change master skill data.
* Resume can be saved as a draft.
* Resume can be edited after saving.
* Resume view displays the complete formatted resume.
* Resume uses the correct template version.
* Recruiter can download the resume as DOCX.
* Uploaded DOCX templates are stored in the Template Master.
* Only the active template is used for new resume generation.
* Old resumes retain their template/version reference.
* Deleting a resume does not delete related master data.

---

# 45. Final UX Goal

The final experience should feel like:

```text
                    RESUME BUILDER

┌──────────────────────────────────────────────────────────┐
│ Employee: Arun Kumar     Client: ABC Technologies        │
│ Designation: Senior React Developer   Experience: 6 Yrs │
├───────────────────────┬──────────────────────────────────┤
│                       │                                  │
│ CONTENT               │          RESUME                  │
│                       │                                  │
│ Employee              │       Arun Kumar                 │
│ Designation           │       Senior React Developer     │
│ Experience            │                                  │
│                       │       PROFESSIONAL SUMMARY        │
│ Summary               │       ...                        │
│ 🔍 Search...          │                                  │
│                       │       SKILLS                     │
│ Skills                │       React | TS | AWS           │
│ 🔍 Search...          │                                  │
│                       │       PROJECTS                   │
│ Projects              │       Banking Application        │
│ 🔍 Search...          │       React | Node | AWS         │
│                       │       Description...             │
│                       │       Responsibilities...        │
│                       │                                  │
│ [Save Resume]         │                                  │
│                       │                                  │
└───────────────────────┴──────────────────────────────────┘
```

The product should optimize for one core outcome:

> **A recruiter should be able to take an existing employee, customize the employee's profile for a specific client requirement, and generate a professional DOCX resume quickly without repeatedly typing or formatting information.**
