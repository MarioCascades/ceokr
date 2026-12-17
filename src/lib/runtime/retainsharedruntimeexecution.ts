/**
 * ==========================================================
 * Headwaters Performance Platform
 * RETAIN Shared Runtime Execution Loader
 * ----------------------------------------------------------
 * Loads Runtime data for one of RETAIN's permanent shared
 * performance identities.
 *
 * This is deliberately separate from loadRuntimeExecution.
 * Shared identities are not employees, organization members,
 * or assignments, and must never enter the individual-member
 * execution path.
 *
 * History protection:
 * - Existing current-month instances may be synchronized.
 * - Existing historical instances are returned unchanged.
 * - A missing month may be initialized once from the identity's
 *   current persistent OKRs, then edited as its own snapshot.
 * ==========================================================
 */

import "server-only";

import type {
  RetainSharedPerformanceIdentityKey,
} from "@/services/retainsharedperformanceauthorization";

import {
  loadRetainSharedPerformanceIdentity,
} from "@/services/retainsharedperformanceidentityservice";

import {
  getOrCreateRetainSharedPerformanceExecutionForMonth,
} from "@/services/retainsharedperformanceexecution";

import {
  findRetainSharedPerformanceInstancesByIdentity,
} from "@/lib/repositories/retainsharedperformanceinstancerepository";

import {
  loadPublishedById,
} from "@/lib/repositories/performancesheetrepository";

import {
  findPerformanceInstanceObjectives,
} from "@/lib/repositories/performanceinstanceobjectiverepository";

import {
  findPerformanceInstanceKeyResults,
} from "@/lib/repositories/performanceinstancekeyresultrepository";

import {
  findPerformanceInstanceInitiativesByKeyResults,
} from "@/lib/repositories/performanceinstanceinitiativerepository";

import {
  findKeyResultProgressByPerformanceInstance,
} from "@/lib/repositories/keyresultprogressrepository";

import {
  buildRuntimePerformanceObjectives,
} from "@/lib/runtime/runtimeperformance";

import {
  calculateRetainSharedKeyResults,
} from "@/lib/runtime/retainsharedcalculations";

import type {
  PerformanceInstance,
} from "@/lib/domain/performanceinstance";

/* ==========================================================
   Shared Runtime Subject
========================================================== */

export interface RetainSharedRuntimeSubject {
  type: "shared_identity";
  id: string;
  identityKey: RetainSharedPerformanceIdentityKey;
  displayName: string;
}

/* ==========================================================
   Month Helpers
========================================================== */

function getCurrentPerformanceMonth(): string {
  const now = new Date();

  return `${now.getUTCFullYear().toString().padStart(4, "0")}-${(now.getUTCMonth() + 1)
    .toString()
    .padStart(2, "0")}-01`;
}

function normalizePerformanceMonth(value?: string): string {
  const input = value?.trim() || getCurrentPerformanceMonth();
  const match = /^(\d{4})-(\d{2})(?:-(\d{2}))?$/.exec(input);

  if (!match) {
    throw new Error("Performance month must use YYYY-MM or YYYY-MM-DD format.");
  }

  const year = Number(match[1]);
  const month = Number(match[2]);

  if (month < 1 || month > 12) {
    throw new Error("Performance month contains an invalid month.");
  }

  const normalized = `${year.toString().padStart(4, "0")}-${month
    .toString()
    .padStart(2, "0")}-01`;

  if (normalized > getCurrentPerformanceMonth()) {
    throw new Error("Future performance months cannot be opened.");
  }

  return normalized;
}

function getPreviousPerformanceMonth(month: string): string {
  const date = new Date(`${month}T00:00:00.000Z`);
  date.setUTCMonth(date.getUTCMonth() - 1);

  return `${date.getUTCFullYear().toString().padStart(4, "0")}-${(date.getUTCMonth() + 1)
    .toString()
    .padStart(2, "0")}-01`;
}

/* ==========================================================
   Previous Month Comparison
========================================================== */

async function loadPreviousKeyResultPerformance(
  previousInstance: PerformanceInstance | undefined
): Promise<{
  values: Record<string, string | number>;
  scores: Record<string, number>;
}> {
  if (!previousInstance) {
    return { values: {}, scores: {} };
  }

  const [keyResults, progress] = await Promise.all([
    findPerformanceInstanceKeyResults(previousInstance.id),
    findKeyResultProgressByPerformanceInstance(previousInstance.id),
  ]);

  const values: Record<string, string | number> = {};
  const scores: Record<string, number> = {};

  for (const keyResult of keyResults) {
    if (!keyResult.sourceKeyResultId) continue;

    const record = progress.find(
      (item) => item.performanceInstanceKeyResultId === keyResult.id
    );

    if (
      record &&
      record.currentValue !== undefined &&
      record.currentValue !== null &&
      record.currentValue !== ""
    ) {
      values[keyResult.sourceKeyResultId] = record.currentValue;
    }

    if (record && record.score !== undefined && record.score !== null) {
      scores[keyResult.sourceKeyResultId] = record.score;
    }
  }

  return { values, scores };
}

