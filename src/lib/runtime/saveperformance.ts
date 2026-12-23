
import type {
  PerformanceInstance,
} from "@/lib/domain/performanceinstance";

import type {
  KeyResultProgress,
} from "@/lib/domain/keyresultprogress";

import {
  findPerformanceInstanceById,
  updatePerformanceInstance,
} from "@/lib/repositories/performanceinstancerepository";

import {
  findPerformanceInstanceKeyResults,
  updatePerformanceInstanceKeyResult,
} from "@/lib/repositories/performanceinstancekeyresultrepository";

import {
  findKeyResultProgressByPerformanceInstance,
  updateKeyResultProgress,
} from "@/lib/repositories/keyresultprogressrepository";


/* ==========================================================
   Runtime Performance Sheet Draft
========================================================== */


function normalizeActualValue(value: number | string): string {
  const text = String(value).trim();
  if (!text) return "";

  const numericText = text
    .replace(/^\$/, "")
    .replace(/,/g, "")
    .replace(/%$/, "")
    .trim();
  const numeric = Number(numericText);

  return Number.isFinite(numeric) ? `number:${numeric}` : `text:${text}`;
}

function actualValueChanged(
  previousValue: number | string,
  nextValue: number | string
): boolean {
  return normalizeActualValue(previousValue) !== normalizeActualValue(nextValue);
}

export interface SaveRuntimePerformanceKeyResultInput {
  /*
   * This value is retained in the Runtime draft contract
   * for compatibility with the existing UI.
   *
   * Runtime persistence does NOT use this field as the
   * authoritative relationship.
   *
   * The authoritative Runtime Key Result is resolved through:
   *
   *   progressId
   *     -> KeyResultProgress
   *     -> performanceInstanceKeyResultId
   */
  keyResultId: string;

  progressId: string;

  target: unknown;

  currentValue: number | string;

  score: number | null;

  employeeComment?: string;

  managerComment?: string;
}


const KR_ORGANIZATION_ID = "717ac467-67e6-40e6-b6e8-16da9c3270c6";
const KR_MEMBER_ID = "4301a17b-7723-45be-b312-d3dd047a0b89";
const KR_PERFORMANCE_MONTH = "2026-12-01";
const KR_NUMERATOR_TITLE = "# of Patients Past ECD (Kirkland)";
const KR_DENOMINATOR_TITLE = "Total Number of Active Patients (Kirkland)";

function toFiniteActual(value: number | string): number | null {
  if (typeof value === "number") return Number.isFinite(value) ? value : null;
  const normalized = value.trim().replace(/,/g, "");
  if (!normalized) return null;
  const parsed = Number(normalized);
  return Number.isFinite(parsed) ? parsed : null;
}

function calculateAlissaKirklandEcdScore(
  numeratorValue: number | string,
  denominatorValue: number | string
): number | null {
  const numerator = toFiniteActual(numeratorValue);
  const denominator = toFiniteActual(denominatorValue);
  if (numerator === null || denominator === null || denominator <= 0) return null;
  const score = (numerator / denominator) * 100;
  return Number.isFinite(score) ? score : null;
}

export interface SaveRuntimePerformanceSheetInput {
  organizationId: string;

  performanceInstanceId: string;

  employeeComments?: string;

  keyResults:
    SaveRuntimePerformanceKeyResultInput[];
}


/* ==========================================================
   Save Runtime Performance Sheet
========================================================== */

/**
 * Persists the complete Runtime Performance Sheet from
 * one global Save operation.
 *
 * Runtime owns:
 *
 * - Key Result target
 * - Current Value
 * - Score
 * - Employee comments
 * - Manager comments
 * - Performance Instance overall score
 * - Performance Instance progress
 * - Performance Instance status
 *
 * The Performance Instance is automatically marked
 * completed after a successful save.
 *
 * Completed Performance Instances remain editable.
 *
 * Runtime Key Result ownership is resolved through the
 * Performance Instance Key Result snapshot referenced by
 * KeyResultProgress.performanceInstanceKeyResultId.
 */
