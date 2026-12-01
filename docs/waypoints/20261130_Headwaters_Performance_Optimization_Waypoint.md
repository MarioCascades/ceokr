# HEADWATERS

# Performance Optimization Waypoint

**Project Continuity, Bottleneck Checklist, and Execution Plan**

------------------------------------------------------------------------

## Document Control

  -----------------------------------------------------------------------
  Field                               Details
  ----------------------------------- -----------------------------------
  Document                            Headwaters Performance Optimization
                                      Waypoint

  Version                             1.1

  Date                                November 30, 2026

  Prepared by                         Mario Bravo

  Department                          Operations Project Management

  Status                              Active working waypoint

  Supersedes                          Headwaters Performance Optimization
                                      Waypoint, November 26, 2026

  Source baseline                     November 30, 2026 source and
                                      Supabase archives; November 30
                                      Platform Decisions and Platform
                                      Backlog
  -----------------------------------------------------------------------

------------------------------------------------------------------------

## 1. Purpose

This waypoint establishes the current position, working rules,
investigation checklist, and next steps for the Headwaters Performance
Optimization initiative.

It consolidates the previous performance waypoint with the subsequent
investigation discussion, current hosting information, code-level
optimization candidates, and the agreed file-by-file working process.

The objective remains to improve application speed and responsiveness
while preserving the existing application exactly in terms of business
behavior, logical capabilities, calculations, security, data integrity,
and established workflows.

This document is an execution guide. It does not authorize code changes,
database changes, infrastructure changes, plan upgrades, or production
deployments.

## 2. Current Project Position

Headwaters is an operational application. The current initiative is a
measured performance-improvement effort, not a new
application-development milestone.

### 2.1 Completed optimization workstreams

The following workstreams were previously completed and the user
confirmed that the build passed:

1.  Dashboard data loading optimization.
2.  Runtime navigation loading optimization.
3.  Request-scoped authentication and authorization lookup reuse.

These workstreams remain completed. Do not reopen or redo them unless
new evidence identifies a regression or a specific remaining bottleneck.

### 2.2 Current source and documentation baseline

The current working source snapshots supplied on November 30, 2026 are:

-   `src(20261130-142143).zip`
-   `supabase(20261130-142142).zip`

The current supporting project documents are:

-   `20261126_Headwaters_Performance_Optimization_Waypoint.md`
-   `01_Platform_Decisions(20261130-142100).md`
-   `02_Platform_Backlog(20261130-142058).md`

The November 30 archives are the reference snapshots for investigation.
They are not permission to edit files directly from the archive. Before
any source file is edited, Mario must provide the current original
version of that exact file.

### 2.3 Current hosting configuration reported by Mario

  -----------------------------------------------------------------------
  Service                             Current configuration
  ----------------------------------- -----------------------------------
  Supabase plan                       Free

  Supabase region                     `us-west-1`

  Vercel plan                         Hobby

  Vercel Function Region previously   `iad1`
  observed                            

  Vercel region configuration         `sfo1` and `iad1` were visible as
  discussed                           selectable regions; the exact saved
                                      configuration and execution
                                      behavior must be verified before
                                      relying on it

  Primary user population             United States
  -----------------------------------------------------------------------

The Supabase region should not be moved to Singapore solely because the
administrator is accessing the application from the Philippines. The
primary user population is in the United States, and the existing
`us-west-1` region is a reasonable location to retain while evidence is
collected.

Mario reported that the application appeared somewhat faster after the
Vercel region configuration was changed or reviewed. This is a
user-observed improvement, not yet a measured or isolated result. The
exact deployed region behavior and before/after timings remain to be
confirmed.

### 2.4 Supabase Slow Queries report observations

The latest supplied report contained two entries:

  -----------------------------------------------------------------------------------------------------
  Query category        Role                      Calls       Mean time    Maximum time      Total time
  --------------------- ------------------ ------------ --------------- --------------- ---------------
  PostgreSQL            `postgres`                   13   approximately   approximately   approximately
  available-extension                                         260.35 ms       723.94 ms     3,384.51 ms
  metadata query                                                                        

  PostgreSQL WAL backup `supabase_admin`              5   approximately   approximately   approximately
  operation using                                             312.93 ms       540.49 ms     1,564.65 ms
  `pg_backup_start()`                                                                   
  -----------------------------------------------------------------------------------------------------

