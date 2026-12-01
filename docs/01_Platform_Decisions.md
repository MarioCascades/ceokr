# CascadEffects Performance Platform

# Platform Decisions

**Document Status:** CURRENT

**Last Updated:** 2026-12-02

This document records architectural decisions that have been intentionally
adopted for the CascadEffects Performance Platform.

These decisions are the current architectural source of truth unless
superseded by a later decision or explicitly updated after a milestone.

---

## Current Platform Baseline (2026-11-07)

**Status: CURRENT APPLICATION SCOPE COMPLETE / IMPROVEMENTS CAPTURED IN BACKLOG**

The current CascadEffects Performance Platform application is considered complete for its present intended scope. The Product Owner has confirmed that the app is done for now. This is a completion baseline, not a declaration that the product will never change.

The following are part of the current completed baseline:
- Core platform and performance-management application experience.
- Runtime operational workspaces, including Agenda, VA Roster, Recruitment, and Client Performance.
- Current platform-level and organization-level administration and navigation experiences.
- The previously completed performance calculations, summary date behavior, VA Exits Replaced display, Indie Ortho dashboard metrics, custom-table headers, and sticky-header behavior.
- Agenda EVENTs card, placed after Announcements and before Rocks, with event name, location, attendees, start date, end date, add/remove behavior, and existing persistence.
- Recruitment Updates presentation update: Future Task is no longer displayed, while its saved values are retained; Role Details, Action Plan, and Remarks have adjusted widths; text wraps and cells expand vertically to display their contents.

These items are recorded as completed based on the Product Owner's confirmation and the working application updates discussed through 2026-11-07. Do not reopen them as pending merely because older Waypoints or backlog entries still describe implementation work.

### Improvement handling

Small refinements, usability improvements, visual adjustments, and newly discovered opportunities may continue to be captured incrementally. Unless explicitly identified as a defect that blocks an agreed workflow, these are improvements to a completed current-scope application, not evidence that the main application remains unfinished.

The Platform Backlog is the single place for these future improvements and deferred capabilities. The latest Waypoint establishes the current completed baseline and the next-session starting point.

### Status interpretation

- **Complete:** Included in the current application baseline.
- **Improvement:** A refinement to an already working experience; may be prioritized and implemented incrementally.
- **Future capability:** A deliberately deferred product capability outside the current scope.
- **Defect:** A confirmed regression or failure in existing behavior; address according to impact.

This baseline does not claim that an independent production security audit, external penetration test, deployment review, or other verification not specifically performed has occurred. Do not invent test evidence or treat historical verification requirements as proof of a current defect.

---

# 1. Documentation Authority

The repository documentation is the authoritative engineering record.

The documentation hierarchy is:

1. Latest Waypoint
2. Platform Decisions
3. Platform Backlog
4. Historical Waypoints and development summaries

The latest Waypoint represents the current implementation checkpoint.

Platform Decisions represent architectural rules that remain active across
milestones.

Platform Backlog represents intentionally deferred work and the current
forward-looking roadmap.

Historical Waypoints must not be rewritten merely because the platform has
advanced.

If a historical Waypoint conflicts with the current project state, the latest
Waypoint and current Platform Decisions take precedence.

---

# 2. Milestone Documentation Rule

Every completed major milestone should:

1. Compile successfully.
2. Be tested.
3. Be committed to Git.
4. Be pushed to GitHub.
5. Update relevant documentation.
6. Create a new Waypoint.

The latest Waypoint becomes the starting point for the next development
session.

Platform Decisions and Platform Backlog should be reviewed and updated when
a milestone changes the architectural state or roadmap.

---

# 3. Performance Builder Is the Composition Layer

The Performance Builder is the reusable presentation and composition engine
for CascadEffects performance experiences.

The Builder owns reusable Performance Sheet definitions and their
presentation/configuration, including:

- Performance Header
- Member Navigation
- Layout
- Sections
- Fields
- Tables
- Charts
- Reports/display composition
- Comments/display configuration
- Validation of Builder configuration
- Draft persistence
- Publishing
- Revision creation
- Published version preservation

The Builder does **not** own employee-specific:

- Objectives
- Key Results
- Initiatives
- Member performance values

Those belong to the Member OKR domain.

The Builder determines **how performance data is presented**, not which
employee performance data exists.

Status

Accepted

---

# 4. Member OKRs Are the Employee Performance Source of Truth

Each organization member has their own performance data represented through
their Member OKRs.

The Member OKR hierarchy is:

