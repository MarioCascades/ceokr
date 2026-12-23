import {
  findAssignmentsByOrganization,
} from "@/lib/repositories/assignmentrepository";

import {
  findPerformanceInstancesByOrganization,
} from "@/lib/repositories/performanceinstancerepository";

import {
  findPublishedPerformanceSheetsByOrganization,
} from "@/lib/repositories/performancesheetrepository";

import {
  findKeyResultProgressByPerformanceInstances,
} from "@/lib/repositories/keyresultprogressrepository";

import {
  findPerformanceInstanceObjectivesByPerformanceInstances,
} from "@/lib/repositories/performanceinstanceobjectiverepository";

import {
  findPerformanceInstanceKeyResultsByPerformanceInstances,
} from "@/lib/repositories/performanceinstancekeyresultrepository";

import {
  loadMemberOKRsForMemberships,
} from "@/lib/repositories/memberokrrepository";

import type {
  UserManagementRecord,
} from "@/lib/types/domain/usermanagement";

import type {
  Assignment,
} from "@/lib/domain/assignment";

import type {
  PerformanceInstance,
} from "@/lib/domain/performanceinstance";

import {
  calculateRuntimeKeyResultScore,
} from "@/lib/runtime/keyresultscoring";

const RETAIN_ORGANIZATION_ID = "9e8ff22d-8d6e-4c2d-9b88-b4bd56fe29ac";

export interface DashboardRetainSharedIdentity {
  id: string;
  identityKey: "sales" | "client_success" | "patient_success" | "social_media";
  displayName: string;
}

/* ==========================================================
   Dashboard Types
========================================================== */

export interface DashboardStatusCount {
  status: string;
  count: number;
}

export interface DashboardScoreBucket {
  label: string;
  count: number;
}

export interface DashboardPerformanceRow {
  id: string;
  performanceSheetName: string;
  performanceSheetVersion: number;
  assignmentType: Assignment["assignmentType"] | "unknown";
  score: number;
  progress: number;
  status: PerformanceInstance["status"];
  createdAt: string;
}

export type DashboardKeyResultUpdateState =
  | "never_updated"
  | "not_updated_this_week";

export interface DashboardKeyResultRow {
  id: string;
  memberId: string;
  memberName: string;
  objectiveId: string;
  objectiveTitle: string;
  keyResultId: string;
  sourceKeyResultId?: string;
  keyResultTitle: string;
  currentValue: number | string | null;
  target: number | string | null;
  measurementType?: "percentage" | "numeric" | "financial";
  score: number | null;
  performanceMonth: string;
  valueUpdatedAt: string | null;
  updateState?: DashboardKeyResultUpdateState;
  href: string;
}

export interface DashboardData {
  totalAssignments: number;
  activeAssignments: number;
  completedAssignments: number;

  totalPerformanceInstances: number;
  activePerformanceInstances: number;
  completedPerformanceInstances: number;

  averageScore: number;
  averageProgress: number;

  statusCounts: DashboardStatusCount[];
  scoreBuckets: DashboardScoreBucket[];

  performanceRows: DashboardPerformanceRow[];

  offTrackKeyResults: DashboardKeyResultRow[];
  notUpdatedKeyResults: DashboardKeyResultRow[];
  organizationTimeZone: string;
}

/* ==========================================================
   Helpers
========================================================== */

function round(value: number): number {
  return Math.round(value * 10) / 10;
}

function getScoreBucket(
  score: number
): string {
  if (score < 25) {
    return "0–24%";
  }

  if (score < 50) {
    return "25–49%";
  }

  if (score < 75) {
    return "50–74%";
  }

  if (score < 100) {
    return "75–99%";
  }

  return "100%";
}

/* ==========================================================
   Key Result Report Helpers
========================================================== */

function normalizePerformanceMonth(value: string): string {
  return value.slice(0, 7);
}

function hasActualValue(value: unknown): value is number | string {
  if (typeof value === "number") {
    return Number.isFinite(value);
  }

  return typeof value === "string" && value.trim().length > 0;
}

function toDisplayValue(value: unknown): number | string | null {
  return typeof value === "number" || typeof value === "string"
    ? value
    : null;
}