These entries appear to be administrative/database operations rather
than ordinary Headwaters application queries. They do not establish that
Headwaters application SQL is slow.

The previous and latest reports showed the extension metadata query
increasing from 12 to 13 calls, with its mean decreasing from
approximately 276.17 ms to 260.35 ms. The WAL backup entry remained
unchanged at five calls with a mean of approximately 312.93 ms.

The reporting window and correlation with actual user-facing requests
still need to be established.

### 2.5 CPU observation

Mario reported that the Supabase CPU indicator showed approximately 2%.

This makes sustained CPU saturation less likely during the observed
period. It does not rule out memory pressure, connection acquisition
delays, I/O waits, API overhead, network latency, or intermittent
resource constraints.

### 2.6 Current interpretation

The evidence does not yet establish whether remaining delays are
primarily caused by:

-   Headwaters application processing;
-   PostgreSQL query execution;
-   Supabase resource or connection constraints;
-   Supabase API/network overhead;
-   Vercel function execution or cold starts;
-   geographic distance between Vercel functions and Supabase; or
-   a combination of these factors.

No Supabase or Vercel upgrade is approved by this waypoint. Do not
recommend or perform an upgrade as a substitute for diagnosis.

## 3. Non-Negotiable Working Rules

### 3.1 Preserve all existing logical functions

No existing logical or business function is to be removed as part of
this performance initiative.

Preserve:

-   all business logic;
-   all calculations and scoring behavior;
-   authentication and session behavior;
-   authorization checks and permission outcomes;
-   organization membership verification;
-   tenant isolation and RLS behavior;
-   database persistence and save behavior;
-   historical records and historical retrieval behavior;
-   Runtime navigation and tab availability;
-   Agenda, Recruitment, VA Roster, Client Performance, and Custom
    Tables workflows;
-   existing user-facing capabilities and established workflows.

If two functions appear similar or overlapping, do not remove either
automatically. First establish whether they serve different security,
validation, business, or data-integrity purposes.

### 3.2 Measure before optimizing

Do not change code because a sequence merely looks inefficient.
Establish the actual execution path, dependencies, request count, and
timing first.

Keep confirmed facts, hypotheses, and recommendations separate.

### 3.3 Mario must provide the original file before editing

This is mandatory for every source-file change:

1.  Identify the next exact file.
2.  Explain the investigation objective and why the file is relevant.
3.  Ask Mario to provide the current original file.
4.  Wait for Mario to send it.
5.  Inspect the complete original file and its relevant dependencies.
6.  Explain the confirmed issue and proposed minimal change.
7.  Obtain approval before preparing the replacement.
8.  Return the complete replacement file with its exact path.
9.  Wait for Mario to apply the file before proceeding to the next file.

Do not edit from the ZIP snapshot alone. Do not assume that the archived
version is still the current working file. Do not prepare a replacement
before the current original file has been supplied and inspected.

### 3.4 Build confirmation default

After Mario applies a replacement, assume that he has run the build and
that it completed without issues unless he explicitly reports a build
error.

Do not repeatedly ask whether the build passed. If Mario reports an
error, stop the sequence and address that error before continuing.

### 3.5 One focused file or work item at a time

Do not change multiple unrelated files in one step. Keep each change
small, reviewable, and attributable to a specific performance objective.

### 3.6 No unapproved infrastructure or database changes

No schema changes, migrations, database configuration changes, plan
upgrades, region changes, or production deployments without explicit
approval from Mario.

## 4. Performance Measurement Standard

