# HEADWATERS

# Performance Optimization Waypoint

**Project Continuity, Investigation Findings, and Next Execution Plan**

------------------------------------------------------------------------

## Document Control

  -----------------------------------------------------------------------
  Field                               Details
  ----------------------------------- -----------------------------------
  Document                            Headwaters Performance Optimization
                                      Waypoint

  Version                             1.2

  Date                                December 2, 2026

  Prepared by                         Mario Bravo

  Department                          Operations Project Management

  Status                              Active investigation checkpoint

  Supersedes                          Headwaters Performance Optimization
                                      Waypoint, Version 1.1, November 30,
                                      2026

  Source baseline                     `src(20261201-215656).zip`; prior
                                      Supabase snapshot
                                      `supabase(20261201-205447).zip`;
                                      Platform Decisions and Platform
                                      Backlog dated December 1, 2026;
                                      production observations discussed
                                      through December 2, 2026
  -----------------------------------------------------------------------

------------------------------------------------------------------------

## 1. Purpose

This waypoint records the current state of the Headwaters performance
investigation as of December 2, 2026.

The objective is to identify whether the observed application latency is
primarily attributable to:

1.  Headwaters application code and request orchestration.
2.  Supabase API, database execution, connection acquisition, or
    resource behavior.
3.  Vercel function execution, cold starts, or platform behavior.
4.  Network routing and geographic placement.
5.  An interaction among multiple layers.

The objective is not to optimize code indiscriminately. Any eventual
change must be supported by evidence, narrowly scoped, and validated
without changing existing business behavior, calculations, security,
tenant isolation, data integrity, persistence, or workflows.

This waypoint is an investigation and continuity record. It does not
authorize code changes, SQL changes, schema changes, infrastructure
changes, paid-plan upgrades, region changes, or production deployments.

## 2. Project Position

### 2.1 Completed optimization workstreams

The following workstreams remain complete. Mario previously confirmed
that the builds passed after these changes:

1.  Dashboard data loading optimization.
2.  Runtime navigation loading optimization.
3.  Request-scoped authentication and authorization lookup reuse.

Do not reopen these workstreams without evidence of regression or a
specific remaining bottleneck.

A later source review may identify additional work in related areas.
That does not invalidate the completed workstreams or authorize broad
rework.

### 2.2 Current source and database reference snapshots

The latest source archive supplied for this investigation is:

-   `src(20261201-215656).zip`

The Supabase migration/reference archive previously supplied is:

-   `supabase(20261201-205447).zip`

The source ZIP contains 411 files under `src/`. It is the current
investigation snapshot, not an authorized edit source. Before any source
file is changed, Mario must provide the latest complete original version
of that exact file.

The Supabase archive is a reference snapshot. It does not prove that
every migration or index in the archive is present in the live
production database.

### 2.3 Hosting configuration and known observations

  -----------------------------------------------------------------------
  Item                                Known information
  ----------------------------------- -----------------------------------
  Supabase plan                       Free

  Supabase region                     `us-west-1`

  Vercel plan                         Hobby

  Primary user population             United States

  Vercel execution region             A prior request showed `sfo1`;
                                      exact current deployment
                                      configuration and behavior must be
                                      verified for each measured request

  Vercel ingress region               A prior request showed `sin1`

  User-observed region effect         Application appeared somewhat
                                      faster after Vercel region
                                      configuration was changed or
                                      reviewed; not benchmarked
  -----------------------------------------------------------------------

Do not move Supabase to Singapore solely because the administrator
accesses the application from the Philippines. Do not change Vercel or
Supabase regions without comparative measurements and explicit approval.

## 3. Existing Production Evidence

### 3.1 Browser measurement

A previously measured Indie Ortho Overall Practice Performance request
showed:

-   26 network requests.
-   Approximately 493 KB transferred.
-   Approximately 1,480 KB of resources.
-   DOM Content Loaded around 3.89 seconds.
-   Main document duration around 3.87--3.88 seconds.
-   Time to First Byte / waiting for server response around 3.54
    seconds.
