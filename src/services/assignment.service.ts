import type {
  Assignment,
} from "@/lib/domain/assignment";

import type {
  PerformanceInstance,
} from "@/lib/domain/performanceinstance";

import {
  createAssignment as createAssignmentRepository,
  loadAssignment,
  updateAssignment,
  reassignIndividualPerformanceSheet,
} from "@/lib/repositories/assignmentrepository";

import {
  findPerformanceInstanceByAssignmentAndMonth,
} from "@/lib/repositories/performanceinstancerepository";

import {
  createPerformanceExecution,
} from "@/lib/runtime/createperformanceexecution";

import {
  initializePerformanceInstance,
} from "@/lib/runtime/initializeperformanceinstance";

import {
  loadPublishedById,
} from "@/lib/repositories/performancesheetrepository";

import {
  loadOrganizationMembershipForMember,
  loadMemberOKRs,
} from "@/lib/repositories/memberokrrepository";

import {
  supabase,
} from "@/lib/supabase/client";


/* ==========================================================
   Assignment Subject Validation
========================================================== */

/**
 * Validates that the assignment subject belongs to the
 * organization represented by the assignment.
 *
 * The assignment model uses a polymorphic subjectId:
 *
 * individual   -> User
 * team         -> Team
 * department   -> Department
 * organization -> Organization
 *
 * The validation remains inside the service layer so the UI
 * cannot bypass the business rule.
 */
async function validateAssignmentSubject(
  assignment: Pick<
    Assignment,
    | "organizationId"
    | "assignmentType"
    | "subjectId"
  >
): Promise<void> {

  /* ========================================================
     Organization
  ======================================================== */

  if (
    assignment.assignmentType ===
    "organization"
  ) {
    if (
      assignment.subjectId !==
      assignment.organizationId
    ) {
      throw new Error(
        "The selected organization does not match the assignment organization."
      );
    }

    const {
      data,
      error,
    } = await supabase
      .from("organizations")
      .select("id")
      .eq(
        "id",
        assignment.subjectId
      )
      .maybeSingle();

    if (error) {
      throw new Error(
        `Failed to validate organization subject: ${error.message}`
      );
    }

    if (!data) {
      throw new Error(
        "The selected organization could not be found."
      );
    }

    return;
  }


  /* ========================================================
     Department
  ======================================================== */

  if (
    assignment.assignmentType ===
    "department"
  ) {
    const {
      data,
      error,
    } = await supabase
      .from("departments")
      .select(
        "id, organization_id"
      )
      .eq(
        "id",
        assignment.subjectId
      )
      .maybeSingle();

    if (error) {
      throw new Error(
        `Failed to validate department subject: ${error.message}`
      );
    }

    if (!data) {
      throw new Error(
        "The selected department could not be found."
      );
    }

    if (
      data.organization_id !==
      assignment.organizationId
    ) {
      throw new Error(
        "The selected department does not belong to this organization."
      );
    }

    return;
  }


  /* ========================================================
     Team
  ======================================================== */

  if (
    assignment.assignmentType ===
    "team"
  ) {
    const {
      data,
      error,
    } = await supabase
      .from("teams")
      .select(
        "id, organization_id, department_id"
      )
      .eq(
        "id",
        assignment.subjectId
      )
      .maybeSingle();

    if (error) {
      throw new Error(
        `Failed to validate team subject: ${error.message}`
      );
    }

    if (!data) {
      throw new Error(
        "The selected team could not be found."
      );
    }

    if (
      data.organization_id !==
      assignment.organizationId
    ) {
      throw new Error(
        "The selected team does not belong to this organization."
      );
    }

    /* ======================================================
       Verify Team Department
    ====================================================== */

    const {
      data: department,
      error:
        departmentError,
    } = await supabase
      .from("departments")
      .select(
        "id, organization_id"
      )
      .eq(
        "id",
        data.department_id
      )
      .maybeSingle();

    if (departmentError) {
      throw new Error(
        `Failed to validate team department: ${departmentError.message}`
      );
    }

    if (!department) {
      throw new Error(
        "The team's department could not be found."
      );
    }

    if (
      department.organization_id !==
      assignment.organizationId
    ) {
      throw new Error(
        "The team's department does not belong to this organization."
      );
    }

    return;
  }


  /* ========================================================
     Individual
  ======================================================== */

  if (
    assignment.assignmentType ===
    "individual"
  ) {
    /*
     * A User may exist globally but must have an
     * Organization Membership before they can be assigned
     * within that organization.
     */
    const {
      data: membership,
      error,
    } = await supabase
      .from("organization_memberships")
      .select(
        "id, user_id, organization_id"
      )
      .eq(
        "user_id",
        assignment.subjectId
      )
      .eq(
        "organization_id",
        assignment.organizationId
      )
      .maybeSingle();

    if (error) {
      throw new Error(
        `Failed to validate user membership: ${error.message}`
      );
    }

    if (!membership) {
      throw new Error(
        "The selected user does not belong to this organization."
      );
    }

    return;
  }


  throw new Error(
    "Invalid assignment type."
  );
}