function getZonedParts(
  date: Date,
  timeZone: string
): { year: number; month: number; day: number; hour: number; minute: number; second: number } {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  }).formatToParts(date);

  const read = (type: string) =>
    Number(parts.find((part) => part.type === type)?.value ?? 0);

  return {
    year: read("year"),
    month: read("month"),
    day: read("day"),
    hour: read("hour"),
    minute: read("minute"),
    second: read("second"),
  };
}

function localMidnightToUtc(
  year: number,
  month: number,
  day: number,
  timeZone: string
): Date {
  const desiredUtc = Date.UTC(year, month - 1, day, 0, 0, 0);
  let candidate = desiredUtc;

  for (let attempt = 0; attempt < 3; attempt += 1) {
    const local = getZonedParts(new Date(candidate), timeZone);
    const representedUtc = Date.UTC(
      local.year, local.month - 1, local.day,
      local.hour, local.minute, local.second
    );
    candidate += desiredUtc - representedUtc;
  }

  return new Date(candidate);
}

function getOrganizationWeekWindow(timeZone: string): { start: Date; end: Date } {
  let safeTimeZone = timeZone || "UTC";
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: safeTimeZone });
  } catch {
    safeTimeZone = "UTC";
  }

  const now = new Date();
  const local = getZonedParts(now, safeTimeZone);
  const localDate = new Date(Date.UTC(local.year, local.month - 1, local.day));
  const daysSinceMonday = (localDate.getUTCDay() + 6) % 7;

  // Rolling reporting window: previous Monday at local midnight through
  // the current moment. Updates made during the previous or current week
  // therefore remove the Key Result from the not-updated report.
  localDate.setUTCDate(localDate.getUTCDate() - daysSinceMonday - 7);

  return {
    start: localMidnightToUtc(
      localDate.getUTCFullYear(),
      localDate.getUTCMonth() + 1,
      localDate.getUTCDate(),
      safeTimeZone
    ),
    end: now,
  };
}

function memberDisplayName(member: UserManagementRecord): string {
  const user = member.user;
  const fullName = [user.first_name, user.last_name]
    .filter((value) => typeof value === "string" && value.trim())
    .join(" ");

  return user.display_name?.trim() || fullName || user.email;
}

function buildMemberRuntimeHref(
  organizationId: string,
  memberId: string,
  performanceMonth: string,
  keyResultId: string,
  isSourceKeyResult = false
): string {
  const query = new URLSearchParams({
    organizationId,
    subjectId: memberId,
    performanceMonth,
  });

  const anchorPrefix = isSourceKeyResult
    ? "source-key-result-"
    : "key-result-";

  return `/runtime?${query.toString()}#${anchorPrefix}${keyResultId}`;
}

/* ==========================================================
   Load Dashboard
========================================================== */