-   Content download around 336 milliseconds.

The main observed delay occurred before the browser received the first
byte. This does not, by itself, identify which server-side layer caused
the delay.

The response showed:

-   Vercel and Next.js headers.
-   `x-vercel-id` containing `sin1::sfo1`.
-   `x-vercel-cache: MISS`.
-   `age: 0`.
-   `cache-control: private, no-cache, no-store, max-age=0, must-revalidate`.

This establishes a request-specific route through Singapore ingress and
San Francisco execution at that time. It does not establish the routing
or timing of all current requests.

### 3.2 Vercel observations

Previously observed `/runtime` telemetry included:

-   Approximately 190--196 invocations in the respective observation
    windows.
-   0% errors/timeouts in the displayed overview.
-   Active CPU P75 observations between approximately 270 and 320 ms.
-   Average memory around 244--248 MB.
-   CPU throttle P75 observations between approximately 3.9% and 6.2%.
-   Cold-start rates between approximately 6.2% and 7.7%.
-   Supabase API call counts shown in the overview.

These are aggregate observations. They are not correlated to the
specific browser request that showed 3.54-second TTFB.

Some Vercel duration views displayed "Demo Data" or were unavailable on
the current plan. Do not treat those views as production measurements.

Older function logs showed Runtime execution durations between
approximately 1.84 and 3.39 seconds, with multiple outgoing Supabase GET
requests. These logs came from an older deployment and must not be
treated as measurements of the latest deployment without matching
deployment IDs and request IDs.

### 3.3 Supabase observations

The reported Supabase CPU indicator was approximately 2% at the time
observed. This makes sustained CPU saturation less likely for that
observation, but does not rule out I/O waits, connection acquisition,
memory pressure, PostgREST/API overhead, network latency, or
intermittent resource constraints.

The slow-query report entries previously reviewed were
administrative/metadata and WAL backup operations. They did not
demonstrate slow Headwaters application queries.

The report must not be used to claim that application SQL is slow or
that Supabase is cleared of responsibility.

### 3.4 Evidence gap

The critical outstanding requirement is to correlate the same real
production request across:

1.  Browser request and timing.
2.  Exact Vercel deployment, request ID, function duration, and outgoing
    calls.
3.  Supabase API/request activity.
4.  PostgreSQL execution evidence, where available.

Until this correlation exists, the relative contribution of Vercel,
Supabase, application code, and network routing remains unproven.

## 4. Source Review Completed on December 2

The `src(20261201-215656).zip` archive was inventoried and reviewed
across route, service, authorization, runtime, repository, and
Supabase-client layers.

The findings below are source-level observations. Unless otherwise
stated, they are not measured latency contributions.

### 4.1 Runtime request orchestration

The Runtime page performs a sequence of organization, identity,
authorization, membership/user-management, navigation, and workspace
setup operations.

Some independent permission and navigation work is already parallelized.
Other stages are sequential because they depend on IDs or authorization
results from preceding stages.

**Status:** Source-level execution sequence identified. Per-stage
production timings are not yet available.

### 4.2 Organization member and user-management retrieval

`src/services/user.service.ts`, in `listUserManagementRecords()`,
retrieves organization memberships, associated users, departments, and
teams through dependent stages.

The later retrievals depend on data returned by earlier stages. This
creates sequential request waits.

**Status:** Sequential query pattern confirmed in source. Its actual
latency contribution and the necessity of each dataset for each Runtime
route remain to be measured.

### 4.3 Permission resolution

The Runtime route performs multiple permission checks. Permission
resolution can involve membership roles, organization roles, role
permissions, and permission definitions.

Request-scoped authorization context reuse is already present from a
completed workstream. However, this does not necessarily mean the final
resolved permission set is reused for every permission key and every
service call.

**Status:** Repeated permission-resolution work is a candidate supported
by the source call paths. Exact duplicate query count and time per
request remain unmeasured. Preserve every authorization check and
outcome.

### 4.4 Individual Runtime execution and repeated reads