Organization Membership
↓
Member
↓
Member Objective
↓
Member Key Result
↓
Member Initiative

Member OKRs own the employee-specific:

- Objectives
- Key Results
- Initiatives
- Current performance values associated with Key Results

The same Member OKR source must ultimately be consumed by:

- Member OKR management
- Member performance page
- Runtime
- Monthly history
- Dashboards
- Tables
- Charts
- Reports
- AI-assisted performance analysis

The platform must not create competing sources of truth for an employee's
Objectives, Key Results, or Initiatives.

Status

Accepted

---

# 5. Organization Membership Determines Performance Participation

An active Organization Membership establishes that a member belongs to the
organization's performance environment.

A member does not need to be manually assigned to a Performance Sheet merely
to participate in performance management.

The relationship is:

Organization
↓
Organization Membership
↓
Member
↓
Member OKRs

Organization Membership is the authoritative organizational relationship.

Assignments must not be used as the membership mechanism.

Status

Accepted

---

# 6. Builder and Member OKR Separation

The architectural boundary is:

Organization Membership
↓
Member OKRs
↓
Employee Performance Data

and separately:

Organization
↓
Performance Sheet Definition
↓
Published Performance Sheet Version
↓
Presentation / Composition

The two are composed when the member performance experience is rendered.

Conceptually:

Member OKRs
+
Published Performance Sheet configuration
=
Member Performance Experience

The Builder does not contain employee-specific OKR content.

Status

Accepted

---

# 7. Runtime Owns Time-Bound Execution

Runtime is responsible for period-specific execution and historical state.

Runtime owns:

- Performance Instance execution state
- Period-specific Key Result Progress
- Period-specific Current Value
- Period-specific Score
- Employee comments
- Manager comments
- Runtime status
- Runtime aggregate state
- Historical execution context

Runtime does not modify the reusable Performance Sheet definition.

Runtime also must not become the permanent source of an employee's OKRs.

Member OKRs are the source data.

Monthly Runtime records are execution/history derived from that source.

Status

Accepted

---

# 8. Monthly Performance Execution Identity

The target Runtime identity for an individual member is:

organization_id
+
member_id
+
performance_month

rather than:

organization_id
+
assignment_id
+
performance_month

The exact database column names may vary according to the existing schema,
but Runtime must ultimately resolve a member directly through the
organization membership relationship.

Existing Assignment-based Runtime persistence may remain temporarily during
migration.

Status

Accepted

---

# 9. Historical Runtime Integrity

Historical monthly execution must preserve the exact published Performance
Sheet version used for that month's performance experience.

A historical Runtime record must not silently switch to a newer Builder
version.

The Performance Sheet version remains a presentation/configuration snapshot
for historical rendering.

The employee's actual performance data remains connected to the Member OKR
domain.

Status

Accepted

---

# 10. Performance Sheet Versioning

Performance Sheets support:

- Draft
- Published
- Archived

Published versions are immutable.

Changes to a published Performance Sheet create a new draft revision.

Published versions remain reusable presentation definitions.

The Runtime must retain the exact published Performance Sheet version used
for an existing historical execution record.

Status

Accepted

---

# 11. Administration Owns Organizational Management

Administration is the organization's management entry point.

Administration is responsible for capabilities such as:

- Organization
- Departments
- Teams
- Users / Members
- Roles and Permissions
- Performance Sheet management
- Member OKR management
- Dashboards
- Reports
- Settings
- AI configuration

Administration does not create separate performance engines.

Administration provides management and navigation entry points into the
appropriate domain models.

For Member OKRs, Administration manages the member's actual OKR data.

For Performance Sheets, Administration manages the reusable presentation
definition and opens the shared Builder.

Status

Accepted

---

# 12. One Builder, Two Administrative Entry Contexts

CascadEffects has one Builder engine.

Platform Super Admin:

Platform Administration
↓
Select Organization
↓
Performance Sheets
↓
Builder

Organization Admin:

Organization Workspace
↓
Authorized Organization
↓
Performance Sheets
↓
Builder

Both paths use the same Builder definitions, services, validation,
publishing, versioning, and composition engine.

The difference is administrative context and authorization scope.

Status

Accepted

---

# 13. Organization Hierarchy

The organizational structure is:

Organization
↓
Department
↓
Team
↓
User / Member
↓
Organization Membership
↓
Role

The Organization remains the tenant boundary.

Departments belong to Organizations.

Teams belong to Departments and Organizations.

Organization Membership represents the User's organizational context.

Department and Team associations are stored through Organization
Membership.