/* ==========================================================
   Create Assignment
========================================================== */

export async function createAssignment(
  assignment: Omit<
    Assignment,
    | "id"
    | "assignedAt"
    | "activatedAt"
    | "completedAt"
  >
): Promise<Assignment> {

  /* ========================================================
     Validate Performance Sheet
  ======================================================== */

  /*
   * A Performance Sheet used by Runtime must reference an
   * exact published version.
   */
  const performanceSheet =
    await loadPublishedById(
      assignment.organizationId,
      assignment.performanceSheetId
    );

  if (!performanceSheet) {
    throw new Error(
      "The selected Performance Sheet could not be found or is not published."
    );
  }


  /* ========================================================
     Validate Assignment Subject
  ======================================================== */

  await validateAssignmentSubject(
    assignment
  );


  /* ========================================================
     Validate Assigned By User
  ======================================================== */

  const {
    data: assigningUser,
    error:
      assigningUserError,
  } = await supabase
    .from("users")
    .select(
      "id, is_active"
    )
    .eq(
      "id",
      assignment.assignedBy
    )
    .maybeSingle();

  if (assigningUserError) {
    throw new Error(
      `Failed to validate assigning user: ${assigningUserError.message}`
    );
  }

  if (!assigningUser) {
    throw new Error(
      "The assigning user could not be found."
    );
  }

  if (
    !assigningUser.is_active
  ) {
    throw new Error(
      "The assigning user is inactive."
    );
  }


  /* ========================================================
     Validate Assigning User Membership
  ======================================================== */

  const {
    data: assigningMembership,
    error:
      assigningMembershipError,
  } = await supabase
    .from("organization_memberships")
    .select(
      "id"
    )
    .eq(
      "user_id",
      assignment.assignedBy
    )
    .eq(
      "organization_id",
      assignment.organizationId
    )
    .maybeSingle();

  if (assigningMembershipError) {
    throw new Error(
      `Failed to validate assigning user membership: ${assigningMembershipError.message}`
    );
  }

  if (!assigningMembership) {
    throw new Error(
      "The assigning user does not belong to this organization."
    );
  }


  /* ========================================================
     Create Draft Assignment
  ======================================================== */

  /*
   * New assignments intentionally begin as Draft.
   *
   * Activation remains a separate lifecycle operation.
   */
  const assignmentToCreate = {
    ...assignment,

    status:
      "draft" as const,
  };

  return createAssignmentRepository(
    assignmentToCreate
  );
}


/* ==========================================================
   Activate Assignment
========================================================== */

export async function activateAssignment(
  organizationId: string,
  assignmentId: string
): Promise<Assignment> {

  const assignment =
    await loadAssignment(
      organizationId,
      assignmentId
    );

  if (!assignment) {
    throw new Error(
      "Assignment not found."
    );
  }

  if (
    assignment.status ===
    "active"
  ) {
    return assignment;
  }

  if (
    assignment.status !==
    "draft"
  ) {
    throw new Error(
      "Only draft assignments can be activated."
    );
  }


  /* ========================================================
     Verify Published Performance Sheet
  ======================================================== */

  const performanceSheet =
    await loadPublishedById(
      organizationId,
      assignment.performanceSheetId
    );

  if (!performanceSheet) {
    throw new Error(
      "The Performance Sheet assigned to this assignment is no longer published."
    );
  }


  /* ========================================================
     Revalidate Subject
  ======================================================== */

  await validateAssignmentSubject(
    assignment
  );


  /* ========================================================
     Activate
  ======================================================== */

  return updateAssignment({
    ...assignment,

    status:
      "active",

    activatedAt:
      new Date().toISOString(),
  });
}