The Runtime execution path contains user and membership validation
across multiple service boundaries. The reviewed code also includes
Member OKR retrieval and historical instance retrieval in more than one
stage.

Potential repeated work includes:

-   User and membership lookups across caller and service layers.
-   Member OKR validation/retrieval across execution construction
    stages.
-   Organization-level instance retrieval used for legacy/history
    behavior.

Some repeated validation may be intentional and security-relevant. No
read should be removed or shared until its scope, freshness, and
authorization guarantees are understood.

**Status:** Repeated-read candidates identified. Query-level timings and
safe reuse boundaries remain unverified.

### 4.5 Current-month initialization

The individual Runtime path can enter current-month execution
initialization even when a current-month instance already exists.

The initializer checks existing objectives, key results, progress, and
initiatives, and may create or update missing records. Some operations
occur inside loops and are sequential.

This is a particularly sensitive path because it performs reconciliation
and persistence, not merely display reads.

**Status:** Source-level write/read workload confirmed as a candidate.
Actual execution frequency, number of operations, and time spent when
opening an existing current-month workspace remain unknown. Do not
parallelize writes or bypass initialization without a separate
idempotency, concurrency, and data-integrity review.

### 4.6 Initiative retrieval

The Runtime execution display path includes a bulk initiative retrieval
method for multiple Key Results. This reflects the previously completed
initiative-query optimization.

The current-month initializer still contains individual initiative
checks during synchronization.

**Status:** Bulk retrieval remains present in the reviewed snapshot. The
initializer path is a separate candidate and must not be conflated with
the completed display-path optimization.

### 4.7 Organization-wide reads

Repositories include organization-scoped assignment and
performance-instance retrievals that can return broad result sets, with
later filtering or calculations in application code.

This may become more expensive as historical records accumulate. The
current archive does not establish production row counts or query
duration.

**Status:** Scaling risk identified; present-day latency contribution
unmeasured.

### 4.8 Supabase client usage in server-used modules

The source review found services and repositories used by
server-rendered routes importing the browser Supabase client in some
places, while a dedicated cookie-aware server client also exists. Some
server-only repositories use the service-role client.

This requires a careful distinction among browser client usage, server
execution context, session propagation, and RLS identity.

**Status:** Architectural consistency concern confirmed in source. It is
not yet established that it causes latency or an authentication/RLS
defect. Do not change client usage until actual production execution
context, headers, session behavior, and security boundary are verified.

### 4.9 Proxy authentication

`src/proxy.ts` routes matching requests through session update logic
that calls Supabase Auth `getClaims()`.

**Status:** Operation confirmed in source. Its timing, network behavior,
and contribution to TTFB are unknown.

### 4.10 Tenant-specific Runtime paths

The Indie Ortho Overall Practice Performance branch loads Amy's and
Melissa's Runtime executions sequentially.

This is a tenant/workspace-specific path and cannot be assumed to
explain CascadEffects Dashboard, individual Runtime, Agenda, or Client
Performance latency.

**Status:** Sequential path confirmed in source. Its contribution must
be measured separately.

### 4.11 Dashboard loading interpretation

Dashboard loading must be assessed against the actual branch and data
flow in the current source. Do not record a claim that individual
Runtime loads unused Dashboard data as a confirmed defect unless the
complete control flow and value usage establish that fact.

**Status:** No unnecessary Dashboard query is declared confirmed in this
waypoint. Revisit only with a precise source trace and request
measurement.