Roles are assigned to Organization Memberships rather than directly to the
User profile.

Status

Accepted

---

# 14. Multi-Tenant Data Ownership

Core business records must contain or resolve their Organization ownership.

Relationships must use IDs rather than names.

Application services should scope data operations to the current Organization.

Database constraints should enforce important tenant relationships wherever
practical.

Status

Accepted

---

# 15. Database Integrity

The database remains the final integrity authority.

PostgreSQL should enforce important rules such as:

- primary keys
- foreign keys
- tenant relationships
- uniqueness
- required values
- relationship integrity

Application validation exists primarily for user experience.

Status

Accepted

---

# 16. One Business Concept = One Domain Model

Every core business concept should have one authoritative domain model.

Current core concepts include:

- Organization
- Department
- Team
- User
- OrganizationMembership
- Role
- Permission
- RolePermission
- MembershipRole
- PerformanceSheet
- MemberObjective
- MemberKeyResult
- MemberInitiative
- PerformanceInstance
- KeyResultProgress
- KPIUpdate

Persistence row types may exist separately from domain models when that
separation provides architectural value.

Status

Accepted

---

# 17. Member OKR Database Direction

The persistent Member OKR foundation is represented conceptually as:

organization_memberships
↓
member_objectives
↓
member_key_results
↓
member_initiatives

The organization membership is the authoritative organization/member
relationship.

A separate Member OKR parent entity is not required at the current stage.

The database design must avoid duplicate employee OKR ownership.

The existing Runtime snapshot tables remain separate:

member OKRs
↓
monthly execution
↓
performance instance snapshots

The exact migration and repository implementation is a separate milestone.

Status

Accepted

---

# 18. Assignment Architecture — Transitional Only

Assignments are no longer the product mechanism for determining whether an
organization member participates in performance management.

The previous model:

Member
↓
Assignment
↓
Performance Instance

is being retired.

Assignments may remain temporarily in the database and codebase for:

- migration compatibility
- historical data
- controlled transition
- existing Runtime records

New architecture must not introduce new Member OKR ownership through
Assignments.

Assignment removal is a staged migration and cleanup milestone.

Status

Transitional / Retiring

---

# 19. Performance Instance as Historical Runtime Anchor

Performance Instances remain useful as time-bound Runtime records.

They may contain:

- Organization
- Member/subject identity
- Performance Sheet version
- Performance month
- Runtime aggregate state
- Runtime lifecycle state

The final schema will remove the Runtime's dependency on Assignment as the
member ownership mechanism.

Existing Performance Instance records must be preserved during migration.

Status

Accepted / Migration Required

---

# 20. Data-Driven Architecture

The platform must favor data-driven configuration over hardcoded business
structures.

Avoid hardcoding:

- Users
- Departments
- Teams
- Objectives
- Key Results
- Initiatives
- Dashboards
- Reporting structures
- KPI calculations
- Roles
- Permission assignments
- Member navigation

Prefer:

- database records
- IDs
- relationships
- configuration
- reusable definitions
- published versions
- membership
- permissions
- data-driven rendering

Status

Accepted

---


# 21. OKR Template Library

The platform supports reusable OKR Templates as a separate domain from
Member OKRs.

OKR Templates are reusable starting configurations for Objectives, Key
Results, and Initiatives. They do not become the source of truth for an
employee's actual OKRs.

The template hierarchy is:

```text
OKR Template
↓
Template Objective
↓
Template Key Result
↓
Template Initiative
```

The platform provides one shared OKR Template Workspace for both Platform
Super Admins and authorized Organization Admins.

The Template Workspace is a common product experience. The difference
between the two roles is authorization scope, not a separate template
management interface.

Templates have two supported scopes:

- Global Templates
- Organization Templates

Global Templates are platform-level reusable definitions managed by Platform
Super Admins and made available for use across organizations.

Organization Templates belong to a specific Organization and are managed by
authorized Organization Admins within that Organization.

The access and management model is:

```text
Platform Super Admin
↓
OKR Template Workspace
↓
Platform-level template authority
↓
Global Templates
+
Organization Templates within authorized administrative scope

Organization Admin
↓
OKR Template Workspace
↓
Organization-level template authority
↓
Templates belonging to the authorized Organization
```

Organization Admins may create, manage, and delete templates within their
authorized Organization.

Platform Super Admins may create, manage, and delete templates at the
platform level, including Global Templates and Organization Templates within
their authorized administrative scope.

Both Platform Super Admins and Organization Admins may assign an available
template to an authorized Organization member.