Use the same minimum three Runtime journeys for baseline and post-change
comparisons:

  -----------------------------------------------------------------------
  Journey                             Request / experience evidence
  ----------------------------------- -----------------------------------
  Initial Runtime load                Page-load experience, Vercel GET
                                      duration, relevant server and
                                      Supabase spans

  Agenda → Client Performance         Navigation experience, Vercel POST
                                      duration, relevant server and
                                      Supabase spans

  Client Performance → Agenda         Return-navigation experience,
                                      Vercel POST duration, relevant
                                      server and Supabase spans
  -----------------------------------------------------------------------

For each journey:

-   Capture at least five comparable measurements.
-   Record date and time, environment, journey, request method, trace
    ID, Vercel duration, relevant server spans, and Supabase evidence.
-   Report the median and slowest observation.
-   Distinguish PostgreSQL execution time from full Supabase request
    time and total Vercel function duration.
-   Compare like-for-like conditions before and after a change.
-   Record functional validation alongside performance results.
-   Do not declare an improvement based on one fast request or a low
    average SQL execution time.

Where possible, separate: 1. time spent executing application code; 2.
time waiting for a database connection or external service; 3. Supabase
API/request time; 4. PostgreSQL execution time; and 5. total Vercel
function duration.

## 5. Master Bottleneck Investigation and File Checklist

The following items are investigation candidates based on the November
30 source snapshot and the code-path review discussed with Mario. They
are not all confirmed defects. The current original file must be
supplied and reviewed before any edit.

### Phase 1: Runtime initial loading and organization entry

#### 1.1 Runtime page orchestration

**File:** `src/app/runtime/page.tsx`

-   [ ] Inspect the initial Runtime request and its execution sequence.
-   [ ] Measure organization lookup and related server-side spans.
-   [ ] Investigate work performed before the initial Runtime redirect.
-   [ ] Determine whether the redirected request repeats bootstrap work.
-   [ ] Review the sequence of organization and platform permission
    checks.
-   [ ] Review member loading and whether it blocks unrelated Runtime
    workspaces.
-   [ ] Review navigation and Custom Tables initialization.
-   [ ] Identify independent operations that may safely run
    concurrently.
-   [ ] Review individual Performance loading separately from
    organization Dashboard loading.
-   [ ] Confirm Dashboard data remains appropriately lazy-loaded.
-   [ ] Confirm unrelated operational workspaces do not load unnecessary
    Dashboard data.
-   [ ] Preserve tab selection, redirects, access rules, and existing
    page behavior.

**Objective:** Reduce unnecessary work during Runtime entry without
changing the destination, access rules, or user experience.

#### 1.2 Organization lookup

**Candidate files:** - `src/services/organization.service.ts` (verify
exact path and implementation against the supplied current file before
use) - `src/lib/auth/currentorganization.ts` -
`src/lib/auth/currententry.ts`

-   [ ] Inspect organization lookup timing and query count.
-   [ ] Determine whether organization data is retrieved more than once
    in the same request.
-   [ ] Check for repeated authenticated-user or application-user
    lookups.
-   [ ] Check for repeated membership verification.
-   [ ] Review selected fields and determine whether full records are
    necessary.
-   [ ] Determine whether existing request-scoped context can be reused
    safely.
-   [ ] Preserve organization ID validation and membership verification.

**Objective:** Reduce duplicate organization and membership lookups
without weakening tenant verification.

### Phase 2: Authentication and authorization

#### 2.1 Permission resolution

**File:** `src/lib/auth/authorization.ts`

-   [ ] Inspect membership-role retrieval.
-   [ ] Inspect organization-role retrieval.
-   [ ] Inspect role-permission retrieval.
-   [ ] Inspect permission-definition/catalog retrieval.
-   [ ] Determine whether identical permission data is resolved
    repeatedly during one request.
-   [ ] Evaluate safe request-scoped reuse of resolved permission data.
-   [ ] Determine whether permission checks can share an
    already-resolved permission set.
-   [ ] Preserve active-role filtering and all permission outcomes.

**Objective:** Avoid redundant permission-resolution work while
retaining every required authorization check.

#### 2.2 Authorization context

**File:** `src/lib/auth/authorizationcontext.ts`

-   [ ] Review the existing React `cache()` implementation.
-   [ ] Verify organization authorization context is reused within a
    request.