## 5. Consolidated Findings and Confidence

  ------------------------------------------------------------------------
  Area                     Current finding         Confidence
  ------------------------ ----------------------- -----------------------
  Sequential               Sequential dependent    High for source
  user-management          query pattern exists    behavior; impact
  retrieval                                        unmeasured

  Permission resolution    Multiple permission     High for call-path
                           checks can trigger      concern; duplicate cost
                           resolution work         unmeasured

  Repeated                 Candidate repeated      Medium-high; exact
  user/membership/Member   reads exist across      overlap and necessity
  OKR reads                service boundaries      require tracing

  Current-month            Read/write              High for source
  initializer              reconciliation includes behavior; frequency and
                           sequential operations   duration unmeasured
                           and loops               

  Organization-wide        Broad retrieval         High for source
  history reads            patterns exist          behavior; row counts
                                                   and impact unknown

  Browser Supabase client  Mixed client usage      High for source
  in server-used modules   exists                  observation;
                                                   runtime/security impact
                                                   unverified

  Proxy `getClaims()`      Called in request path  High for source
                                                   observation; timing
                                                   unknown

  Indie Ortho Amy/Melissa  Sequential execution    High for source
  loads                    path exists             behavior; impact
                                                   unmeasured

  Vercel as primary cause  Not established         Insufficient correlated
                                                   evidence

  Supabase as primary      Not established         Insufficient correlated
  cause                                            evidence

  Headwaters code as a     Credible and supported  Not yet quantified
  contributor              by multiple             
                           source-level candidates 
  ------------------------------------------------------------------------

## 6. Working Rules

1.  Preserve all existing logical functions, calculations, workflows,
    access outcomes, tenant boundaries, RLS behavior, persistence, and
    historical compatibility.
2.  Do not optimize a code pattern solely because it looks inefficient.
3.  Establish the actual request path and measure the operation before
    changing it.
4.  Keep confirmed source facts, measured facts, hypotheses, and
    recommendations separate.
5.  Use ZIP snapshots for investigation only.
6.  Before editing any source file, request and inspect Mario's latest
    complete original version of that exact file.
7.  Explain the confirmed issue and minimal proposed change, then wait
    for Mario's approval.
8.  Return complete replacement files, never snippets.
9.  Work one focused item at a time.
10. Assume builds pass after Mario applies a change unless Mario reports
    an error.
11. No SQL, migration, schema, database configuration, Vercel/Supabase
    region, plan, or deployment changes without explicit approval.
12. Do not recommend paid upgrades without evidence establishing a
    specific need.
13. Do not reopen completed optimization workstreams without evidence of
    regression.
14. Never ask Mario to paste Cookie or Authorization headers. If request
    headers are needed, explicitly require sensitive values to be
    redacted.

## 7. Measurement Standard

Use comparable production journeys and collect at least five
observations per journey where practical.

Minimum journeys:

1.  Initial Runtime load.
2.  Agenda → Client Performance.
3.  Client Performance → Agenda.

Add separate comparisons for:

-   CascadEffects organization Dashboard.
-   CascadEffects individual Runtime.
-   Indie Ortho Overall Practice Performance.

For each observation, record:

-   Timestamp and timezone.
-   Tenant and workspace.
-   Browser journey and request method.
-   Browser total duration and TTFB.
-   Vercel deployment ID and request/trace ID.
-   Vercel function duration and cold-start information, if available.
-   Outgoing Supabase request destinations and timings, if available.
-   Supabase API/request timing.
-   PostgreSQL execution timing, if available.
-   Relevant row counts and query counts.
-   Functional validation result.

Report median and slowest observations. Separate application processing,
external-service wait, Supabase API overhead, PostgreSQL execution, and
total Vercel function duration where instrumentation permits.

Do not compare unrelated time windows, deployments, tenants, or routes
as though they were one request. Do not declare an improvement based on
a single fast request.

## 8. Next Execution Plan

### Priority 1: Establish request-correlated production timing

**Objective:** Determine where the observed time is spent before making
a code change.

1.  Capture one controlled Runtime request in the browser.
2.  Record its timestamp, URL, method, and browser timing.
3.  Match it to the exact Vercel deployment and request log.
4.  Identify the function duration and outgoing Supabase calls.
5.  Compare with available Supabase query/API evidence for the same
    period.
6.  Repeat enough times to distinguish a stable pattern from a one-off
    request.

**Completion criterion:** At least one request is traceable across
browser and Vercel, with Supabase evidence recorded where available. Any
missing correlation capability is explicitly documented.

### Priority 2: Measure the strongest code-side candidate

Start with Runtime request orchestration and the sequential
user-management retrieval path.

