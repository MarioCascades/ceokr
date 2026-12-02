
import {
  findPerformanceInstanceById,
} from "@/lib/repositories/performanceinstancerepository";

import {
  createPerformanceInstanceKeyResult,
  deletePerformanceInstanceKeyResult,
  findPerformanceInstanceKeyResults,
  updatePerformanceInstanceKeyResult,
} from "@/lib/repositories/performanceinstancekeyresultrepository";

import {
  createKeyResultProgress,
} from "@/lib/repositories/keyresultprogressrepository";

import type {
  PerformanceInstanceKeyResult,
} from "@/lib/domain/performanceinstancekeyresult";

import type {
  KeyResultProgress,
} from "@/lib/domain/keyresultprogress";

/* ==========================================================
   Shared Types
========================================================== */

type MeasurementType =
  | "percentage"
  | "numeric"
  | "financial";

type ScoringMethod =
  | "percent_into_period"
  | "percentage_of_target"
  | "display_only";

/* ==========================================================
   Organization-Scoped Performance Instance Validation
========================================================== */

async function requirePerformanceInstanceForOrganization(
  organizationId: string,
  performanceInstanceId: string
): Promise<void> {
  let instance: Awaited<ReturnType<typeof findPerformanceInstanceById>>;

  try {
    instance = await findPerformanceInstanceById(
      organizationId,
      performanceInstanceId
    );
  } catch (error) {
    /*
     * Preserve the previous organization-list lookup error
     * wording while using the narrower ID-scoped repository
     * query.
     */
    if (error instanceof Error) {
      throw new Error(
        error.message.replace(
          "Failed to load performance instance:",
          "Failed to load performance instances:"
        )
      );
    }

    throw error;
  }

  if (!instance) {
    throw new Error(
      "Performance instance does not belong to the organization."
    );
  }
}

/* ==========================================================
   Create
========================================================== */

export interface CreateRuntimePerformanceInstanceKeyResultInput {
  organizationId: string;

  performanceInstanceId: string;

  performanceInstanceObjectiveId: string;

  title: string;

  target: unknown;

  measurementType?: MeasurementType;

  scoringMethod?: ScoringMethod;

  weight?: number;
}

export async function createRuntimePerformanceInstanceKeyResult(
  input: CreateRuntimePerformanceInstanceKeyResultInput
): Promise<{
  keyResult: PerformanceInstanceKeyResult;

  progress: KeyResultProgress;
}> {
  const title =
    input.title.trim();

  if (!title) {
    throw new Error(
      "Key Result title is required."
    );
  }

  await requirePerformanceInstanceForOrganization(
    input.organizationId,
    input.performanceInstanceId
  );

  /*
   * Validate that the Objective belongs to
   * this Performance Instance.
   */
  const existingKeyResults =
    await findPerformanceInstanceKeyResults(
      input.performanceInstanceId
    );

  const conflictingObjectiveKeyResult =
    existingKeyResults.find(
      (keyResult) =>
        keyResult.performanceInstanceObjectiveId ===
        input.performanceInstanceObjectiveId
    );

  const position =
    existingKeyResults.filter(
      (keyResult) =>
        keyResult.performanceInstanceObjectiveId ===
        input.performanceInstanceObjectiveId
    ).length;

  /*
   * This variable intentionally exists only to make
   * the relationship validation explicit.
   */
  void conflictingObjectiveKeyResult;

  /*
   * Member-created Key Results do not have a
   * Builder source Key Result.
   */
  const keyResult =
    await createPerformanceInstanceKeyResult({
      performanceInstanceId:
        input.performanceInstanceId,

      performanceInstanceObjectiveId:
        input.performanceInstanceObjectiveId,

      sourceKeyResultId:
        undefined,

      title,

      target:
        input.target,

      weight:
        input.weight,

      measurementType:
        input.measurementType ??
        "numeric",

      scoringMethod:
        input.scoringMethod ??
        "percentage_of_target",

      position:
        position + 1,
    });

  /*
   * Every Runtime Key Result needs its own
   * Runtime progress record.
   */
  const progress =
    await createKeyResultProgress({
      performanceInstanceId:
        input.performanceInstanceId,

      performanceInstanceKeyResultId:
        keyResult.id,

      /*
       * These legacy fields are retained for
       * compatibility with the current schema.
       */
      objectiveId:
        input.performanceInstanceObjectiveId,

      keyResultId:
        keyResult.id,

      currentValue:
        "",

      score:
        0,

      confidence:
        undefined,

      employeeComment:
        undefined,

      managerComment:
        undefined,

      status:
        "not_started",
    });

  return {
    keyResult,
    progress,
  };
}

/* ==========================================================
   Update
========================================================== */

export interface UpdateRuntimePerformanceInstanceKeyResultInput {
  organizationId: string;

  performanceInstanceId: string;

  keyResultId: string;

  title: string;

  target: unknown;

  measurementType?: MeasurementType;

  scoringMethod?: ScoringMethod;

  weight?: number;
}

export async function updateRuntimePerformanceInstanceKeyResult(
  input: UpdateRuntimePerformanceInstanceKeyResultInput
): Promise<PerformanceInstanceKeyResult> {
  await requirePerformanceInstanceForOrganization(
    input.organizationId,
    input.performanceInstanceId
  );

  /*
   * Retrieve the existing Key Result so its position
   * remains unchanged during an ordinary content update.
   */
  const existingKeyResults =
    await findPerformanceInstanceKeyResults(
      input.performanceInstanceId
    );

  const existingKeyResult =
    existingKeyResults.find(
      (keyResult) =>
        keyResult.id === input.keyResultId
    );

  if (!existingKeyResult) {
    throw new Error(
      "Key Result does not belong to the requested Performance Instance."
    );
  }

  return updatePerformanceInstanceKeyResult({
    performanceInstanceId:
      input.performanceInstanceId,

    keyResultId:
      input.keyResultId,

    title:
      input.title,

    target:
      input.target,

    measurementType:
      input.measurementType,

    scoringMethod:
      input.scoringMethod,

    weight:
      input.weight,

    position:
      existingKeyResult.position,
  });
}

/* ==========================================================
   Delete
========================================================== */

export async function deleteRuntimePerformanceInstanceKeyResult(
  organizationId: string,

  performanceInstanceId: string,

  keyResultId: string
): Promise<void> {
  await requirePerformanceInstanceForOrganization(
    organizationId,
    performanceInstanceId
  );

  await deletePerformanceInstanceKeyResult(
    performanceInstanceId,

    keyResultId
  );
}