export async function saveRuntimePerformanceSheet(
  input: SaveRuntimePerformanceSheetInput
): Promise<{
  performanceInstance: PerformanceInstance;

  keyResultProgress: KeyResultProgress[];
}> {

  /* ========================================================
     Load Performance Instance
  ======================================================== */

  const performanceInstance =
    await findPerformanceInstanceById(
      input.organizationId,
      input.performanceInstanceId
    );


  if (!performanceInstance) {

    throw new Error(
      "Performance Instance not found."
    );

  }


  const isAlissaKirklandDecember2026 =
    performanceInstance.organizationId === KR_ORGANIZATION_ID &&
    performanceInstance.memberId === KR_MEMBER_ID &&
    performanceInstance.performanceMonth === KR_PERFORMANCE_MONTH &&
    !performanceInstance.performanceIdentityId;

  /* ========================================================
     Load Runtime Key Results
  ======================================================== */

  const keyResults =
    await findPerformanceInstanceKeyResults(
      performanceInstance.id
    );


  /* ========================================================
     Build Runtime Key Result Map
  ======================================================== */

  /*
   * These are Performance Instance Key Result snapshots.
   *
   * Their IDs are the authoritative Runtime Key Result IDs
   * for this Performance Instance.
   */
  const keyResultMap =
    new Map(
      keyResults.map(
        (keyResult) => [
          keyResult.id,
          keyResult,
        ]
      )
    );


  /* ========================================================
     Load Runtime Progress
  ======================================================== */

  const progressRecords =
    await findKeyResultProgressByPerformanceInstance(
      performanceInstance.id
    );


  const progressMap =
    new Map(
      progressRecords.map(
        (progress) => [
          progress.id,
          progress,
        ]
      )
    );


  const draftByProgressId = new Map(input.keyResults.map((draft) => [draft.progressId, draft]));
  const numeratorKeyResult = keyResults.find((item) => item.title === KR_NUMERATOR_TITLE);
  const denominatorKeyResult = keyResults.find((item) => item.title === KR_DENOMINATOR_TITLE);
  let alissaCustomScore: number | null | undefined;

  if (isAlissaKirklandDecember2026 && numeratorKeyResult && denominatorKeyResult) {
    const numeratorProgress = progressRecords.find((item) => item.performanceInstanceKeyResultId === numeratorKeyResult.id);
    const denominatorProgress = progressRecords.find((item) => item.performanceInstanceKeyResultId === denominatorKeyResult.id);
    const numeratorDraft = numeratorProgress ? draftByProgressId.get(numeratorProgress.id) : undefined;
    const denominatorDraft = denominatorProgress ? draftByProgressId.get(denominatorProgress.id) : undefined;
    const numeratorActual = numeratorDraft?.currentValue ?? numeratorProgress?.currentValue ?? "";
    const denominatorActual = denominatorDraft?.currentValue ?? denominatorProgress?.currentValue ?? "";
    alissaCustomScore = calculateAlissaKirklandEcdScore(numeratorActual, denominatorActual);
  }

  /* ========================================================
     Save Key Result Drafts
  ======================================================== */

  const savedProgress:
    KeyResultProgress[] = [];


  for (
    const draft of input.keyResults
  ) {

    /* ======================================================
       Resolve Progress
    ====================================================== */

    const progress =
      progressMap.get(
        draft.progressId
      );


    if (!progress) {

      throw new Error(
        `Key Result Progress ${draft.progressId} was not found.`
      );

    }


    if (
      progress.performanceInstanceId !==
      performanceInstance.id
    ) {

      throw new Error(
        "Key Result Progress does not belong to the Performance Instance."
      );

    }


    /* ======================================================
       Resolve Runtime Key Result
    ====================================================== */

    /*
     * IMPORTANT:
     *
     * Do NOT resolve the Runtime Key Result from:
     *
     *   draft.keyResultId
     *
     * or:
     *
     *   progress.keyResultId
     *
     * Those fields can represent the legacy/source
     * relationship.
     *
     * Runtime persistence must follow the actual snapshot
     * relationship stored on the progress record:
     *
     *   performanceInstanceKeyResultId
     */
    const runtimeKeyResultId =
      progress.performanceInstanceKeyResultId;


    if (!runtimeKeyResultId) {

      throw new Error(
        `Key Result Progress ${progress.id} is missing its Runtime Performance Instance Key Result relationship.`
      );

    }


    const keyResult =
      keyResultMap.get(
        runtimeKeyResultId
      );


    if (!keyResult) {

      throw new Error(
        `Runtime Key Result ${runtimeKeyResultId} does not belong to this Performance Instance.`
      );

    }


    /* ======================================================
       Validate Progress Relationship
    ====================================================== */

    /*
     * The progress record is already tied to the Runtime
     * Key Result through performanceInstanceKeyResultId.
     *
     * We intentionally do not validate progress.keyResultId
     * against the Runtime Key Result ID because keyResultId
     * is a legacy/source-compatible field.
     */


    /* ======================================================
       Validate Score
    ====================================================== */

    const isAlissaCustomNumerator =
      isAlissaKirklandDecember2026 &&
      keyResult.title === KR_NUMERATOR_TITLE;
    const scoreToPersist = isAlissaCustomNumerator
      ? (alissaCustomScore ?? null)
      : draft.score;

    if (scoreToPersist !== null && !Number.isFinite(scoreToPersist)) {
      throw new Error(`Invalid score for Key Result "${keyResult.title}".`);
    }

    if (scoreToPersist !== null && (scoreToPersist < 0 || scoreToPersist > 100)) {
      throw new Error(`Key Result "${keyResult.title}" must have a score between 0 and 100.`);
    }

    if (scoreToPersist === null && !isAlissaCustomNumerator) {
      throw new Error(`Key Result "${keyResult.title}" requires a numeric score.`);
    }


    /* ======================================================
       Save Target
    ====================================================== */

    await updatePerformanceInstanceKeyResult({

      performanceInstanceId:
        performanceInstance.id,

      /*
       * IMPORTANT:
       *
       * Use the Runtime Performance Instance Key Result ID
       * resolved from KeyResultProgress.
       */
      keyResultId:
        runtimeKeyResultId,

      title:
        keyResult.title,

      target:
        draft.target,

      measurementType:
        keyResult.measurementType,

      scoringMethod:
        keyResult.scoringMethod,

      weight:
        keyResult.weight,

      /*
       * Preserve the existing Key Result ordering.
       * Saving a target must not reposition the Key Result.
       */
      position:
        keyResult.position,
    });


    /* ======================================================
       Save Runtime Progress
    ====================================================== */

    const updatedProgress =
      await updateKeyResultProgress({

        ...progress,

        currentValue:
          draft.currentValue,

        valueUpdatedAt:
          actualValueChanged(progress.currentValue, draft.currentValue)
            ? new Date().toISOString()
            : progress.valueUpdatedAt ?? null,

        score:
          scoreToPersist,

        confidence:
          progress.confidence,

        employeeComment:
          draft.employeeComment,

        managerComment:
          draft.managerComment,

        /*
         * The global Save represents a completed
         * Performance Instance save.
         *
         * This does NOT lock the Performance Instance.
         * It only records the saved Runtime state.
         */
        status:
          "completed",
      });


    savedProgress.push(
      updatedProgress
    );

  }


  /* ========================================================
     Reload Progress
  ======================================================== */

  /*
   * Reload after writes so the returned state represents
   * the actual persisted Runtime data rather than only the
   * local draft values.
   */
  const persistedProgress =
    await findKeyResultProgressByPerformanceInstance(
      performanceInstance.id
    );


  /*
   * If the sheet contains progress records that were not
   * represented in the draft payload, preserve them rather
   * than accidentally deleting or overwriting them.
   */
  const progressById =
    new Map(
      persistedProgress.map(
        (progress) => [
          progress.id,
          progress,
        ]
      )
    );


  for (
    const progress of savedProgress
  ) {

    progressById.set(
      progress.id,
      progress
    );

  }


  const finalProgress =
    Array.from(
      progressById.values()
    );


  /* ========================================================
     Calculate Overall Score
  ======================================================== */

  /*
   * Overall Score is a weighted average of eligible Runtime Key Results.
   *
   * Exclude Display Only KRs, zero/missing weights, and KRs without an
   * entered actual value. A numeric zero is a valid entered value.
   */
  let weightedScoreTotal = 0;
  let includedWeightTotal = 0;

  for (const progress of finalProgress) {
    const keyResult = keyResultMap.get(
      progress.performanceInstanceKeyResultId
    );

    if (!keyResult) {
      continue;
    }

    if (keyResult.scoringMethod === "display_only") {
      continue;
    }

    const weight = keyResult.weight;

    if (
      typeof weight !== "number" ||
      !Number.isFinite(weight) ||
      weight <= 0
    ) {
      continue;
    }

    const currentValue = progress.currentValue;
    const hasActualValue =
      typeof currentValue === "number"
        ? Number.isFinite(currentValue)
        : typeof currentValue === "string" &&
          currentValue.trim().length > 0;

    if (!hasActualValue) {
      continue;
    }

    if (progress.score === null || !Number.isFinite(progress.score)) {
      continue;
    }

    weightedScoreTotal += progress.score * weight;
    includedWeightTotal += weight;
  }

  // overallScore remains numeric for existing domain/database compatibility.
  // A zero-weight/empty result is represented as 0 until the display layer
  // can render N/A without changing the persisted numeric contract.
  const overallScore =
  includedWeightTotal > 0
    ? weightedScoreTotal / includedWeightTotal
    : 100;


  /* ========================================================
     Calculate Progress
  ======================================================== */

  const progressPercentage =
    finalProgress.length > 0
      ? 100
      : 0;


  /* ========================================================
     Save Performance Instance
  ======================================================== */

  const updatedPerformanceInstance =
    await updatePerformanceInstance({

      ...performanceInstance,

      employeeComments:
        input.employeeComments ??
        performanceInstance.employeeComments,

      overallScore,

      progress:
        progressPercentage,

      /*
       * Status is automatic.
       *
       * A successful global Save marks the
       * Performance Instance completed.
       *
       * The instance remains editable because
       * Runtime does not use completion as a
       * locking mechanism.
       */
      status:
        "completed",
    });


  /* ========================================================
     Return Persisted Runtime State
  ======================================================== */

  return {

    performanceInstance:
      updatedPerformanceInstance,

    keyResultProgress:
      finalProgress,

  };

}