Assigning a template is a copy operation:

```text
OKR Template
↓
Apply / Copy
↓
Member Objectives
↓
Member Key Results
↓
Member Initiatives
```

The selected Organization member becomes the owner of the resulting Member
OKR data through the existing Member OKR domain.

After application, the Member OKR data is independent of the template.
Changes to a template must not silently modify an existing member's OKRs.

This preserves the existing Member OKR source-of-truth rule and prevents the
template system from becoming a competing employee-performance data model.

Template data must remain organization-aware where applicable. Global
templates have no organization ownership. Organization templates belong to
one Organization.

Template lifecycle should support active and archived states so reusable
definitions can be retired without destroying historical meaning. A user-facing
delete action must respect the platform's historical integrity requirements.

The Template Workspace is separate from the Performance Builder. The Builder
defines presentation/composition; OKR Templates define reusable starting
content for Member OKRs.

Status

Accepted

# 22. Visual Design System

The CascadEffects Brand Guide remains the visual source of truth.

The official palette is:

- Deep Navy: #082550
- Grayish Blue: #B4C2D1
- Light Blue: #E9F4F8
- Dark Charcoal: #272D2C
- White: #FFFFFF
- Coral: #E26D5C

The four signature colors remain:

- Deep Navy
- Grayish Blue
- Light Blue
- Coral

Coral is used selectively for actions and emphasis.

The design system should centralize reusable tokens for:

- brand colors
- backgrounds
- surfaces
- borders
- text
- typography
- buttons
- forms
- dialogs
- tables
- navigation
- status indicators
- spacing
- radius
- shadows
- iconography

Status

Accepted

---

# 23. Deployment Configuration

The platform uses:

- Vercel
- Supabase
- PostgreSQL

Supabase deployment configuration is supplied through environment variables.

Required public configuration includes:

NEXT_PUBLIC_SUPABASE_URL
NEXT_PUBLIC_SUPABASE_ANON_KEY

Privileged Supabase service-role credentials remain server-side.

Status

Accepted

---

# 24. Authorization and Security Boundary

The authorization hierarchy remains:

Supabase Auth
↓
Application User
↓
Platform Membership
↓
Platform Super Admin

OR

Organization Membership
↓
Membership Roles
↓
Organization Roles
↓
Role Permissions
↓
Global Permission

Platform Super Admins exist above the Organization role hierarchy.

Organization Admins operate within their authorized Organization.

Production authorization and RLS remain separate security milestones.

Status

Accepted

---

# 25. Platform Membership and Super Admin Authority

Platform Memberships represent CascadEffects platform-level authority.

Platform Super Admins are not Organization Roles.

A Platform Super Admin does not require Organization Membership merely to
administer an Organization.

Status

Accepted

---

# 26. Organization Context

Platform Super Admin:

Platform authority
↓
Select Organization
↓
Administer selected Organization

Organization Admin:

Organization authority
↓
Authorized Organization
↓
Administer that Organization

The selected Organization is context only.

It is never the authorization boundary.

Status

Accepted

---

# 27. Reporting Cadence Is Product Behavior

Monthly performance is a product cadence.

The platform does not require an administrator-managed arbitrary
ReportingPeriod entity to make monthly performance work.

Historical reporting derives from dated Runtime records and Member
performance data.

Status

Accepted

---

# 28. Current Architecture

The current target platform architecture is:

Organization
↓
Organization Membership
↓
Member
↓
Member OKRs
↓
Monthly Performance Execution
↓
Historical Performance

Separately:

Organization
↓
Performance Sheet
↓
Builder
↓
Published Presentation Configuration

Together:

Member OKRs
+
Published Performance Sheet configuration
↓
Member Performance Experience

The Builder is the composition layer.

Member OKRs are the employee performance source of truth.

Runtime is the time-bound execution/history layer.

Assignments are transitional and are being retired.

Status

Accepted

---

# 29. Documentation Continuity

Historical Waypoints are permanent engineering records.

Do not rewrite historical Waypoints to make them current.

When architecture changes:

- preserve historical Waypoints
- update current Platform Decisions
- update Platform Backlog
- update Product North Star when product direction changes
- create a new Waypoint

The repository documentation remains the authoritative engineering record.

Status

Accepted

---

# 30. Runtime Operational Tabs and Custom Tables

The Runtime experience may contain organization-specific operational tabs in
addition to the core member performance tabs.

The initial operational tabs are:

- Agenda
- VA List
- Recruitment
- Client Performance

These tabs are operational data experiences and are not additional performance
engines.

