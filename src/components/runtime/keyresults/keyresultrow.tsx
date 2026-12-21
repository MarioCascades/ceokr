"use client";

import {

  useEffect,

  useState,

} from "react";

import type {

  RuntimePerformanceInitiative,

  RuntimePerformanceKeyResult,

} from "@/lib/runtime/runtimeperformance";

import type {

  KeyResultProgress,

} from "@/lib/domain/keyresultprogress";

import type {

  RetainSharedPerformanceIdentityKey,

} from "@/services/retainsharedperformanceauthorization";

import {

  updateRuntimePerformanceInstanceKeyResultAction,

  deleteRuntimePerformanceInstanceKeyResultAction,

} from "@/app/runtime/actions";

import {

  calculateRuntimeKeyResultScore,

} from "@/lib/runtime/keyresultscoring";

import {
  getRuntimeScoreBand,
} from "@/lib/runtime/keyresultscorepresentation";

import {

  RETAIN_SHARED_KEY_RESULT_IDS,

} from "@/lib/runtime/retainsharedcalculations";

const RETAIN_ORGANIZATION_ID = "9e8ff22d-8d6e-4c2d-9b88-b4bd56fe29ac";

import type {

  RuntimePerformanceKeyResultDraft,

} from "../performancesheet/performancesheet";

import KeyResultEditor from "./keyresulteditor";

import Initiatives from "../initiatives/initiatives";

/* ==========================================================

   Props

========================================================== */

interface KeyResultRowProps {

  keyResult: RuntimePerformanceKeyResult;

  progress?: KeyResultProgress;

  organizationId: string;

  performanceInstanceId: string;

  performanceMonth: string;

  executionMode?: "member" | "shared_identity";

  sharedIdentityKey?: RetainSharedPerformanceIdentityKey;

  previousKeyResultValues: Record<

    string,

    string | number

  >;

  previousKeyResultScores?: Record<

    string,

    number

  >;

  /**

   * Global edit mode controlled by

   * the parent Performance Sheet.

   */

  editing?: boolean;

  /** Optional externally calculated score; null means inputs are incomplete. */
  customScore?: number | null;

  /**

   * Reports the current Key Result draft

   * to the parent Performance Sheet.

   *

   * The parent owns persistence.

   */

  onDraftChange?: (

    draft: RuntimePerformanceKeyResultDraft

  ) => void;

  onUpdated?: (

    keyResult: RuntimePerformanceKeyResult

  ) => void;

  onDeleted?: (

    keyResultId: string

  ) => void;

}

/* ==========================================================

   Key Result Row

========================================================== */