-   [ ] Investigate repeated Platform Super Admin verification.
-   [ ] Review organization membership retrieval.
-   [ ] Identify duplicate membership lookups across authorization
    functions.
-   [ ] Preserve the current authorization boundary and outcomes.

**Objective:** Improve reuse of existing authorization context without
weakening checks.

#### 2.3 Current identity and membership resolution

**Files:** - `src/lib/auth/currentserveruser.ts` -
`src/lib/auth/currentmembership.ts`

-   [ ] Investigate repeated Supabase Auth user retrieval.
-   [ ] Investigate repeated application-user retrieval.
-   [ ] Investigate duplicate membership lookups.
-   [ ] Verify existing request-scoped authentication caching is
    consistently reused.
-   [ ] Preserve identity validation and membership authorization.

**Objective:** Reduce repeated identity and membership lookups while
retaining the current security model.

### Phase 3: Organization member loading

#### 3.1 Organization user-management records

**File:** `src/services/user.service.ts`

-   [ ] Measure membership query duration.
-   [ ] Measure user query duration.
-   [ ] Measure department query duration.
-   [ ] Measure team query duration.
-   [ ] Determine whether department and team retrieval can safely run
    concurrently after membership data is available.
-   [ ] Review `select("*")` usage.
-   [ ] Identify which fields Runtime actually needs for the relevant
    operation.
-   [ ] Review in-memory mapping and filtering costs for larger
    organizations.
-   [ ] Preserve membership as the authoritative organization
    relationship.
-   [ ] Preserve which members are visible and all existing
    user-management behavior.

**Objective:** Reduce unnecessary sequential database round trips and
unnecessary data retrieval.

### Phase 4: Individual Performance loading

#### 4.1 Runtime execution orchestration

**File:** `src/lib/runtime/runtimeexecution.ts`

-   [ ] Measure individual user lookup.
-   [ ] Measure organization membership lookup.
-   [ ] Measure current Performance Instance retrieval.
-   [ ] Measure legacy or Assignment-backed instance retrieval.
-   [ ] Determine whether independent current and legacy retrieval can
    safely run concurrently.
-   [ ] Measure organization-level Runtime Instance retrieval used for
    historical calculations.
-   [ ] Investigate whether historical retrieval loads more records than
    required.
-   [ ] Review monthly instance creation or reconciliation paths.
-   [ ] Investigate repeated membership retrieval during execution
    construction.
-   [ ] Preserve legacy historical compatibility and all historical
    records.

**Objective:** Reduce the time required to construct an individual
Performance workspace.

#### 4.2 Performance execution construction

**File:** `src/lib/runtime/runtimeexecution.ts`

-   [ ] Measure published Performance Sheet retrieval.
-   [ ] Measure Objective retrieval.
-   [ ] Measure Key Result retrieval.
-   [ ] Measure Initiative retrieval.
-   [ ] Investigate per-Key Result Initiative retrieval patterns.
-   [ ] Review Member OKR visibility retrieval.
-   [ ] Review Key Result progress retrieval.
-   [ ] Review previous-month Performance retrieval.
-   [ ] Identify independent requests that may safely run concurrently.
-   [ ] Preserve visibility, scoring, historical progress, and monthly
    behavior.

**Objective:** Reduce sequential waiting when assembling Performance
data without changing results.

### Phase 5: Runtime navigation and operational workspaces

#### 5.1 Runtime navigation

**File:** `src/services/runtimenavigation.service.ts`

-   [ ] Review permission checks before navigation retrieval.
-   [ ] Confirm navigation configuration is retrieved only when needed.
-   [ ] Check for duplicate navigation requests.
-   [ ] Measure navigation database retrieval.
-   [ ] Verify the previously completed navigation optimization remains
    intact.
-   [ ] Preserve tab ordering, availability, and permission behavior.

**Objective:** Keep navigation fast without changing what users can
access.

#### 5.2 Custom Tables service

**File:** `src/services/customtableservice.ts`