## Custom Tables

Custom Tables are managed from the Performance area and provide the
configuration mechanism for organization-specific Runtime operational data.

The architectural relationship is:

```text
Performance
↓
Custom Tables
↓
Runtime Operational Tabs
```

Anything configured through Custom Tables becomes available to the appropriate
Runtime operational experience.

Custom Tables must remain data-driven and organization-scoped.

They must not create a second source of truth for:

- Member Objectives
- Member Key Results
- Member Initiatives
- Runtime performance scores
- Runtime performance calculations

## Operational Tab Rules

### Agenda

Agenda is a monthly Runtime operational notepad.

Agenda content is associated with the applicable performance month and must
remain available when viewing that month's Runtime history.

### VA List

VA List is a monthly editable operational list with an Excel-like editing
experience.

### Recruitment

Recruitment is a monthly editable operational list with an Excel-like editing
experience.

### Client Performance

Client Performance is one Runtime tab that may contain several independently
named tables.

Each table remains part of the same organization-scoped Custom Tables
configuration model.

## Monthly History

Operational tab data must respect the existing monthly Runtime cadence.

Viewing a prior month must show the operational data associated with that
month rather than replacing historical data with the current month's values.

## Builder and Runtime Boundary

Custom Tables extend the platform's configurable performance experience but do
not replace the existing Builder or Runtime engines.

The existing architectural boundaries remain:

```text
Builder
= reusable presentation and composition

Member OKRs
= employee performance source of truth

Runtime
= time-bound execution and historical state

Custom Tables
= configurable operational data structures used by Runtime
```

Custom Tables should be implemented as a reusable platform capability rather
than as separate feature-specific database structures for Agenda, VA List,
Recruitment, or Client Performance where a common data model is practical.

Status

Accepted / Next Implementation Milestone

---

# 31. Tenant-Specific Custom Table Provisioning and Organization Admin Controls

Custom Tables use a shared platform data model and shared application code, but
table definitions are provisioned for individual Organizations on request.
A reusable implementation does not mean every table is automatically available
to every tenant.

## Provisioning and Definition Ownership

- CascadEffects platform/IT personnel provision the table definitions and their
  structures for the requesting Organization.
- The provisioned definitions and operational data are scoped to that
  Organization.
- An Organization may have no provisioned Custom Tables.
- Do not seed or expose a global catalog of operational tables to every
  Organization by default.
- Organization Admins do not create table definitions, choose arbitrary
  table structures, or configure columns through self-service creation forms.
- Organization Admins may enable or disable already-provisioned tables for
  their Organization's Runtime experience.
- Authorized Organization members may edit operational rows according to the
  table's intended workflow and granted permissions.
- Enabling a table controls its availability in Runtime; it does not create a
  table, alter its schema, or grant permissions beyond the existing
  authorization model.

The Organization Admin Custom Tables page must list only the tables provisioned
for the active Organization. If none are provisioned, show a clear empty state
and explain that the Organization should contact its CascadEffects IT Admin to
request a table.

## Tenant-Scoped Data Integrity

Table definitions, column definitions, monthly records, and operational rows
must resolve to the owning Organization. Reads and writes must not allow one
Organization to see or modify another Organization's tables or data.
Application checks alone do not replace production database authorization and
Row Level Security (RLS). Production authorization/RLS remains outstanding
until verified.

## Custom Tables Assistance Panel

The Custom Tables experience must include a floating help/reminder panel based
on the existing floating Custom Reporting assistance-panel design. It must be
visible even when the Organization has no provisioned tables. Use the existing
approved panel contact details and visual treatment rather than inventing a
new contact or silently changing the established design.

Suggested message:

> NEED A CUSTOM TABLE? Need a specific table, custom fields, or changes to an
> existing table? Contact your CascadEffects IT Admin for assistance.

The panel is informational only. It must not automatically provision tables,
change table definitions, enable tables, or grant access.

## Organization Admin Dashboard Navigation

Remove the **Reports card from the Organization Admin dashboard's Analytics
card group only** and add a **Custom Tables card** in the appropriate
configuration/navigation area. This is a dashboard navigation change only:
preserve the existing Reports route, page, services, and reporting capability.
Do not interpret removal of the card as deprecation or deletion of Reports.

## Recruitment Operational Table

The Recruitment table uses the agreed operational fields:

- Role
- Role Details
- Action Plan
- Remarks
- Future Task
- Current State