export async function loadDashboard(
  organizationId: string,
  // Keep the original one-argument API working for the separate Admin
  // Dashboard, which only consumes the existing assignment/performance
  // summary metrics. The Runtime Dashboard supplies all four arguments
  // to enable the organization-wide Key Result reports.
  performanceMonth: string = new Date().toISOString().slice(0, 7),
  organizationTimeZone: string = "UTC",
  organizationMembers: UserManagementRecord[] = [],
  retainSharedIdentities: DashboardRetainSharedIdentity[] = []
): Promise<DashboardData> {
  const [
    assignments,
    performanceInstances,
    performanceSheets,
  ] = await Promise.all([
    findAssignmentsByOrganization(
      organizationId
    ),

    findPerformanceInstancesByOrganization(
      organizationId
    ),

    findPublishedPerformanceSheetsByOrganization(
      organizationId
    ),
  ]);

  /* ========================================================
     Assignment Metrics
  ======================================================== */

  const totalAssignments =
    assignments.length;

  const activeAssignments =
    assignments.filter(
      (assignment) =>
        assignment.status === "active"
    ).length;

  const completedAssignments =
    assignments.filter(
      (assignment) =>
        assignment.status === "completed"
    ).length;

  /* ========================================================
     Performance Instance Metrics
  ======================================================== */

  const totalPerformanceInstances =
    performanceInstances.length;

  const activePerformanceInstances =
    performanceInstances.filter(
      (instance) =>
        instance.status === "in_progress"
    ).length;

  const completedPerformanceInstances =
    performanceInstances.filter(
      (instance) =>
        instance.status === "completed"
    ).length;

  const averageScore =
    totalPerformanceInstances === 0
      ? 0
      : round(
          performanceInstances.reduce(
            (total, instance) =>
              total + instance.overallScore,
            0
          ) /
            totalPerformanceInstances
        );

  const averageProgress =
    totalPerformanceInstances === 0
      ? 0
      : round(
          performanceInstances.reduce(
            (total, instance) =>
              total + instance.progress,
            0
          ) /
            totalPerformanceInstances
        );

  /* ========================================================
     Status Distribution
  ======================================================== */

  const statusOrder:
    PerformanceInstance["status"][] = [
    "not_started",
    "in_progress",
    "submitted",
    "approved",
    "completed",
  ];

  const statusCounts =
    statusOrder.map(
      (status) => ({
        status,
        count:
          performanceInstances.filter(
            (instance) =>
              instance.status === status
          ).length,
      })
    );

  /* ========================================================
     Score Distribution
  ======================================================== */

  const scoreBucketOrder = [
    "0–24%",
    "25–49%",
    "50–74%",
    "75–99%",
    "100%",
  ];

  const scoreBuckets =
    scoreBucketOrder.map(
      (label) => ({
        label,
        count:
          performanceInstances.filter(
            (instance) =>
              getScoreBucket(
                instance.overallScore
              ) === label
          ).length,
      })
    );

  /* ========================================================
     Lookup Maps
  ======================================================== */

  const assignmentMap =
    new Map(
      assignments.map(
        (assignment) => [
          assignment.id,
          assignment,
        ]
      )
    );

  const performanceSheetMap =
    new Map(
      performanceSheets.map(
        (sheet) => [
          sheet.id,
          sheet,
        ]
      )
    );

  /* ========================================================
     Performance Rows
  ======================================================== */

  const performanceRows =
    performanceInstances.map(
      (instance) => {
        const assignment =
          instance.assignmentId
            ? assignmentMap.get(
                instance.assignmentId
              )
            : undefined;

        const performanceSheet =
          performanceSheetMap.get(
            instance.performanceSheetId
          );

        return {
          id: instance.id,

          performanceSheetName:
            performanceSheet?.name ??
            "Unknown Performance Sheet",

          performanceSheetVersion:
            performanceSheet?.version ??
            0,

          assignmentType:
            assignment?.assignmentType ??
            ("unknown" as const),

          score:
            instance.overallScore,

          progress:
            instance.progress,

          status:
            instance.status,

          createdAt:
            instance.createdAt,
        };
      }
    );

  performanceRows.sort(
    (a, b) =>
      new Date(
        b.createdAt
      ).getTime() -
      new Date(
        a.createdAt
      ).getTime()
  );

  /* ========================================================
     Organization Key Result Reports
  ======================================================== */

  // The dashboard is an organization-wide report. Include every active
  // organization member with a membership, regardless of whether their
  // individual Runtime tab is currently enabled.
  const reportMembers = organizationMembers.filter(
    (member) =>
      member.user.is_active !== false &&
      Boolean(member.membership)
  );

  const reportMemberMap = new Map(
    reportMembers.map((member) => [member.user.id, member])
  );

  const normalizedMonth = normalizePerformanceMonth(performanceMonth);

  // RETAIN shared identity instances are already organization-scoped by
  // findPerformanceInstancesByOrganization. Identity labels and route keys
  // are supplied by the authenticated Runtime Server Component so this
  // service remains safe to import from the client-side Admin Dashboard.
  const currentMonthInstances = performanceInstances.filter(
    (instance) =>
      normalizePerformanceMonth(instance.performanceMonth) === normalizedMonth
  );

  const instanceMemberId = (instance: PerformanceInstance): string | null => {
    if (instance.memberId) {
      return instance.memberId;
    }

    if (!instance.assignmentId) {
      return null;
    }

    const assignment = assignmentMap.get(instance.assignmentId);
    return assignment?.assignmentType === "individual"
      ? assignment.subjectId
      : null;
  };

  const memberInstances = currentMonthInstances.filter((instance) =>
    Boolean(instanceMemberId(instance) && reportMemberMap.has(instanceMemberId(instance)!))
  );

  const retainSharedInstances =
    organizationId === RETAIN_ORGANIZATION_ID
      ? currentMonthInstances.filter(
          (instance) =>
            Boolean(
              instance.performanceIdentityId &&
              !instance.memberId &&
              !instance.assignmentId
            )
        )
      : [];

  const reportInstances = [...memberInstances, ...retainSharedInstances];
  const currentInstanceIds = reportInstances.map((instance) => instance.id);

  const [snapshotObjectives, snapshotKeyResults, progressRecords] =
    await Promise.all([
      findPerformanceInstanceObjectivesByPerformanceInstances(currentInstanceIds),
      findPerformanceInstanceKeyResultsByPerformanceInstances(currentInstanceIds),
      findKeyResultProgressByPerformanceInstances(currentInstanceIds),
    ]);

  const objectiveMap = new Map(
    snapshotObjectives.map((objective) => [objective.id, objective])
  );
  const instanceMap = new Map(
    reportInstances.map((instance) => [instance.id, instance])
  );
  const progressMap = new Map(
    progressRecords.map((progress) => [progress.performanceInstanceKeyResultId, progress])
  );

  let safeOrganizationTimeZone = organizationTimeZone || "UTC";
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: safeOrganizationTimeZone });
  } catch {
    safeOrganizationTimeZone = "UTC";
  }

  const weekWindow = getOrganizationWeekWindow(safeOrganizationTimeZone);
  const offTrackKeyResults: DashboardKeyResultRow[] = [];
  const notUpdatedKeyResults: DashboardKeyResultRow[] = [];

  for (const keyResult of snapshotKeyResults) {
    const instance = instanceMap.get(keyResult.performanceInstanceId);
    if (!instance) continue;

    const memberId = instanceMemberId(instance);
    const isRetainSharedInstance =
      organizationId === RETAIN_ORGANIZATION_ID &&
      Boolean(instance.performanceIdentityId) &&
      !instance.memberId &&
      !instance.assignmentId;
    const member = memberId ? reportMemberMap.get(memberId) : undefined;
    if (!member && !isRetainSharedInstance) continue;

    const objective = objectiveMap.get(keyResult.performanceInstanceObjectiveId);
    if (!objective) continue;

    const progress = progressMap.get(keyResult.id);
    const currentValue = progress ? toDisplayValue(progress.currentValue) : null;
    const targetValue = toDisplayValue(keyResult.target);
    const valueUpdatedAt = progress?.valueUpdatedAt ?? null;
    const actualExists = hasActualValue(currentValue);
    const calculatedDashboardScore =
      keyResult.scoringMethod !== "display_only" &&
      actualExists &&
      (typeof currentValue === "number" || typeof currentValue === "string") &&
      (typeof targetValue === "number" || typeof targetValue === "string")
        ? calculateRuntimeKeyResultScore(
            currentValue,
            targetValue,
            keyResult.scoringMethod,
            instance.performanceMonth,
            keyResult.scoringDirection
          )
        : null;
    const sharedIdentity = isRetainSharedInstance
      ? retainSharedIdentities.find(
          (identity) => identity.id === instance.performanceIdentityId
        )
      : undefined;

    // Do not guess a shared identity from a Performance Sheet title. If the
    // canonical identity context is unavailable, skip the shared row rather
    // than mislabeling it as Sales or linking it to the wrong Runtime page.
    if (isRetainSharedInstance && !sharedIdentity) continue;
    const href = sharedIdentity
      ? `/runtime?${new URLSearchParams({
          organizationId,
          sharedIdentityKey: sharedIdentity.identityKey,
          performanceMonth: instance.performanceMonth,
        }).toString()}#key-result-${keyResult.id}`
      : buildMemberRuntimeHref(
          organizationId, memberId!, instance.performanceMonth, keyResult.id
        );

    const row: DashboardKeyResultRow = {
      id: keyResult.id,
      memberId: memberId ?? sharedIdentity!.id,
      memberName: sharedIdentity?.displayName ?? memberDisplayName(member!),
      objectiveId: objective.id,
      objectiveTitle: objective.title,
      keyResultId: keyResult.id,
      sourceKeyResultId: keyResult.sourceKeyResultId,
      keyResultTitle: keyResult.title,
      currentValue,
      target: targetValue,
      measurementType: keyResult.measurementType,
      score: calculatedDashboardScore,
      performanceMonth: instance.performanceMonth,
      valueUpdatedAt,
      href,
    };

    if (
      keyResult.scoringMethod !== "display_only" &&
      actualExists &&
      typeof calculatedDashboardScore === "number" &&
      Number.isFinite(calculatedDashboardScore) &&
      calculatedDashboardScore < 100
    ) {
      offTrackKeyResults.push(row);
    }

    let updateState: DashboardKeyResultRow["updateState"];
    if (!progress) {
      updateState = "never_updated";
    } else if (!valueUpdatedAt) {
      // Existing progress rows without the dedicated timestamp predate
      // reliable tracking. Their update history is unknown, so they must
      // not be counted as needing review.
      continue;
    } else {
      // The timestamp is authoritative even if the current value was later
      // cleared; clearing a value does not erase its last known update time.
      const updatedAt = new Date(valueUpdatedAt);
      updateState =
        Number.isFinite(updatedAt.getTime()) &&
        updatedAt >= weekWindow.start &&
        updatedAt <= weekWindow.end
          ? undefined
          : "not_updated_this_week";
    }

    if (updateState) {
      notUpdatedKeyResults.push({ ...row, updateState });
    }
  }

  /*
   * Load persistent Member OKR definitions for every active member.
   * This supplements Runtime snapshots so the weekly report includes
   * active KRs added after a snapshot was initialized, as well as members
   * who have no current-month Runtime instance. This is read-only and
   * never creates a Runtime instance.
   */
  const allMembershipIds = reportMembers
    .map((member) => member.membership?.id)
    .filter((id): id is string => Boolean(id));

  const memberObjectivesByMembership =
    await loadMemberOKRsForMemberships(
      organizationId,
      allMembershipIds
    );

  const snapshotSourceKeyResults = new Set(
    snapshotKeyResults
      .filter((keyResult) => Boolean(keyResult.sourceKeyResultId))
      .map((keyResult) => {
        const instance = instanceMap.get(keyResult.performanceInstanceId);
        const memberId = instance ? instanceMemberId(instance) : null;
        return memberId && keyResult.sourceKeyResultId
          ? `${memberId}:${keyResult.sourceKeyResultId}`
          : "";
      })
      .filter(Boolean)
  );

  for (const member of reportMembers) {
    const membershipId = member.membership?.id;
    if (!membershipId) continue;

    const objectives = memberObjectivesByMembership.get(membershipId) ?? [];
    for (const objective of objectives) {
      if (objective.isHidden) continue;

      for (const keyResult of objective.keyResults) {
        if (keyResult.isHidden || keyResult.status !== "active") continue;

        const sourceKey = `${member.user.id}:${keyResult.id}`;
        if (snapshotSourceKeyResults.has(sourceKey)) continue;

        notUpdatedKeyResults.push({
          id: keyResult.id,
          memberId: member.user.id,
          memberName: memberDisplayName(member),
          objectiveId: objective.id,
          objectiveTitle: objective.title,
          keyResultId: keyResult.id,
          sourceKeyResultId: keyResult.id,
          keyResultTitle: keyResult.title,
          currentValue: null,
          target: toDisplayValue(keyResult.target),
          score: null,
          performanceMonth,
          valueUpdatedAt: null,
          updateState: "never_updated",
          href: buildMemberRuntimeHref(
            organizationId, member.user.id, performanceMonth, keyResult.id, true
          ),
        });
      }
    }
  }

  offTrackKeyResults.sort((a, b) => (a.score ?? 0) - (b.score ?? 0));
  notUpdatedKeyResults.sort((a, b) => {
    const stateOrder = {
      never_updated: 0,
      not_updated_this_week: 1,
    };
    return (stateOrder[a.updateState ?? "not_updated_this_week"] ?? 2) -
      (stateOrder[b.updateState ?? "not_updated_this_week"] ?? 2) ||
      a.memberName.localeCompare(b.memberName);
  });

  return {
    totalAssignments,

    activeAssignments,

    completedAssignments,

    totalPerformanceInstances,

    activePerformanceInstances,

    completedPerformanceInstances,

    averageScore,

    averageProgress,

    statusCounts,

    scoreBuckets,

    performanceRows,

    offTrackKeyResults,
    notUpdatedKeyResults,
    organizationTimeZone: safeOrganizationTimeZone,
  };
}