-   [ ] Review repeated Custom Tables permission checks.
-   [ ] Investigate repeated definition retrieval.
-   [ ] Investigate repeated column retrieval.
-   [ ] Review monthly workspace loading.
-   [ ] Review row retrieval and filtering.
-   [ ] Investigate redundant reads during workspace initialization.
-   [ ] Preserve tenant-specific table configuration.
-   [ ] Preserve Active/Hidden states and monthly history.
-   [ ] Preserve editing, saving, and persistence behavior.

**Objective:** Reduce unnecessary database requests during operational
workspace loading.

#### 5.3 Operational workspace orchestration

**File:** `src/app/runtime/page.tsx`

-   [ ] Review `loadOperationalTableResult()` execution.
-   [ ] Verify independent table loading is appropriately parallelized.
-   [ ] Measure each operational table's loading time.
-   [ ] Review Client Performance workspace initialization separately.
-   [ ] Determine whether a workspace retrieves data it does not need.
-   [ ] Preserve all operational workspace workflows and persistence
    models.

**Objective:** Avoid making one workspace wait unnecessarily for
unrelated data.

### Phase 6: Repository and database query investigation

The repository paths must be located and confirmed from the source
archive/current repository before adding exact paths to the file-by-file
edit sequence.

#### 6.1 Performance data repositories

-   [ ] Locate and inspect the implementation for
    `findPerformanceInstancesByMember()`.
-   [ ] Locate and inspect the implementation for
    `findPerformanceInstancesByOrganization()`.
-   [ ] Locate and inspect the implementation for
    `findPerformanceInstanceObjectives()`.
-   [ ] Locate and inspect the implementation for
    `findPerformanceInstanceKeyResults()`.
-   [ ] Locate and inspect the implementation for
    `findPerformanceInstanceInitiativesByKeyResult()`.
-   [ ] Locate and inspect the implementation for
    `findKeyResultProgressByPerformanceInstance()`.
-   [ ] Locate and inspect previous-month Performance retrieval.
-   [ ] Review query field selection and filtering.
-   [ ] Correlate query timings with Supabase Observability.
-   [ ] Distinguish application queries from Supabase internal/catalog
    operations.

**Objective:** Identify inefficient SQL access patterns or unnecessary
data retrieval supported by evidence.

#### 6.2 Dashboard data services

-   [x] Dashboard data-loading optimization previously completed.
-   [ ] Verify the completed optimization remains effective.
-   [ ] Confirm there is no measured regression in query count or
    response time.
-   [ ] Reopen only if evidence identifies a specific issue.

**Objective:** Protect completed work; do not redo it without evidence.

## 6. Cross-Cutting Infrastructure and Observability Checklist

These items are investigation and measurement tasks, not automatic code
changes.

### 6.1 Vercel

-   [ ] Confirm the saved Function Region configuration.
-   [ ] Confirm where production functions actually execute.
-   [ ] Determine how the selected regions are used by the deployed
    project.
-   [ ] Review Vercel function duration and trace spans for the three
    benchmark journeys.
-   [ ] Review function CPU, provisioned memory, invocations, and usage.
-   [ ] Investigate cold starts where traces or measurements support the
    hypothesis.
-   [ ] Compare function execution location with Supabase `us-west-1`.
-   [ ] Record the configuration used for each benchmark.

### 6.2 Supabase

-   [ ] Confirm the Slow Queries report's reporting window.
-   [ ] Review CPU utilization for the same period.
-   [ ] Review memory utilization.
-   [ ] Review database connections and connection-pool usage.
-   [ ] Review disk I/O and storage metrics.
-   [ ] Review compute capacity and plan limits.
-   [ ] Identify application queries with high total time, average time,
    maximum time, or call frequency.
-   [ ] Separate internal/admin/catalog queries from application queries
    where evidence permits.
-   [ ] Correlate relevant database activity with Vercel traces.

### 6.3 Hosting plan decision

-   [ ] Do not upgrade Supabase or Vercel solely because the current
    plans are Free/Hobby.
-   [ ] Establish whether a measured limitation is attributable to the
    hosting plan or resources.