The standardized workflow status is separate from the freeform Current State
field. Workflow status values are In Progress, On Hold, and Completed, with
distinct visual status treatment. The monthly list supports editing, ordering,
hidden listings, month selection/history, and carry-forward of open roles and
their latest status without changing prior-month records. Recruitment is an
operational workflow and does not participate in Member OKR scoring.

## Monthly Initialization Integrity

Creating or opening a Custom Table workspace for a month must be safe to repeat.
If the unique table/month record already exists, initialization must reuse that
record rather than fail with a duplicate-key error. Preserve the database
uniqueness constraint and existing monthly data; do not resolve the issue by
dropping the constraint or creating duplicate month records.

Status

Accepted
---

# 23. Runtime Operational Lists: Persistent Current-State Data

**Decision recorded:** 2026-10-13

The Runtime operational tabs do not all share the same persistence cadence. The data lifecycle is determined by the purpose of each operational experience.

## Recruitment

Recruitment remains a monthly operational workflow. It retains month selection, historical monthly records, and the agreed carry-forward behavior. Prior months must remain unchanged when a new month is created or edited.

The standardized workflow status is separate from the freeform `Current State` field. The supported workflow statuses are:

- In Progress (`in_progress`)
- On Hold (`on_hold`)
- Completed (`completed`)
- Cancelled (`cancelled`)

The Cancelled status has been added to the Custom Tables domain type and the user confirmed that changing a row to Cancelled now saves and remains Cancelled after refresh. This confirms that specific UI workflow; it does not establish that all Custom Tables security or other workflows are verified.

## VA Roster

The Runtime tab title and page heading should be **VA Roster**, replacing **VA List**. This is a continuously maintained current-state roster, not a monthly worksheet. Do not create monthly snapshots, month selectors, or copy-forward behavior for it.

The roster table has exactly these business columns:

- VA Name
- Client / Account
- Pre-Defined Hours / Week

Place the following summary metrics above the table:

- Total Hours / Week
- Adjusted VA Number
- Actual VA Number

Show a Last Updated date/time for the latest saved roster change. The summary metrics remain at the top regardless of table sorting, filtering, or hidden-row display.

Required table behavior:

- Add, edit, save, and reorder VA rows.
- Sort and filter by VA Name, Client / Account, and Pre-Defined Hours / Week. Name and client sorting support alphabetical ascending/descending order; hours support ascending/descending order and appropriate value filtering.
- Hide individual rows without deleting or deactivating the VA.
- Provide a Show Hidden Rows control so hidden VAs can be viewed and restored.
- Persist changes across refreshes and visits.
- Filtering/sorting changes presentation only; it must not modify records or alter summary calculations.
- Hidden VAs remain stored as the roster's historical record. The visible roster is the default operational view; summary metrics use visible roster rows, not merely the currently filtered search results.

The apparent Adjusted VA Number calculation is total weekly hours divided by 40 based on the existing spreadsheet values. Confirm the original spreadsheet formula before hard-coding this rule in production. Do not invent a separate deactivation lifecycle unless a later product decision requires it.

The VA Roster tab itself must support the existing Runtime show/enable and hide/disable configuration behavior. Hiding the tab is distinct from hiding an individual VA row.

## Agenda

Agenda is a shared, organization-scoped, persistent current-state operational workspace. It should use the simple, familiar spreadsheet-style layout agreed for this feature, with clear section headings, table headers, editable cells/fields, and add-row affordances. It is not a generic blank notepad. It is a structured agenda/blackboard with these five sections in this order:

1. **Wins** — two columns, 12 rows by default, with the ability to add rows. The exact business column headings must follow the existing agreed UI/source reference if available; do not invent headings.
2. **Announcements** — a persistent, freely editable text/whiteboard area.
3. **Rocks** — columns: `Rocks`, `Target`, `Current`, `Date`; users can add rows.
4. **Where I Need Help** — columns: `Name`, `Where I Need Help`, `Remarks`; users can add rows.
5. **Items Carried Over from Last Week** — columns: `Item`, `Remarks`; users can add rows.

The Agenda has no month selector, monthly snapshots, monthly history, or copy-forward. It continuously maintains the latest shared organization state. All five sections, including free-text announcements and added rows, must persist in Supabase and reload for authorized organization users across refreshes, visits, and sign-ins.

Show a **Last Updated** date/time. Update it only after the corresponding Supabase save succeeds; it must represent the last successful persisted update, not a client-side typing time or an attempted save. Reload the persisted timestamp and content after refresh/reopening/sign-in. Autosave is required, and a failed save must not be presented as successful.