/* ==========================================================
   Cancel Assignment
========================================================== */

export async function cancelAssignment(
  organizationId: string,
  assignmentId: string
): Promise<Assignment> {

  const assignment =
    await loadAssignment(
      organizationId,
      assignmentId
    );

  if (!assignment) {
    throw new Error(
      "Assignment not found."
    );
  }

  if (
    assignment.status ===
    "cancelled"
  ) {
    return assignment;
  }

  if (
    assignment.status ===
    "completed"
  ) {
    throw new Error(
      "Completed assignments cannot be cancelled."
    );
  }


  /*
   * Cancellation is a state change.
   *
   * The Assignment record remains intact so historical
   * relationships are preserved.
   */
  return updateAssignment({
    ...assignment,

    status:
      "cancelled",
  });
}


/* ==========================================================
   Reassign Individual Performance Sheet
   ----------------------------------------------------------
   Ends the current active individual assignment and creates
   a new active individual assignment for the same member.

   Existing Runtime Performance Instances remain attached
   to the previous Assignment.

   IMPORTANT:
   Performance Sheets are individual-member assignments only.
   This operation intentionally rejects team, department, and
   organization assignments.
========================================================== */

export async function reassignPerformanceSheet(
  organizationId: string,
  currentAssignmentId: string,
  newPerformanceSheetId: string,
  assignedBy: string
): Promise<Assignment> {

  /* ========================================================
     Load Current Assignment
  ======================================================== */

  const currentAssignment =
    await loadAssignment(
      organizationId,
      currentAssignmentId
    );

  if (!currentAssignment) {
    throw new Error(
      "Current assignment not found."
    );
  }


  /* ========================================================
     Individual Assignment Only
  ======================================================== */

  if (
    currentAssignment.assignmentType !==
    "individual"
  ) {
    throw new Error(
      "Only individual member Performance Sheet assignments can be reassigned."
    );
  }


  /* ========================================================
     Active Assignment Only
  ======================================================== */

  if (
    currentAssignment.status !==
    "active"
  ) {
    throw new Error(
      "Only active assignments can be reassigned."
    );
  }


  /* ========================================================
     Validate Current Member
  ======================================================== */

  await validateAssignmentSubject(
    currentAssignment
  );


  /* ========================================================
     Validate Replacement Performance Sheet
  ======================================================== */

  /*
   * Reassignment must point to an exact published
   * Performance Sheet version.
   */
  const replacementPerformanceSheet =
    await loadPublishedById(
      organizationId,
      newPerformanceSheetId
    );

  if (!replacementPerformanceSheet) {
    throw new Error(
      "The replacement Performance Sheet could not be found or is not published."
    );
  }


  /* ========================================================
     Prevent Same Sheet Reassignment
  ======================================================== */

  if (
    currentAssignment.performanceSheetId ===
    newPerformanceSheetId
  ) {
    throw new Error(
      "The replacement Performance Sheet is the same as the current Performance Sheet."
    );
  }


  /* ========================================================
     Validate Assigned By User
  ======================================================== */

  const {
    data: assigningUser,
    error:
      assigningUserError,
  } = await supabase
    .from("users")
    .select(
      "id, is_active"
    )
    .eq(
      "id",
      assignedBy
    )
    .maybeSingle();

  if (assigningUserError) {
    throw new Error(
      `Failed to validate assigning user: ${assigningUserError.message}`
    );
  }

  if (!assigningUser) {
    throw new Error(
      "The assigning user could not be found."
    );
  }

  if (
    !assigningUser.is_active
  ) {
    throw new Error(
      "The assigning user is inactive."
    );
  }


  /* ========================================================
     Validate Assigned By Membership
  ======================================================== */

  const {
    data: assigningMembership,
    error:
      assigningMembershipError,
  } = await supabase
    .from("organization_memberships")
    .select(
      "id"
    )
    .eq(
      "user_id",
      assignedBy
    )
    .eq(
      "organization_id",
      organizationId
    )
    .maybeSingle();

  if (assigningMembershipError) {
    throw new Error(
      `Failed to validate assigning user membership: ${assigningMembershipError.message}`
    );
  }

  if (!assigningMembership) {
    throw new Error(
      "The assigning user does not belong to this organization."
    );
  }


  /* ========================================================
     Atomic Reassignment
  ======================================================== */

  /*
   * The repository calls the database-level reassignment
   * operation so ending the old assignment and creating the
   * replacement assignment happen together.
   */
  return reassignIndividualPerformanceSheet(
    organizationId,
    currentAssignmentId,
    newPerformanceSheetId,
    assignedBy
  );
}