-   [ ] Evaluate Vercel Pro only against identified hosting needs and
    applicable business-use requirements.
-   [ ] Evaluate Supabase Pro and compute sizing against reliability,
    backup, storage, and measured resource needs.
-   [ ] Compare costs and expected benefits.
-   [ ] Obtain Mario's explicit approval before any plan change.

## 7. Prioritized File-by-File Execution Order

This is the recommended sequence for investigation. It is not a
requirement to edit every listed file. A file may be investigated and
marked "No change justified" when evidence does not support an
optimization.

  --------------------------------------------------------------------------------------------------
                         Order File / work item                              Main reason
  ---------------------------- --------------------------------------------- -----------------------
                             1 `src/app/runtime/page.tsx`                    Central Runtime
                                                                             orchestration, initial
                                                                             landing and redirect
                                                                             behavior

                             2 `src/lib/auth/authorization.ts`               Potential repeated
                                                                             permission-resolution
                                                                             work

                             3 `src/services/user.service.ts`                Sequential
                                                                             organization-member
                                                                             data retrieval

                             4 `src/lib/runtime/runtimeexecution.ts`         Individual Performance
                                                                             loading and execution
                                                                             construction

                             5 `src/lib/auth/authorizationcontext.ts`        Request-scoped
                                                                             authorization-context
                                                                             reuse

                             6 `src/services/customtableservice.ts`          Operational workspace
                                                                             data retrieval

                             7 `src/services/runtimenavigation.service.ts`   Navigation retrieval
                                                                             and permission checks

                             8 `src/lib/auth/currentserveruser.ts`           Identity lookup reuse

                             9 `src/lib/auth/currentmembership.ts`           Membership lookup reuse

                            10 `src/lib/auth/currentorganization.ts`         Organization lookup
                                                                             reuse

                            11 `src/lib/auth/currententry.ts`                Entry and context
                                                                             lookup path

                            12 Confirmed repository implementations          Actual query patterns
                                                                             and data access
  --------------------------------------------------------------------------------------------------

`src/app/runtime/page.tsx` appears in more than one checklist section
because it coordinates multiple parts of Runtime. It should be inspected
as one current original file and managed as one file-level work item
unless a later, explicitly approved task requires otherwise.

## 8. Standard Procedure for Every Next Step

Use this exact process for each file or investigation item:

1.  **Select one checklist item.** State the exact file path and the
    bottleneck being investigated.
2.  **Request the original file.** Ask Mario to send the current
    complete file. Do not edit before it arrives.
3.  **Inspect the complete file.** Review its imports, functions, call
    sequence, dependencies, and relevant callers or callees where
    necessary.
4.  **Classify the finding.** Mark it as confirmed bottleneck, plausible
    candidate requiring measurement, or no issue demonstrated.
5.  **Explain the proposed approach.** Identify the exact work to be
    changed, expected benefit, dependencies, and risks to existing
    behavior.
6.  **Obtain approval.** Do not prepare a replacement until Mario
    approves the proposed change.
7.  **Prepare one complete replacement.** Return the full file, not a
    partial patch, with its exact path.
8.  **Wait for application.** Mario applies the replacement.
9.  **Build handling.** Assume the build passed unless Mario reports an
    error. Do not repeatedly request build confirmation.
10. **Validate behavior.** Check the relevant workflow, permissions,
    tenant isolation, calculations, historical behavior, and persistence
    as applicable.
11. **Measure where possible.** Compare equivalent request timings and
    query evidence.
12. **Update the checklist.** Record the outcome as Completed,
    Validated, Deferred, or No change justified.
13. **Proceed to the next item.** Do not bundle unrelated file changes.

### 8.1 File-level completion criteria

A file-level work item is considered completed only when:

-   [ ] The current original file was supplied by Mario.
-   [ ] The complete file was inspected.
-   [ ] The finding and proposed change were documented.
-   [ ] Mario approved the change.
-   [ ] A complete replacement was supplied, if a change was justified.
-   [ ] Mario applied the replacement.
-   [ ] No build error was reported (build is assumed successful unless
    Mario reports otherwise).