/* ==========================================================
   RETAIN Shared Runtime Execution Loader
========================================================== */

export async function loadRetainSharedRuntimeExecution(
  identityKey: RetainSharedPerformanceIdentityKey,
  performanceMonth?: string
) {
  // Authenticate and resolve the identity before reading any
  // identity-specific Runtime records.
  const access = await loadRetainSharedPerformanceIdentity(identityKey);
  const organizationId = access.identity.organization_id;
  const selectedMonth = normalizePerformanceMonth(performanceMonth);

  // The dedicated RETAIN service revalidates authorization and identity
  // ownership. Existing historical instances are returned unchanged;
  // only a missing month is initialized from the current identity OKRs.
  await getOrCreateRetainSharedPerformanceExecutionForMonth(
    identityKey,
    selectedMonth
  );

  const history = await findRetainSharedPerformanceInstancesByIdentity(
    organizationId,
    access.identity.id
  );

  const performanceInstance = history.find(
    (instance) => instance.performanceMonth === selectedMonth
  );

  // The selected month is created through the dedicated RETAIN
  // execution service above when it does not already exist.
  if (!performanceInstance) {
    return null;
  }

  if (
    performanceInstance.organizationId !== organizationId ||
    performanceInstance.performanceIdentityId !== access.identity.id ||
    performanceInstance.memberId ||
    performanceInstance.assignmentId
  ) {
    throw new Error("The selected Runtime instance does not belong to this RETAIN shared identity.");
  }

  const performanceSheet = await loadPublishedById(
    organizationId,
    performanceInstance.performanceSheetId
  );

  if (!performanceSheet) {
    return null;
  }

  const [objectives, keyResults, keyResultProgress] = await Promise.all([
    findPerformanceInstanceObjectives(performanceInstance.id),
    findPerformanceInstanceKeyResults(performanceInstance.id),
    findKeyResultProgressByPerformanceInstance(performanceInstance.id),
  ]);

  const initiatives = await findPerformanceInstanceInitiativesByKeyResults(
    keyResults.map((keyResult) => keyResult.id)
  );

  const runtimeObjectives = buildRuntimePerformanceObjectives(
    objectives,
    keyResults,
    initiatives
  );

  const previousMonth = getPreviousPerformanceMonth(selectedMonth);
  const previousInstance = history.find(
    (instance) => instance.performanceMonth === previousMonth
  );

  const previousPerformance = await loadPreviousKeyResultPerformance(
    previousInstance
  );

  // Build formula inputs from this RETAIN shared identity's selected-month
  // snapshot. These maps are keyed by persistent source KR ID, never by title.
  const currentValues: Record<string, string | number> = {};
  const currentTargets: Record<string, string | number> = {};
  const progressByRuntimeKeyResultId = new Map(
    keyResultProgress.map((progress) => [
      progress.performanceInstanceKeyResultId,
      progress,
    ])
  );

  for (const keyResult of keyResults) {
    const sourceKeyResultId = keyResult.sourceKeyResultId;
    if (!sourceKeyResultId) continue;

    if (
      typeof keyResult.target === "string" ||
      typeof keyResult.target === "number"
    ) {
      currentTargets[sourceKeyResultId] = keyResult.target;
    }

    const progress = progressByRuntimeKeyResultId.get(keyResult.id);
    if (
      progress &&
      (typeof progress.currentValue === "string" ||
        typeof progress.currentValue === "number")
    ) {
      currentValues[sourceKeyResultId] = progress.currentValue;
    }
  }

  // The calculation module is intentionally scoped to the RETAIN shared
  // identity resolved and authorized above. It performs no database writes.
  const calculatedKeyResults = calculateRetainSharedKeyResults({
    identityId: access.identity.id,
    performanceMonth: selectedMonth,
    currentValues,
    currentTargets,
    previousValues: previousPerformance.values,
    previousScores: previousPerformance.scores,
  });

  const subject: RetainSharedRuntimeSubject = {
    type: "shared_identity",
    id: access.identity.id,
    identityKey: access.identity.identity_key,
    displayName: access.identity.display_name,
  };

  return {
    assignment: undefined,
    subject,
    performanceSheet,
    performanceInstance,
    performanceMonths: Array.from(
      new Set(history.map((instance) => instance.performanceMonth))
    ).sort((a, b) => b.localeCompare(a)),
    keyResultProgress,
    objectives: runtimeObjectives,
    previousKeyResultValues: previousPerformance.values,
    previousKeyResultScores: previousPerformance.scores,
    calculatedKeyResults,
  };
}