Use the CascadEffects design system and preserve organization tenant boundaries. Color tokens: navy `#082550`, blue-gray `#B4C2D1`, light blue `#E9F4F8`, charcoal `#272D2C`, white `#FFFFFF`, and coral `#E26D5C` used sparingly. Typography direction: Roboto Black, Martel Sans, and Khula, applied according to the existing brand guide/design-system roles.

**Historical clarification:** An earlier October 8 proposal described Agenda as monthly with history. The later detailed decision from October 14 supersedes that proposal. Agenda is current-state only and must not have a month selector, monthly snapshots/history, or copy-forward.

## Client Performance

Client Performance is a persistent current-state operational experience. It has no month selector, monthly snapshots, monthly history, or copy-forward. Save edits to existing records and reload the latest saved state when users return.

Client Performance remains one Runtime tab that can contain multiple independently named tables. Retain the monthly history requirement only for workflows explicitly designed as monthly, such as Recruitment; do not force that model onto Agenda or Client Performance. Reuse the shared Custom Tables infrastructure where appropriate.

## Scope Guardrail

These decisions do not change Member OKR ownership, Builder composition, Runtime performance-history architecture, tenant boundaries, or the requirement for production authorization/RLS verification. They define the persistence and interaction behavior of these operational lists only.

## Scope Guardrail

These decisions do not change Member OKR ownership, Builder composition, Runtime performance-history architecture, tenant boundaries, or the requirement for production authorization/RLS verification. They define the persistence and interaction behavior of these operational lists only.


# 31. Client Performance Workspace Clarification (2026-10-30)

**Status: PRODUCT BEHAVIOR CONFIRMED; TECHNICAL MODEL PENDING SOURCE REVIEW**

This section supersedes earlier Client Performance statements in this document that prohibited monthly history or described the feature only as a set of independently named current-state tables. Those earlier statements are retained as historical context but are no longer the current product requirement.

## Runtime and tenant scope

- Client Performance is one Runtime entry available only within the CascadEffects tenant. It is not a customer-facing dashboard exposed to other tenants.
- The workspace contains a client selector. Selecting a client switches the entire workspace, including its current performance snapshot, monthly metrics, and Key Initiatives Tracker.
- Integrate with the existing Custom Tables registration and Runtime navigation where appropriate. Do not build a separate application or disrupt the generic Custom Tables system.

## Persistent spreadsheet behavior

- Each client has one continuously maintained spreadsheet-style workspace. Monthly rows for different years coexist in the same table; users do not select a month or load monthly snapshots.
- The initial visible years are 2025 and 2026 (two years by default).
- Provide Hide Year, Restore/Show Hidden Year, and Add Another Year controls. Hiding a year changes visibility only and never deletes or changes the saved data. Adding a year appends January through December for the next year and does not overwrite historical rows.
- All existing values remain persisted until deliberately changed. Saving a change must not reset unrelated cells, rows, years, or initiatives.
- Each client has its own current performance snapshot, monthly metrics, Key Initiatives Tracker, and Last Updated timestamp.

## Client-specific layouts

- Support client-specific column configurations. The supplied spreadsheet screenshots show Kirkland & Redmond with more monthly metric columns, including Days Worked and Avg Prod per Day, while other clients use a simpler column set. Do not force all clients into identical columns.
- Adding a client should create a standard workspace structure and default column set, with the ability to configure columns for that client. Do not create a separate database table per client.
- Preserve client-specific presentation differences when supported by the source. Verify exact columns and sections against the source spreadsheets/screenshots and current code before finalizing schema; do not infer unclear fields.

## Client administration and access

- Provide an Organization Admin management experience to add clients and enable/disable existing clients. Placement may be a dedicated Org Admin card/page or the existing Custom Tables settings, based on source review.
- Disabled clients are hidden from the normal Runtime client selector, but their saved data and configuration remain intact and can be restored by enabling the client.
- Only Organization Admins and Superadmins can edit/save performance data and manage clients. Enforce this at server-side actions and the database/RLS boundary; UI hiding alone is insufficient.
- Last Updated is per client and advances only after a successful persisted save. A failed save must not advance the timestamp.

## Architecture guardrails and open work

- Reuse the existing Custom Tables registration, tenant identity, authorization patterns, and persistence infrastructure where suitable. Decide whether dedicated structured persistence is needed only after inspecting current definitions, repositories/services, migrations, and RLS.
- Preserve organization isolation. Client Performance must not appear for other tenants.
- This is a product behavior decision, not confirmation that implementation, database schema, RLS, or tests already exist.
- Before coding, present the proposed data model, migrations, affected files, authorization/RLS strategy, and implementation sequence for approval.
- Follow the one-file-at-a-time workflow. After implementation, test persistence, client and year visibility, role enforcement, tenant isolation, and regressions in existing Custom Tables, Agenda, VA Roster, and Recruitment.