-   [ ] Relevant functional and security behavior was validated.
-   [ ] Performance evidence was recorded where available.
-   [ ] The master checklist and project notes were updated.

If no change is justified, record the investigation result and evidence.
Do not make a change just to mark the file complete.

## 9. Immediate Next Steps

### Next task: Phase 1, Item 1.1 --- Runtime page orchestration

**Target file:** `src/app/runtime/page.tsx`

The next session must begin by asking Mario to provide the current
original, complete `src/app/runtime/page.tsx`.

After receiving it:

1.  Map the Runtime request execution sequence.
2.  Identify initial GET and redirect behavior.
3.  Identify organization, membership, permission, navigation, Custom
    Tables, and workspace loading stages.
4.  Distinguish sequential dependencies from independent operations.
5.  Identify repeated work across the initial and redirected requests.
6.  Compare the code path with available Vercel traces and Supabase
    evidence.
7.  Present confirmed findings and safe optimization options.
8.  Wait for Mario's approval before editing.
9.  If approved, return the complete replacement file.
10. Assume the build passes unless Mario reports an error; then continue
    with functional validation and the next checklist item.

Do not request or edit another file until the current work item has
reached an agreed stopping point.

## 10. Decisions and Open Questions

  -----------------------------------------------------------------------
  Item                                Current position
  ----------------------------------- -----------------------------------
  Primary objective                   Improve Headwaters speed and
                                      responsiveness

  Existing logical functions          Preserve all; no removal is
                                      authorized

  Completed workstreams               Dashboard loading, Runtime
                                      navigation loading, request-scoped
                                      authentication/authorization lookup
                                      reuse

  Current code baseline               November 30 source archive, subject
                                      to Mario supplying current
                                      originals before edits

  Supabase                            Free, `us-west-1`

  Vercel                              Hobby; previously observed `iad1`;
                                      exact current region behavior
                                      requires confirmation

  Primary user population             United States

  Supabase CPU observation            Approximately 2% as reported by
                                      Mario

  Latest slow-query report            Two administrative/database query
                                      entries; no demonstrated slow
                                      Headwaters application query in
                                      that report

  User-observed region effect         Somewhat faster by visual/user
                                      observation; not yet benchmarked

  Supabase upgrade                    Not approved

  Vercel upgrade                      Not approved

  Code changes                        Require original file, analysis,
                                      and Mario's approval

  Database/schema changes             Require explicit approval

  Production                          Require explicit approval
  deployment/infrastructure changes   
  -----------------------------------------------------------------------

## 11. Continuity Instructions for the Next Work Session

At the start of the next session:

1.  Use this waypoint as the current performance-optimization execution
    guide.
2.  Use the November 30 source and Supabase archives as reference
    snapshots, not as substitutes for current original files.
3.  Retain the November 26 waypoint's measurement requirements and the
    current Platform Decisions and Platform Backlog as project context.
4.  Do not reopen the three completed optimization workstreams without
    evidence of regression.
5.  Do not resume historical backlog items unrelated to the explicitly
    selected performance work.
6.  Begin with `src/app/runtime/page.tsx` and ask Mario to provide the
    current original file.
7.  Follow the file-by-file approval and replacement procedure in
    Section 8.
8.  Assume builds pass unless Mario reports an error.
9.  Preserve every existing logical function and workflow.
10. Keep confirmed facts, hypotheses, proposed changes, and approvals
    clearly separated.
11. Do not recommend a paid plan upgrade until the evidence supports the
    specific need.
12. Update this waypoint when a meaningful milestone, decision, or
    measured result changes the project position.

## 12. Document Control

  Field            Value
  ---------------- ----------------------------------------------
  Document         Headwaters Performance Optimization Waypoint
  Version          1.1
  Effective Date   November 30, 2026
  Prepared by      Mario Bravo
  Department       Operations Project Management
  Approval         Pending

------------------------------------------------------------------------

**Headwaters \| Operations Project Management**\
**Prepared by: Mario Bravo**