/* ==========================================================
   Normalize Performance Month
   ----------------------------------------------------------
   Canonical Runtime month format:
   YYYY-MM-01
========================================================== */

function normalizePerformanceMonth(
  performanceMonth: string
): string {

  const trimmed =
    performanceMonth.trim();

  if (
    !/^\d{4}-\d{2}-\d{2}$/.test(
      trimmed
    )
  ) {
    throw new Error(
      "Performance month must use YYYY-MM-DD format."
    );
  }

  const [
    year,
    month,
    day,
  ] =
    trimmed.split("-");

  const numericMonth =
    Number(month);

  const numericDay =
    Number(day);

  if (
    numericMonth < 1 ||
    numericMonth > 12
  ) {
    throw new Error(
      "Performance month contains an invalid month."
    );
  }

  if (
    numericDay < 1 ||
    numericDay > 31
  ) {
    throw new Error(
      "Performance month contains an invalid day."
    );
  }

  return `${year}-${month}-01`;
}


/* ==========================================================
   Validate Requested Performance Month
========================================================== */

function validatePerformanceMonth(
  performanceMonth: string
): string {

  const normalizedMonth =
    normalizePerformanceMonth(
      performanceMonth
    );

  const currentDate =
    new Date();

  const currentMonth =
    [
      currentDate
        .getFullYear()
        .toString()
        .padStart(4, "0"),

      (currentDate.getMonth() + 1)
        .toString()
        .padStart(2, "0"),

      "01",
    ].join("-");

  if (
    normalizedMonth >
    currentMonth
  ) {
    throw new Error(
      "Future performance months cannot be created."
    );
  }

  return normalizedMonth;
}


/* ==========================================================
   Create Or Get Performance Execution For Month
   ----------------------------------------------------------
   Monthly Runtime identity:
   one Performance Instance per Assignment per
   calendar month.
========================================================== */