**Objective:** Determine the duration and query count of each stage and
whether that work blocks the selected workspace.

Do not change the code merely to add broad instrumentation if a safe
existing production log or platform measurement can answer the question.
Any instrumentation change must be narrowly scoped, approved, and must
not expose sensitive data.

**Completion criterion:** The time and query contribution of the
relevant stages are measured or the precise reason they cannot currently
be measured is established.

### Priority 3: Evaluate current-month initialization separately

Measure the path for an existing current-month instance and record the
number and duration of reads/writes.

**Objective:** Determine whether opening an existing Runtime triggers
expensive reconciliation and whether that work is necessary on every
request.

**Completion criterion:** Initialization frequency, query/write count,
duration, and data-integrity constraints are understood. No writes are
removed or parallelized without a separate approved safety review.

### Priority 4: Decide whether a minimal change is justified

Only after the above evidence:

-   Identify the dominant measured contributor.
-   Propose one minimal change.
-   Explain expected impact and functional/security risks.
-   Obtain Mario's approval.
-   Request the latest complete original file if a source change is
    needed.
-   Validate the same journeys and existing workflows after the change.

If evidence points to Vercel, Supabase, or regional routing instead,
investigate that layer rather than changing application code by default.

## 9. Immediate Working Session Target

The immediate target is not to complete a broad refactor or promise a
full fix within a fixed time window.

The target is to establish one defensible, request-correlated diagnosis
and, only if supported, implement one low-risk improvement that can be
validated.

If the production evidence cannot isolate a cause within the available
session, record the exact missing measurement or platform limitation and
carry forward one specific next action. Do not substitute speculative
code changes for missing evidence.

## 10. Current Decisions and Open Questions

  -----------------------------------------------------------------------
  Item                                Current position
  ----------------------------------- -----------------------------------
  Primary objective                   Identify and reduce the actual
                                      source of Headwaters latency

  Existing functionality              Preserve without exception unless
                                      Mario explicitly approves a change

  Completed optimization workstreams  Dashboard loading; Runtime
                                      navigation loading; request-scoped
                                      authentication/authorization lookup
                                      reuse

  Current source reference            `src(20261201-215656).zip`

  Supabase reference snapshot         `supabase(20261201-205447).zip`

  Supabase plan/region                Free, `us-west-1`

  Vercel plan                         Hobby

  Primary user population             United States

  Browser TTFB observation            Approximately 3.54 seconds on one
                                      prior Indie Ortho request

  Vercel/Supabase attribution         Not yet established through
                                      same-request correlation

  Code contribution                   Multiple credible source-level
                                      candidates; contribution not
                                      quantified

  Supabase upgrade                    Not approved

  Vercel upgrade                      Not approved

  Region changes                      Not approved

  Code changes                        Require current original file,
                                      measured rationale, and Mario's
                                      approval

  Database/schema changes             Require explicit approval

  Production deployment               Requires explicit approval
  -----------------------------------------------------------------------

## 11. Continuity Instructions

At the next work session:

1.  Use this Version 1.2 waypoint as the current
    performance-investigation checkpoint.
2.  Use the December 1 source archive as a reference snapshot, not as an
    edit source.
3.  Retain the existing Platform Decisions and Platform Backlog as the
    architectural and roadmap records.
4.  Do not create another parallel performance plan.
5.  Do not repeat the completed source inventory unless new files or
    evidence require it.
6.  Begin with request-correlated production measurement.
7.  Work one specific diagnostic or implementation item at a time.
8.  Do not ask for files already available in the current session.
9.  Request the latest complete original file only when a specific
    source edit is approved.
10. Keep the investigation focused on attribution among Headwaters code,
    Supabase, Vercel, and network/region behavior.

------------------------------------------------------------------------

## 12. Document Control

  Field            Value
  ---------------- ----------------------------------------------
  Document         Headwaters Performance Optimization Waypoint
  Version          1.2
  Effective Date   December 2, 2026
  Prepared by      Mario Bravo
  Department       Operations Project Management
  Approval         Pending