export default function KeyResultRow({

  keyResult,

  progress,

  organizationId,

  performanceInstanceId,

  performanceMonth,

  executionMode = "member",

  sharedIdentityKey,

  previousKeyResultValues,

  previousKeyResultScores = {},

  editing: globalEditing = false,
  customScore,

  onDraftChange,

  onUpdated,

  onDeleted,

}: KeyResultRowProps) {

  const [

    currentKeyResult,

    setCurrentKeyResult,

  ] = useState(

    keyResult

  );

  const [

    currentValue,

    setCurrentValue,

  ] = useState(

    progress?.currentValue ?? ""

  );

  const [

    targetValue,

    setTargetValue,

  ] = useState(

    typeof keyResult.target === "number" ||

    typeof keyResult.target === "string"

      ? keyResult.target

      : ""

  );

  const [

    persistedScore,

    setPersistedScore,

  ] = useState<number>(

    progress?.score ?? 0

  );

  const [

    editing,

    setEditing,

  ] = useState(false);

  const [

    deleting,

    setDeleting,

  ] = useState(false);

  const [

    error,

    setError,

  ] = useState<string | null>(

    null

  );

  /* ========================================================

     Value Display

  ======================================================== */

  const isPercentage =

    currentKeyResult.measurementType ===

    "percentage";

  const isFinancial =

    currentKeyResult.measurementType ===

    "financial";

  function formatPercentageValue(

    value: string | number

  ): string {

    const text =

      String(value).trim();

    if (!text) {

      return "";

    }

    return text.endsWith("%")

      ? text

      : `${text}%`;

  }

  function normalizePercentageInput(

    value: string

  ): string {

    return value

      .replace(/%/g, "")

      .trim();

  }

  function formatFinancialValue(

    value: string | number

  ): string {

    const text = String(value).trim();

    if (!text) {

      return "";

    }

    const numericValue = Number(
      text.replace(/\$/g, "").replace(/,/g, "").trim()
    );

    if (!Number.isFinite(numericValue)) {

      return text.startsWith("$") ? text : `$${text}`;

    }

    return `$${numericValue.toLocaleString("en-US", {

      minimumFractionDigits: 2,

      maximumFractionDigits: 2,

    })}`;

  }


  function formatFinancialTargetValue(

    value: string | number

  ): string {

    const text = String(value).trim();

    if (!text) {

      return "";

    }

    // This changes display formatting only. The saved target and score
    // calculation continue to use the original target value.
    const numericValue = Number(

      text.replace(/\$/g, "").replace(/,/g, "").trim()

    );

    if (!Number.isFinite(numericValue)) {

      return text.startsWith("$") ? text : `$${text}`;

    }

    return `$${numericValue.toLocaleString("en-US", {

      minimumFractionDigits: 2,

      maximumFractionDigits: 2,

    })}`;

  }


  /**
   * RETAIN shared Runtime display formatting only.
   * Formatting never changes the underlying state, drafts, or score inputs.
   */
  function formatRetainSharedValue(
    value: string | number
  ): string {
    const text = String(value ?? "").trim();
    if (!text) {
      return "";
    }

    const numericValue = Number(
      text.replace(/[$,%\\s,]/g, "").trim()
    );

    if (!Number.isFinite(numericValue)) {
      return text;
    }

    if (isPercentage) {
      return `${numericValue.toLocaleString("en-US", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      })}%`;
    }

    if (isFinancial) {
      return `$${numericValue.toLocaleString("en-US", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      })}`;
    }

    return Math.round(numericValue).toLocaleString("en-US", {
      maximumFractionDigits: 0,
    });
  }

  function normalizeFinancialInput(

    value: string

  ): string {

    return value

      .replace(/\$/g, "")

      .trim();

  }

  // Some legacy financial Key Results are configured as "numeric" but
  // store their targets with a dollar sign. Format those currency targets
  // to two decimal places too, without changing the stored target value.
  const isRetainSharedExecution =
    executionMode === "shared_identity" &&
    organizationId === RETAIN_ORGANIZATION_ID;

  const sourceKeyResultId =
    currentKeyResult.sourceKeyResultId;

  const isRetainClientSuccess =
    isRetainSharedExecution &&
    sharedIdentityKey === "client_success";

  const isRetainPatientSuccess =
    isRetainSharedExecution &&
    sharedIdentityKey === "patient_success";

  const targetText = String(targetValue ?? "").trim();
  const targetLooksFinancial = targetText.startsWith("$");

  const displayTargetValue =

    globalEditing

      ? targetValue

      : isRetainSharedExecution

        ? formatRetainSharedValue(targetValue)

        : isPercentage

          ? formatPercentageValue(targetValue)

          : isFinancial || targetLooksFinancial

            ? formatFinancialTargetValue(targetValue)

            : targetValue;

  const displayCurrentValue =

    globalEditing

      ? currentValue

      : isRetainSharedExecution

        ? formatRetainSharedValue(currentValue)

        : isPercentage

          ? formatPercentageValue(

              currentValue

            )

          : isFinancial || targetLooksFinancial

            ? formatFinancialValue(

                currentValue

              )

            : currentValue;

  /* ========================================================

     Hydrate From Persisted Monthly Progress

  ======================================================== */

  useEffect(() => {

    setCurrentValue(

      progress?.currentValue ?? ""

    );

    setPersistedScore(

      progress?.score ?? 0

    );

  }, [

    progress?.id,

    progress?.currentValue,

    progress?.score,

  ]);

  /* ========================================================

     Keep Key Result Configuration In Sync

  ======================================================== */

  useEffect(() => {
    setCurrentKeyResult(keyResult);
    setTargetValue(
      typeof keyResult.target === "number" ||
      typeof keyResult.target === "string"
        ? keyResult.target
        : ""
    );
  }, [
    keyResult.id,
    keyResult.title,
    keyResult.target,
    keyResult.weight,
    keyResult.measurementType,
    keyResult.scoringMethod,
    keyResult.scoringDirection,
    keyResult.position,
    keyResult.sourceKeyResultId,
  ]);

  /* ========================================================

     Target

  ======================================================== */

  const target =

    targetValue;

  /* ========================================================

     Previous Value

  ======================================================== */

  const previousValue =

    currentKeyResult.sourceKeyResultId

      ? previousKeyResultValues[

          currentKeyResult.sourceKeyResultId

        ]

      : undefined;

  const previousScore =

    currentKeyResult.sourceKeyResultId

      ? previousKeyResultScores[

          currentKeyResult.sourceKeyResultId

        ]

      : undefined;

  const displayPreviousValue =

    isRetainSharedExecution && previousValue !== undefined

      ? formatRetainSharedValue(previousValue)

      : isPercentage && previousValue !== undefined

        ? formatPercentageValue(

            previousValue

          )

        : (isFinancial || targetLooksFinancial) &&

          previousValue !== undefined

          ? formatFinancialValue(

              previousValue

            )

          : previousValue;

  /* ========================================================

     Current Score

  ======================================================== */

  const hasCurrentValue =

    String(

      currentValue

    ).trim() !== "";

  /*

   * Display Only Key Results are identified by

   * a weight of 0. They are reference values only

   * and must never participate in score calculation.

   */

  const isDisplayOnly =
  currentKeyResult.scoringMethod === "display_only";

  /*
   * RETAIN shared-identity formulas are deliberately isolated by both
   * organization and execution mode. The source Key Result IDs identify
   * the exact formula-controlled fields; Member Runtime and every other
   * tenant retain their existing editing behavior.
   */


  const isCalculatedTarget =
    Boolean(sourceKeyResultId) &&
    (
      (isRetainClientSuccess && (
        sourceKeyResultId === RETAIN_SHARED_KEY_RESULT_IDS.clientSuccess.activePractices ||
        sourceKeyResultId === RETAIN_SHARED_KEY_RESULT_IDS.clientSuccess.revenuePerClient
      )) ||
      (isRetainPatientSuccess && (
        sourceKeyResultId === RETAIN_SHARED_KEY_RESULT_IDS.patientSuccess.supportTickets ||
        sourceKeyResultId === RETAIN_SHARED_KEY_RESULT_IDS.patientSuccess.supportTicketsResolved ||
        sourceKeyResultId === RETAIN_SHARED_KEY_RESULT_IDS.patientSuccess.averageArchesPerDay
      ))
    );

  const isCalculatedCurrentValue =
    Boolean(sourceKeyResultId) &&
    (
      (isRetainClientSuccess &&
        sourceKeyResultId === RETAIN_SHARED_KEY_RESULT_IDS.clientSuccess.revenuePerClient) ||
      (isRetainPatientSuccess &&
        sourceKeyResultId === RETAIN_SHARED_KEY_RESULT_IDS.patientSuccess.patientsWithSupportNeed)
    );

  const isFormulaControlledRow =
    isCalculatedTarget || isCalculatedCurrentValue;

  /*

   * The persisted monthly score is the source of truth

   * when the row is loaded from Supabase.

   *

   * When the user changes Target or Current Value,

   * normal Key Results are recalculated for the

   * current month. Display Only Key Results always

   * remain unscored.

   */

  function calculateScoreForDirection(
    value: string | number,
    targetValueForScore: string | number
  ): number {
    return calculateRuntimeKeyResultScore(
      value,
      targetValueForScore,
      currentKeyResult.scoringMethod,
      performanceMonth,
      currentKeyResult.scoringDirection ?? "higher_is_better"
    );
  }

  const calculatedScore =
    !isDisplayOnly && hasCurrentValue
      ? calculateScoreForDirection(currentValue, target)
      : 0;

  const score =

    isDisplayOnly

      ? 0

      : hasCurrentValue

        ? calculatedScore

        : persistedScore;

  const scoreDisplay =
    customScore !== undefined
      ? customScore === null ? null : Math.round(customScore)
      : isDisplayOnly
        ? null
        : hasCurrentValue
          ? Math.round(score)
          : null;

  /* ========================================================

     Score Box Styling

  ======================================================== */

  // Keep display rounding separate from color classification.
  const scoreForPresentation =
    scoreDisplay === null
      ? null
      : customScore !== undefined
        ? customScore
        : score;

  const scoreBand = getRuntimeScoreBand(scoreForPresentation);

  const scoreBoxClassName =
    scoreBand === "green"
      ? "border-green-200 bg-green-100 text-green-700"
      : scoreBand === "yellow"
        ? "border-yellow-200 bg-yellow-100 text-yellow-800"
        : scoreBand === "red"
          ? "border-red-200 bg-red-100 text-red-700"
          : "border-gray-200 bg-gray-100 text-gray-500";

  /* ========================================================

     Runtime Status

  ======================================================== */

  const runtimeStatus =

    progress?.status ??

    "Not Started";

  /*

   * Keep runtimeStatus available for

   * the Runtime row state even though

   * the visual presentation does not

   * currently display it directly.

   */

  void runtimeStatus;

  /* ========================================================

     Progress Width

  ======================================================== */

  const progressWidth =

    scoreDisplay === null

      ? 0

      : Math.min(

          Math.max(

            scoreDisplay,

            0

          ),

          100

        );

  /* ========================================================

     Draft Registration

  ======================================================== */

  useEffect(() => {

    if (!progress) {

      return;

    }

    onDraftChange?.({

      keyResultId:

        currentKeyResult.id,

      progressId:

        progress.id,

      target:

        targetValue,

      currentValue:

        currentValue,

      /*

       * Display Only Key Results save a score

       * of 0 and never participate in scoring.

       * Normal Key Results use the recalculated

       * score when a current value exists, or

       * the persisted score when it does not.

       */

      score:

        customScore !== undefined
          ? customScore
          : isDisplayOnly

          ? 0

          : hasCurrentValue

            ? calculatedScore

            : persistedScore,

      employeeComment:

        progress.employeeComment,

      managerComment:

        progress.managerComment,

    });

  }, [

    currentKeyResult.id,

    progress,

    targetValue,

    currentValue,

    calculatedScore,

    customScore,

    persistedScore,

    hasCurrentValue,

    onDraftChange,

  ]);

  /* ========================================================

     Draft Change Helper

  ======================================================== */

  function notifyDraftChange(

    nextTarget: string | number = targetValue,

    nextCurrentValue: string | number = currentValue

  ) {

    if (!progress) {

      return;

    }

    const nextHasCurrentValue =

      String(

        nextCurrentValue

      ).trim() !== "";

    const nextScore =

      customScore !== undefined
        ? customScore
        : isDisplayOnly

        ? 0

        : nextHasCurrentValue

          ? calculateScoreForDirection(
              nextCurrentValue,
              nextTarget
            )

          : persistedScore;

    onDraftChange?.({

      keyResultId:

        currentKeyResult.id,

      progressId:

        progress.id,

      target:

        nextTarget,

      currentValue:

        nextCurrentValue,

      score:

        nextScore,

      employeeComment:

        progress.employeeComment,

      managerComment:

        progress.managerComment,

    });

  }

  /* ========================================================

     Target Change

  ======================================================== */

  function handleTargetValueChange(

    value: string

  ) {

    if (isCalculatedTarget) {
      return;
    }

    const normalizedValue =

      isPercentage

        ? normalizePercentageInput(

            value

          )

        : isFinancial || targetLooksFinancial

          ? normalizeFinancialInput(

              value

            )

          : value;

    setTargetValue(

      normalizedValue

    );

    setError(

      null

    );

    notifyDraftChange(

      normalizedValue,

      currentValue

    );

  }

  /* ========================================================

     Current Value Change

  ======================================================== */

  function handleCurrentValueChange(

    value: string

  ) {

    if (isCalculatedCurrentValue) {
      return;
    }

    const normalizedValue =

      isPercentage

        ? normalizePercentageInput(

            value

          )

        : isFinancial

          ? normalizeFinancialInput(

              value

            )

          : value;

    setCurrentValue(

      normalizedValue

    );

    setError(

      null

    );

    notifyDraftChange(

      targetValue,

      normalizedValue

    );

  }

  /* ========================================================

     Key Result Editor

  ======================================================== */

  async function handleUpdate(

    values: {

      title: string;

      /*

       * KeyResultEditor defines this as

       * unknown, so handleUpdate must

       * accept unknown as well.

       */

      target: unknown;

      measurementType:

        | "percentage"

        | "numeric"

        | "financial";

      scoringMethod:

  | "percent_into_period"

  | "percentage_of_target"

  | "display_only";

      weight?: number;

    }

  ) {

    setError(

      null

    );

    try {

      /*

       * Normalize the editor's unknown

       * target into the values supported

       * by the Runtime action.

       */

      const normalizedTarget =

        typeof values.target === "string" ||

        typeof values.target === "number"

          ? values.target

          : null;

      const updated =

        await updateRuntimePerformanceInstanceKeyResultAction({

          organizationId,

          performanceInstanceId,

          keyResultId:

            currentKeyResult.id,

          title:

            values.title,

          target:

            normalizedTarget,

          measurementType:

            values.measurementType,

          scoringMethod:

            values.scoringMethod,

          weight:

            values.weight,

        });

      const runtimeUpdated:

        RuntimePerformanceKeyResult =

      {

        ...currentKeyResult,

        title:

          updated.title,

        target:

          updated.target,

        weight:

          updated.weight,

        measurementType:

          updated.measurementType,

        scoringMethod:

          updated.scoringMethod,

      };

      setCurrentKeyResult(

        runtimeUpdated

      );

      const nextTarget =

        typeof updated.target ===

          "string" ||

        typeof updated.target ===

          "number"

          ? updated.target

          : "";

      setTargetValue(

        nextTarget

      );

      setEditing(

        false

      );

      onUpdated?.(

        runtimeUpdated

      );

      /*

       * Keep the parent draft synchronized

       * after the Key Result configuration

       * editor changes the target.

       */

      notifyDraftChange(

        nextTarget,

        currentValue

      );

    } catch (caughtError) {

      console.error(

        "Failed to update Runtime Key Result:",

        caughtError

      );

      setError(

        caughtError instanceof Error

          ? caughtError.message

          : "Failed to update Key Result."

      );

    }

  }

  /* ========================================================

     Delete Key Result

  ======================================================== */

  async function handleDelete() {

    if (deleting) {

      return;

    }

    const confirmed =

      window.confirm(

        `Delete "${currentKeyResult.title}"?\n\nThis will remove the Key Result from this Performance Instance.`

      );

    if (!confirmed) {

      return;

    }

    setDeleting(

      true

    );

    setError(

      null

    );

    try {

      await deleteRuntimePerformanceInstanceKeyResultAction(

        organizationId,

        performanceInstanceId,

        currentKeyResult.id

      );

      onDeleted?.(

        currentKeyResult.id

      );

    } catch (caughtError) {

      console.error(

        "Failed to delete Runtime Key Result:",

        caughtError

      );

      setError(

        caughtError instanceof Error

          ? caughtError.message

          : "Failed to delete Key Result."

      );

      setDeleting(

        false

      );

    }

  }

  /* ========================================================

     Initiative Updates

  ======================================================== */

  function handleInitiativesUpdated(

    initiatives:

      RuntimePerformanceInitiative[]

  ) {

    const updated:

      RuntimePerformanceKeyResult =

    {

      ...currentKeyResult,

      initiatives,

    };

    setCurrentKeyResult(

      updated

    );

    onUpdated?.(

      updated

    );

  }

  /* ========================================================

     Individual Key Result Editor

  ======================================================== */

  if (editing) {

    return (

      <KeyResultEditor

        keyResult={

          currentKeyResult

        }

        onCancel={() =>

          setEditing(

            false

          )

        }

        onSave={

          handleUpdate

        }

      />

    );

  }

  /* ========================================================

     Runtime Row

  ======================================================== */

  return (

    <div className="w-full">

      {/* ==================================================

          Mobile / Small Screen

      ================================================== */}

      <div className="block p-4 lg:hidden">

        <div className="flex items-start justify-between gap-3">

          <div className="min-w-0">

            <h3 className="text-base font-semibold">

              {currentKeyResult.title}

            </h3>

            <div className="mt-2 flex flex-wrap gap-2 text-xs text-gray-600">

              {currentKeyResult.measurementType && (

                <span className="rounded border bg-white px-2 py-1">

                  {

                    currentKeyResult.measurementType ===

                    "financial"

                      ? "Financial ($)"

                      : currentKeyResult.measurementType ===

                        "percentage"

                        ? "Percentage"

                        : "Numeric"

                  }

                </span>

              )}

              {currentKeyResult.scoringMethod && (

                <span className="rounded border bg-white px-2 py-1">

                  {

                    isDisplayOnly

                      ? "Display Only"

                      : currentKeyResult.scoringMethod ===

                        "percent_into_period"

                        ? "% Into Period"

                        : "Percentage of Target"

                  }

                </span>

              )}

            </div>

          </div>

          {!globalEditing && (

            <div className="flex shrink-0 gap-2">

              {!isFormulaControlledRow && (
                <button
                  type="button"
                  onClick={() => setEditing(true)}
                  className="rounded-md border-2 bg-white px-3 py-1 text-xs font-medium"
                >
                  Edit
                </button>
              )}

              <button

                type="button"

                onClick={

                  handleDelete

                }

                disabled={

                  deleting

                }

                className="rounded-md border-2 border-red-200 bg-white px-3 py-1 text-xs font-medium text-red-600 disabled:opacity-50"

              >

                {deleting

                  ? "Deleting..."

                  : "Delete"}

              </button>

            </div>

          )}

        </div>

        <div className="mt-5 grid grid-cols-2 gap-3">

          {/* Last Month */}

          <div className="rounded-md border border-[#D3E6ED] bg-[#E9F4F8] p-3">

            <p className="text-xs uppercase tracking-wide text-gray-500">

              Last Month

            </p>

            <p className="mt-1 text-lg font-semibold">

              {

                displayPreviousValue !==

                undefined

                  ? displayPreviousValue

                  : "—"

              }

            </p>

            <p className="mt-1 text-xs text-gray-500">

              Previous Score:{" "}

              {

                previousScore !==

                undefined

                  ? `${Math.round(previousScore)}%`

                  : "—"

              }

            </p>

          </div>

          {/* Target */}

          <div className="rounded-md border border-[#9EADBD] bg-[#B4C2D1] p-3">

            <p className="text-xs uppercase tracking-wide text-gray-600">

              Target

            </p>

            <input

              type="text"

              value={

                displayTargetValue

              }

              disabled={

                !globalEditing || isCalculatedTarget

              }

              onChange={(event) =>

                handleTargetValueChange(

                  event.target.value

                )

              }

              className={`mt-1 w-full rounded-md border-2 border-[#9EADBD] px-3 py-2 text-lg font-semibold ${

                globalEditing && !isCalculatedTarget

                  ? "bg-white/80"

                  : "bg-transparent text-gray-700"

              }`}

            />

          </div>

          {/* This Month */}

          <div className="rounded-md border-2 border-gray-200 bg-white p-3">

            <p className="text-xs uppercase tracking-wide text-gray-500">

              This Month

            </p>

            <input

              id={`current-${currentKeyResult.id}`}

              type="text"

              value={

                displayCurrentValue

              }

              disabled={

                !globalEditing || isCalculatedCurrentValue

              }

              onChange={(event) =>

                handleCurrentValueChange(

                  event.target.value

                )

              }

              className={`mt-1 w-full rounded-md border-2 px-3 py-2 text-lg font-semibold ${

                globalEditing && !isCalculatedCurrentValue

                  ? "bg-white"

                  : "bg-gray-100 text-gray-700"

              }`}

            />

          </div>

          {/* Score */}

          <div

            className={`rounded-md border-2 p-3 ${scoreBoxClassName}`}

          >

            <p className="text-xs uppercase tracking-wide opacity-80">

              Score

            </p>

            <p className="mt-1 text-xl font-bold">

              {

                scoreDisplay ===

                null

                  ? "—"

                  : `${scoreDisplay}%`

              }

            </p>

            <p className="mt-1 text-xs font-medium opacity-80">

              {

                isDisplayOnly

                  ? "Display Only"

                  : scoreDisplay === null

                    ? "Not Started"

                    : scoreBand === "green"

                      ? "Passed"

                      : scoreBand === "yellow"

                        ? "Reaching"

                        : "Needs Attention"

              }

            </p>

          </div>

        </div>

        {error && (

          <p className="mt-3 text-sm text-red-600">

            {error}

          </p>

        )}

        <div className="mt-5">

          <div className="h-2 w-full rounded-full bg-gray-200">

            <div

              className="h-2 rounded-full bg-blue-600"

              style={{

                width:

                  `${progressWidth}%`,

              }}

            />

          </div>

        </div>

        <div className="mt-5">

          <Initiatives

            keyResult={

              currentKeyResult

            }

            organizationId={

              organizationId

            }

            performanceInstanceId={

              performanceInstanceId

            }

            executionMode={executionMode}

            sharedIdentityKey={sharedIdentityKey}

            onUpdated={

              handleInitiativesUpdated

            }

          />

        </div>

      </div>

      {/* ==================================================

          Desktop Landscape Row

      ================================================== */}

      <div className="hidden lg:grid lg:grid-cols-[minmax(220px,2fr)_120px_120px_120px_110px_minmax(260px,1.5fr)] lg:items-stretch lg:gap-3 lg:p-3">

        {/* ==================================================

            Key Result

        ================================================== */}

        <div className="flex min-w-0 flex-col justify-center px-2">

          <div className="flex items-start justify-between gap-2">

            <div className="min-w-0">

              <h3 className="text-sm font-semibold leading-5">

                {currentKeyResult.title}

              </h3>

              <div className="mt-1 flex flex-wrap gap-1">

                {currentKeyResult.measurementType && (

                  <span className="rounded border bg-gray-50 px-1.5 py-0.5 text-[10px] text-gray-600">

                    {

                      currentKeyResult.measurementType ===

                      "financial"

                        ? "Financial ($)"

                        : currentKeyResult.measurementType ===

                          "percentage"

                          ? "Percentage"

                          : "Numeric"

                    }

                  </span>

                )}

                {currentKeyResult.scoringMethod && (

                  <span className="rounded border bg-gray-50 px-1.5 py-0.5 text-[10px] text-gray-600">

                    {

                      isDisplayOnly

                        ? "Display Only"

                        : currentKeyResult.scoringMethod ===

                          "percent_into_period"

                          ? "% Into Period"

                          : "% of Target"

                    }

                  </span>

                )}

              </div>

            </div>

          </div>

          <div className="mt-3">

            <div className="h-1.5 w-full rounded-full bg-gray-200">

              <div

                className="h-1.5 rounded-full bg-blue-600"

                style={{

                  width:

                    `${progressWidth}%`,

                }}

              />

            </div>

          </div>

        </div>

        {/* ==================================================

            Last Month

        ================================================== */}

        <div className="flex flex-col justify-center rounded-md border-l-2 border-[#D3E6ED] bg-[#E9F4F8] px-3 py-2">

          <p className="text-[10px] font-semibold uppercase tracking-wide text-gray-500">

            Last Month

          </p>

          <p className="mt-1 text-lg font-semibold">

            {

              displayPreviousValue !==

              undefined

                ? displayPreviousValue

                : "—"

            }

          </p>

          {previousScore !==

            undefined && (

            <p className="mt-1 text-xs text-gray-500">

              Score:{" "}

              {Math.round(

                previousScore

              )}

              %

            </p>

          )}

        </div>

        {/* ==================================================

            Target

        ================================================== */}

        <div className="flex flex-col justify-center rounded-md border-l-2 border-[#9EADBD] bg-[#B4C2D1] px-3 py-2">

          <p className="text-[10px] font-semibold uppercase tracking-wide text-gray-600">

            Target

          </p>

          <input

            id={`target-${currentKeyResult.id}`}

            type="text"

            value={

              displayTargetValue

            }

            disabled={

              !globalEditing || isCalculatedTarget

            }

            onChange={(event) =>

              handleTargetValueChange(

                event.target.value

              )

            }

            className={`mt-1 w-full rounded-md border-2 border-[#9EADBD] px-2 py-2 text-base font-semibold ${

              globalEditing && !isCalculatedTarget

                ? "bg-white/80"

                : "bg-transparent text-gray-700"

            }`}

            placeholder={

              isPercentage

                ? "Target %"

                : isFinancial

                  ? "Target $"

                  : "Target"

            }

          />

        </div>

        {/* ==================================================

            This Month

        ================================================== */}

        <div className="flex flex-col justify-center rounded-md border-2 border-gray-200 bg-white px-3 py-2">

          <p className="text-[10px] font-semibold uppercase tracking-wide text-gray-500">

            This Month

          </p>

          <input

            id={`current-${currentKeyResult.id}`}

            type="text"

            value={

              displayCurrentValue

            }

            disabled={

              !globalEditing || isCalculatedCurrentValue

            }

            onChange={(event) =>

              handleCurrentValueChange(

                event.target.value

              )

            }

            className={`mt-1 w-full rounded-md border-2 px-2 py-2 text-base font-semibold ${

              globalEditing && !isCalculatedCurrentValue

                ? "bg-white"

                : "bg-gray-100 text-gray-700"

            }`}

            placeholder={

              isPercentage

                ? "Current %"

                : isFinancial

                  ? "Current $"

                  : "Current"

            }

          />

        </div>

        {/* ==================================================

            Score

        ================================================== */}

        <div

          className={`flex flex-col justify-center rounded-md border-2 px-3 py-2 ${scoreBoxClassName}`}

        >

          <p className="text-[10px] font-semibold uppercase tracking-wide opacity-80">

            Score

          </p>

          <p className="mt-1 text-xl font-bold">

            {

              scoreDisplay ===

              null

                ? "—"

                : `${scoreDisplay}%`

            }

          </p>

          <p className="mt-1 text-[10px] font-medium opacity-80">

            {

              isDisplayOnly

                ? "Display Only"

                : scoreDisplay === null

                  ? "Not Started"

                  : scoreBand === "green"

                    ? "Passed"

                    : scoreBand === "yellow"

                      ? "Reaching"

                      : "Needs Attention"

            }

          </p>

          <p className="mt-1 text-[10px] opacity-70">

            {

              isDisplayOnly

                ? "No Calculation"

                : currentKeyResult.scoringMethod ===

                  "percent_into_period"

                  ? "% Into Period"

                  : "% of Target"

            }

          </p>

        </div>

        {/* ==================================================

            Initiatives

        ================================================== */}

        <div className="flex min-w-0 flex-col border-l-2 pl-3">

          <div className="mb-2 flex items-center justify-between">

            <p className="text-[10px] font-semibold uppercase tracking-wide text-gray-500">

              Initiatives

            </p>

          </div>

          <div className="min-w-0 flex-1 rounded-md border-2 border-gray-200 bg-gray-50 p-2">

            <Initiatives

              keyResult={

                currentKeyResult

              }

              organizationId={

                organizationId

              }

              performanceInstanceId={

                performanceInstanceId

              }

              executionMode={executionMode}

            sharedIdentityKey={sharedIdentityKey}

            onUpdated={

                handleInitiativesUpdated

              }

            />

          </div>

        </div>

      </div>

      {/* ==================================================

          Error State

      ================================================== */}

      {error && (

        <p className="border-t-2 bg-red-50 px-3 py-2 text-xs text-red-600">

          {error}

        </p>

      )}

    </div>

  );

}