export async function getOrCreatePerformanceExecutionForMonth(
  organizationId: string,
  assignmentId: string,
  performanceMonth: string
): Promise<PerformanceInstance> {

  const assignment =
    await loadAssignment(
      organizationId,
      assignmentId
    );

  if (!assignment) {
    throw new Error(
      "Assignment not found."
    );
  }

  if (
    assignment.status !==
    "active"
  ) {
    throw new Error(
      "Only active assignments can create performance executions."
    );
  }


  /* ========================================================
     Validate Requested Month
  ======================================================== */

  const normalizedMonth =
    validatePerformanceMonth(
      performanceMonth
    );


  /* ========================================================
     Load Independent Runtime Dependencies
     --------------------------------------------------------
     The published Performance Sheet, existing monthly
     Performance Instance, and (for individual assignments)
     organization membership are independent reads after the
     assignment and requested month have been validated.

     Run the reads concurrently, but evaluate their results in
     the original sequential order so existing validation and
     error precedence remain unchanged.
  ======================================================== */

  const [
    performanceSheetResult,
    membershipResult,
    existingInstanceResult,
  ] = await Promise.allSettled([
    loadPublishedById(
      organizationId,
      assignment.performanceSheetId
    ),
    assignment.assignmentType === "individual"
      ? loadOrganizationMembershipForMember(
          organizationId,
          assignment.subjectId
        )
      : Promise.resolve(null),
    findPerformanceInstanceByAssignmentAndMonth(
      organizationId,
      assignment.id,
      normalizedMonth
    ),
  ]);

  if (performanceSheetResult.status === "rejected") {
    throw performanceSheetResult.reason;
  }

  const performanceSheet = performanceSheetResult.value;

  if (!performanceSheet) {
    throw new Error(
      "The Performance Sheet assigned to this assignment could not be found."
    );
  }


  /* ========================================================
     Resolve Member OKRs
     --------------------------------------------------------
     Assignment remains a compatibility bridge for the current
     Runtime database schema, but it is no longer the source of
     employee Objectives, Key Results, or Initiatives.

     The authoritative source is Organization Membership ->
     Member OKRs. The monthly Runtime snapshot is initialized
     from that source.
  ======================================================== */

  let memberObjectives:
    Awaited<
      ReturnType<typeof loadMemberOKRs>
    > | null = null;

  if (assignment.assignmentType === "individual") {
    if (membershipResult.status === "rejected") {
      throw membershipResult.reason;
    }

    const membership = membershipResult.value;

    if (!membership) {
      throw new Error(
        "The assigned member does not have an active organization membership."
      );
    }

    memberObjectives =
      await loadMemberOKRs(
        organizationId,
        membership.id
      );
  }

  // The existing-instance lookup originally followed Member OKR
  // loading. Evaluate its error only now to preserve that precedence.
  if (existingInstanceResult.status === "rejected") {
    throw existingInstanceResult.reason;
  }

  const existingInstance = existingInstanceResult.value;

  /* ========================================================
     Build Runtime Source Document
     --------------------------------------------------------
     The Builder supplies presentation configuration. Member
     OKRs supply employee-specific performance content.

     This adapter lets the existing Runtime snapshot engine
     consume the new Member OKR source without creating a second
     Runtime persistence model during migration.
  ======================================================== */

  const runtimeSourceDocument =
    memberObjectives === null
      ? performanceSheet.document
      : {
          ...performanceSheet.document,

          objectives: memberObjectives.map(
            (objective) => ({
              id: objective.id,

              title: objective.title,

              description:
                objective.description ??
                "",

              weight:
                objective.weight ??
                0,

              keyResults: objective.keyResults.map(
                (keyResult) => ({
                  id: keyResult.id,

                  title: keyResult.title,

                  target:
                    keyResult.target === null ||
                    keyResult.target === undefined
                      ? ""
                      : String(keyResult.target),

                  current:
                    keyResult.currentValue === null ||
                    keyResult.currentValue === undefined
                      ? ""
                      : String(keyResult.currentValue),

                  score: "",

                  weight:
                    keyResult.weight ??
                    0,

                  measurementType:
                    keyResult.measurementType,

                  scoringMethod:
                    keyResult.scoringMethod ===
                    "display_only"
                      ? undefined
                      : keyResult.scoringMethod,

                  initiatives:
                    keyResult.initiatives.map(
                      (initiative) => ({
                        id: initiative.id,
                        text: initiative.text,
                      })
                    ),
                })
              ),
            })
          ),
        };


  if (existingInstance) {

    /*
     * Initialization is idempotent.
     *
     * Existing Runtime progress is never overwritten.
     */
    await initializePerformanceInstance(
      existingInstance,
      runtimeSourceDocument
    );

    return existingInstance;
  }


  /* ========================================================
     Create Requested Monthly Instance
  ======================================================== */

  const performanceInstance =
    await createPerformanceExecution(
      {
        organizationId,

        assignmentId:
          assignment.id,

        performanceSheetId:
          performanceSheet.id,

        performanceMonth:
          normalizedMonth,

        overallScore:
          0,

        progress:
          0,

        status:
          "in_progress",

        employeeComments:
          undefined,

        managerComments:
          undefined,

        startedAt:
          new Date().toISOString(),

        submittedAt:
          undefined,

        approvedAt:
          undefined,

        completedAt:
          undefined,
      },

      runtimeSourceDocument
    );

  return performanceInstance;
}


/* ==========================================================
   Create Performance Execution From Assignment
   ----------------------------------------------------------
   Convenience wrapper for the current calendar month.
========================================================== */

export async function createPerformanceExecutionFromAssignment(
  organizationId: string,
  assignmentId: string
): Promise<PerformanceInstance> {

  const now =
    new Date();

  const performanceMonth =
    [
      now.getFullYear()
        .toString()
        .padStart(4, "0"),

      (now.getMonth() + 1)
        .toString()
        .padStart(2, "0"),

      "01",
    ].join("-");

  return getOrCreatePerformanceExecutionForMonth(
    organizationId,
    assignmentId,
    performanceMonth
  );
}