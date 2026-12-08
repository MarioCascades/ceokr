import type { Assignment } from "./assignment";
import type { PerformanceSheet } from "./performancesheet";

/* ==========================================================
   Performance Instance Status
========================================================== */

export type PerformanceInstanceStatus =
  | "not_started"
  | "in_progress"
  | "submitted"
  | "approved"
  | "completed";

/* ==========================================================
   Performance Instance
========================================================== */

export interface PerformanceInstance {
  /**
   * Unique identifier.
   */
  id: string;

  /**
   * Owning organization.
   */
  organizationId: string;

  /**
   * Assignment being executed.
   */
  assignmentId?: Assignment["id"];

  /**
   * Exact published Performance Sheet version
   * being executed.
   */
  performanceSheetId: PerformanceSheet["id"];

  /** Direct member identity for the migrated Runtime model. */
  memberId?: string;

  /**
   * Shared non-login performance identity.
   *
   * This is mutually exclusive with assignmentId and memberId
   * for shared identity executions. Existing member and legacy
   * assignment executions leave this field undefined.
   */
  performanceIdentityId?: string;

  /**
   * Calendar month represented by this
   * Performance Instance.
   *
   * Stored as the first day of the month.
   *
   * Examples:
   * 2026-09-01
   * 2026-10-01
   */
  performanceMonth: string;

  /**
   * Overall weighted performance score.
   *
   * Range:
   * 0 - 100
   */
  overallScore: number;

  /**
   * Overall completion percentage.
   *
   * Range:
   * 0 - 100
   */
  progress: number;

  /**
   * Performance lifecycle status.
   */
  status: PerformanceInstanceStatus;

  /**
   * Comments entered by the employee/member.
   */
  employeeComments?: string;

  /**
   * Comments entered by the manager.
   */
  managerComments?: string;

  /**
   * Date/time the instance was created.
   */
  createdAt: string;

  /**
   * Date/time the instance was last updated.
   */
  updatedAt: string;

  /**
   * Date/time performance work began.
   */
  startedAt?: string;

  /**
   * Date/time the instance was submitted.
   */
  submittedAt?: string;

  /**
   * Date/time the instance was approved.
   */
  approvedAt?: string;

  /**
   * Date/time the instance was completed.
   */
  completedAt?: string;
}