---

# 32. Runtime Operational Workspaces and Current UI Baseline (2026-11-07)

**Status: CURRENT-SCOPE IMPLEMENTATION COMPLETE / INCREMENTAL IMPROVEMENTS ONLY**

This section records the confirmed current state of the operational workspaces and supersedes older status labels in this document that describe these items as not started, in progress, or awaiting initial implementation.

## Agenda

Agenda is the shared, organization-level persistent workspace. Its current section order includes Wins, Announcements, EVENTs, Rocks, Where I Need Help, and Items Carried Over from Last Week.

The EVENTs section appears immediately after Announcements and before Rocks. It supports:
- Name of Event
- Location
- Attendees
- Start Date
- End Date
- Adding an event and removing an event
- Persistence through the existing Agenda save mechanism

The EVENTs implementation is part of the current baseline. Do not describe it as pending.

## Recruitment

Recruitment remains a monthly operational workflow with its existing history and carry-forward behavior. Its standardized Workflow Status remains separate from the freeform Current State field.

The Recruitment Updates presentation baseline:
- Does not display the Future Task column.
- Retains existing Future Task values in saved row data; hiding the column must not delete the data.
- Uses adjusted widths for Role Details, Action Plan, and Remarks.
- Wraps long text and expands row height so cell content remains visible.
- Preserves the existing editing, saving, ordering, hidden/active listings, monthly history, and carry-forward behavior.

Do not restore Future Task to the visible table unless explicitly requested. Do not remove its stored values as part of a display-only change.

## Other confirmed completed application refinements

The following are completed and must not be reopened as pending work:
- Overall Score calculation.
- Performance Summary Date Updated behavior.
- VA Exits Replaced display.
- Indie Ortho dashboard metrics.
- Custom-table header updates.
- Sticky-header fix.

## Future changes

Any additional refinements should be recorded as incremental improvements in Platform Backlog. A confirmed regression in one of these completed behaviors should be tracked as a defect, not used to relabel the entire application as incomplete.

---

# 30. Headwaters Performance Optimization and Evidence-Based Diagnosis

Headwaters performance optimization is an active improvement initiative for
the completed current-scope application. It is not a new application-build
milestone and does not authorize broad refactoring.

The objective is to identify and reduce the actual source of observed
application latency while preserving all existing business behavior,
calculations, authentication, authorization, tenant isolation, RLS behavior,
data integrity, persistence, historical compatibility, and established
workflows.

Potential contributors must be evaluated separately:

- Headwaters application code and request orchestration
- Supabase API and PostgREST request overhead
- PostgreSQL query execution, connection acquisition, and resource behavior
- Vercel function execution and cold starts
- Network routing and geographic placement
- Interactions among these layers

### Evidence and diagnosis rules

1. Source patterns that appear sequential, repetitive, or broad are
   investigation candidates, not confirmed performance defects.
2. Browser timing, Vercel function timing, Supabase API timing, and PostgreSQL
   execution timing are distinct measurements and must not be conflated.
3. Where possible, correlate the same production request across browser,
   Vercel, Supabase API, and database evidence.
4. Do not attribute latency to Vercel, Supabase, application code, or regional
   routing without supporting evidence.
5. Do not recommend paid-plan upgrades or region changes as substitutes for
   diagnosis.
6. Preserve completed optimization workstreams unless evidence identifies a
   regression or a specific remaining bottleneck.

### Implementation safeguards

- Measure before optimizing.
- Preserve all existing logical functions and security boundaries.
- Do not remove duplicate-looking checks or reads until their purpose,
  authorization guarantees, and data-integrity implications are understood.
- Do not parallelize initialization writes without a separate concurrency,
  idempotency, and persistence-safety review.
- Before editing a source file, inspect the latest complete original file
  supplied by Mario for that exact file.
- Explain the measured issue and proposed minimal change, and obtain Mario's
  approval before preparing a replacement.
- No schema, SQL, infrastructure, plan, region, or production deployment
  changes are authorized by the investigation itself.

The current investigation checkpoint and execution plan are recorded in
**Headwaters Performance Optimization Waypoint, Version 1.2, December 2,
2026**.

Status

Active improvement / diagnosis only

