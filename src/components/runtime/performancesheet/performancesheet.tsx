"use client";

import {

  useCallback,

  useRef,

  useState,

} from "react";

import type {

  BuilderDocument,

} from "@/lib/types/builderdocument";

import type {

  KeyResultProgress,

} from "@/lib/domain/keyresultprogress";

import type {

  PerformanceInstance,

} from "@/lib/domain/performanceinstance";

import type {

  RuntimeSubject,

} from "@/lib/runtime/runtimeexecution";

import type {

  RuntimePerformanceObjective,

} from "@/lib/runtime/runtimeperformance";

import type {

  UserManagementRecord,

} from "@/lib/types/domain/usermanagement";

import type {

  DashboardData,

} from "@/services/dashboard.service";

import type {

  RuntimeNavigationTab,

} from "@/lib/types/domain/runtimenavigationtab";

import {

  saveRuntimePerformanceSheetAction,

} from "@/app/runtime/actions";

import {

  saveRetainSharedPerformanceSheetAction,

} from "@/app/runtime/retainsharedactions";

import type {

  RetainSharedPerformanceIdentityKey,

} from "@/services/retainsharedperformanceauthorization";

import {
  calculateRetainSharedKeyResults,
  type RetainSharedCalculationResult,
  type RetainCalculationValueMap,
} from "@/lib/runtime/retainsharedcalculations";

import ObjectiveCard from "./objectivecard";


import RuntimeHeader from "../shared/runtimeheader";

import RuntimeSummary from "../shared/runtimesummary";

import RuntimeNavigation from "../shared/runtimenavigation";

import RuntimeOverview from "../shared/runtimeoverview";

import EmployeeComments from "../shared/employeecomments";

/* ==========================================================

   Runtime Organization Presentation
\========================================================== */

export interface RuntimeOrganization {

  id: string;

  company_name: string;

  logo_url: string | null;

}

/* ==========================================================

   Runtime Performance Draft
\========================================================== */

/**

 * The Performance Sheet is now the owner of the Runtime

 * performance draft.

 *

 * Child components must report edits to this parent rather

 * than writing Runtime performance data directly.

 *

 * This allows the global Save button to persist the entire

 * monthly Performance Instance in one operation.

 */

export interface RuntimePerformanceKeyResultDraft {

  keyResultId: string;

  progressId: string;

  target: unknown;

  currentValue: number | string;

  score: number | null;

  employeeComment?: string;

  managerComment?: string;

}

/* ==========================================================

   Props
\========================================================== */

export interface RuntimeOperationalTableNavigationItem {

  id: string;

  tableKey: string;

  runtimeTabKey: string;

  name: string;

}

export interface SharedRuntimeIdentity {

  id: string;

  identityKey: RetainSharedPerformanceIdentityKey;

  displayName: string;

  roleTitle?: string | null;

}

export interface RuntimePerformanceSavePayload {

  organizationId: string;

  performanceInstanceId: string;

  employeeComments: string;

  keyResults: RuntimePerformanceKeyResultDraft[];

}

interface PerformanceSheetProps {

  document: BuilderDocument;

  objectives: RuntimePerformanceObjective[];

  keyResultProgress: KeyResultProgress[];

  previousKeyResultValues: Record<

    string,

    string | number

  >;
  previousKeyResultScores?: Record<string, number>;

  organizationId: string;

  /*

   * Runtime provides the actual organization record.

   *

   * Member Workspace does not currently provide this,

   * so the prop remains optional for compatibility.

   */

  organization?: RuntimeOrganization;

  performanceInstanceId: string;

  performanceInstance: PerformanceInstance;

  subject: RuntimeSubject | null;

  /**
   * Explicit execution mode. Member remains the default so all
   * existing Member Runtime callers retain their current behavior.
   */
  executionMode?: "member" | "shared_identity";

  /**
   * Shared identities are not employee/member records. Supply this
   * separately rather than manufacturing a RuntimeSubject.
   */
  sharedIdentity?: SharedRuntimeIdentity;

  /**
   * RETAIN shared identities supplied by the organization Runtime page.
   * Optional to preserve existing Member Workspace callers.
   */
  sharedIdentities?: {
    identityKey: RetainSharedPerformanceIdentityKey;
    displayName: string;
  }[];

  /**
   * Dedicated shared-identity save path. Required when executionMode
   * is shared_identity; the individual Member action is never used.
   */
  onSaveSharedPerformance?: (
    payload: RuntimePerformanceSavePayload
  ) => Promise<{ performanceInstance: PerformanceInstance }>;

  /*

   * Organization Runtime provides these.

   *

   * Member Workspace intentionally does not need them yet.

   */

  members?: UserManagementRecord[];

  dashboard?: DashboardData;

  /*

   * Available monthly Performance Instances for

   * the current Runtime assignment.

   */

  performanceMonths: string[];

  /*

   * Enabled Custom Tables available in Runtime navigation.

   */

  operationalTables?: RuntimeOperationalTableNavigationItem[];

  /*
   * Saved Runtime navigation configuration supplied by the
   * organization Runtime page.
   */
  navigationTabs?: RuntimeNavigationTab[];

  /*

   * The currently selected Runtime navigation tab, when supplied.

   */

  selectedRuntimeTab?: string;

  memberMode?: boolean;

  stickyReturnBarVisible?: boolean;

}

/* ==========================================================

   Performance Sheet
\========================================================== */

const KR_CUSTOM_ORGANIZATION_ID = "717ac467-67e6-40e6-b6e8-16da9c3270c6";
const KR_CUSTOM_MEMBER_ID = "4301a17b-7723-45be-b312-d3dd047a0b89";
const KR_CUSTOM_MONTH = "2026-12-01";
const KR_CUSTOM_NUMERATOR_TITLE = "# of Patients Past ECD (Kirkland)";
const KR_CUSTOM_DENOMINATOR_TITLE = "Total Number of Active Patients (Kirkland)";

function parseKirklandActual(value: number | string | undefined): number | null {
  if (value === undefined) return null;
  if (typeof value === "number") return Number.isFinite(value) ? value : null;
  const normalized = value.trim().replace(/,/g, "");
  if (!normalized) return null;
  const parsed = Number(normalized);
  return Number.isFinite(parsed) ? parsed : null;
}

function buildRetainCalculation(
  identityId: string,
  performanceMonth: string,
  objectives: RuntimePerformanceObjective[],
  progressRecords: KeyResultProgress[],
  previousKeyResultValues: Record<string, string | number>,
  previousKeyResultScores: Record<string, number>,
  drafts?: Record<string, RuntimePerformanceKeyResultDraft>
): RetainSharedCalculationResult {
  const currentValues: RetainCalculationValueMap = {};
  const currentTargets: RetainCalculationValueMap = {};
  const progressByRuntimeKeyResultId = new Map(
    progressRecords.map((progress) => [progress.performanceInstanceKeyResultId, progress])
  );

  for (const objective of objectives) {
    for (const keyResult of objective.keyResults) {
      const sourceId = keyResult.sourceKeyResultId;
      if (!sourceId) continue;

      const progress = progressByRuntimeKeyResultId.get(keyResult.id);
      const draft = progress ? drafts?.[progress.id] : undefined;
      const target = draft?.target ?? keyResult.target;
      const currentValue = draft?.currentValue ?? progress?.currentValue;

      if (typeof target === "string" || typeof target === "number") currentTargets[sourceId] = target;
      if (typeof currentValue === "string" || typeof currentValue === "number") currentValues[sourceId] = currentValue;
    }
  }

  return calculateRetainSharedKeyResults({
    identityId,
    performanceMonth,
    currentValues,
    currentTargets,
    previousValues: previousKeyResultValues,
    previousScores: previousKeyResultScores,
  });
}

function applyRetainCalculation(
  objectives: RuntimePerformanceObjective[],
  progressRecords: KeyResultProgress[],
  calculated: RetainSharedCalculationResult
): { objectives: RuntimePerformanceObjective[]; progress: KeyResultProgress[] } {
  const sourceIdByRuntimeKeyResultId = new Map<string, string>();
  const calculatedObjectives = objectives.map((objective) => ({
    ...objective,
    keyResults: objective.keyResults.map((keyResult) => {
      const sourceId = keyResult.sourceKeyResultId;
      if (!sourceId) return keyResult;
      sourceIdByRuntimeKeyResultId.set(keyResult.id, sourceId);
      const targetOverride = calculated.targetOverrides[sourceId];
      return targetOverride === undefined ? keyResult : { ...keyResult, target: targetOverride };
    }),
  }));

  const calculatedProgress = progressRecords.map((progress) => {
    const sourceId = progress.performanceInstanceKeyResultId
      ? sourceIdByRuntimeKeyResultId.get(progress.performanceInstanceKeyResultId)
      : undefined;
    const currentValueOverride = sourceId ? calculated.currentValueOverrides[sourceId] : undefined;
    return currentValueOverride === undefined ? progress : { ...progress, currentValue: currentValueOverride };
  });

  return { objectives: calculatedObjectives, progress: calculatedProgress };
}

export default function PerformanceSheet({

  document,

  objectives: initialObjectives,

  keyResultProgress,

  previousKeyResultValues,
  previousKeyResultScores = {},

  organizationId,

  organization,

  performanceInstanceId,

  performanceInstance,

  subject,

  executionMode = "member",

  sharedIdentity,

  sharedIdentities = [],

  onSaveSharedPerformance,

  members = [],

  dashboard,

  performanceMonths,

  operationalTables = [],

  navigationTabs = [],

  selectedRuntimeTab,

  memberMode = false,

  stickyReturnBarVisible = false,

}: PerformanceSheetProps) {
  const isPROrganization =
    organizationId === "a8bbc3bb-0ae8-437f-baf9-7b0124c61645";

  const initialRetainCalculation =
    executionMode === "shared_identity" && sharedIdentity
      ? buildRetainCalculation(
          sharedIdentity.id,
          performanceInstance.performanceMonth,
          initialObjectives,
          keyResultProgress,
          previousKeyResultValues,
          previousKeyResultScores
        )
      : { targetOverrides: {}, currentValueOverrides: {}, previousValueOverrides: {} };

  const initialRetainData = applyRetainCalculation(
    initialObjectives,
    keyResultProgress,
    initialRetainCalculation
  );

  /* ========================================================

     Runtime Status
  ======================================================== */

  const [

    currentStatus,

    setCurrentStatus,

  ] = useState(

    performanceInstance.status

  );

  const [

    currentUpdatedAt,

    setCurrentUpdatedAt,

  ] = useState(

    performanceInstance.updatedAt

  );

  const [

    currentOverallScore,

    setCurrentOverallScore,

  ] = useState(

    performanceInstance.overallScore

  );

  /* ========================================================

     Performance Sheet Edit Mode
  ======================================================== */

  const [

    editing,

    setEditing,

  ] = useState(false);

  /* ========================================================

     Runtime Objectives
  ======================================================== */

  /* ========================================================

     Global Save State
  ======================================================== */

  const [

    saving,

    setSaving,

  ] = useState(false);

  const [

    saveError,

    setSaveError,

  ] = useState<string | null>(

    null

  );

  const [

    saveSuccessful,

    setSaveSuccessful,

  ] = useState(false);

  /* ========================================================

     Runtime Performance Draft
  ======================================================== */

  const [

    keyResultDrafts,

    setKeyResultDrafts,

  ] = useState<

    Record<

      string,

      RuntimePerformanceKeyResultDraft

    >

  >(() => {

    const initialDrafts:

      Record<

        string,

        RuntimePerformanceKeyResultDraft

      > = {};

    for (

      const progress

      of initialRetainData.progress

    ) {

      /*

       * Key Result configuration is supplied by the

       * Runtime Objective / Key Result components.

       *

       * The Runtime Performance Key Result ID is the

       * authoritative relationship between the progress

       * record and the Runtime Key Result snapshot.

       *

       * This is important because progress.keyResultId

       * can refer to the source Key Result while the target

       * belongs to the Runtime Performance Key Result.

       */

      const runtimeKeyResult =

        initialRetainData.objectives

          .flatMap(

            (objective) =>

              objective.keyResults

          )

          .find(

            (keyResult) =>

              keyResult.id ===

              progress.performanceInstanceKeyResultId

          );

      initialDrafts[

        progress.id

      ] = {

        keyResultId:

          progress.keyResultId,

        progressId:

          progress.id,

        target:

          runtimeKeyResult?.target ??

          "",

        currentValue:

          progress.currentValue,

        score:

          progress.score,

        employeeComment:

          progress.employeeComment,

        managerComment:

          progress.managerComment,

      };

    }

    return initialDrafts;

  });

  const keyResultDraftsRef = useRef(keyResultDrafts);

  /* ========================================================

     Employee Comments Draft
  ======================================================== */

  const [

    employeeComments,

    setEmployeeComments,

  ] = useState(

    performanceInstance.employeeComments ??

    ""

  );

  const liveRetainCalculation =
    executionMode === "shared_identity" && sharedIdentity
      ? buildRetainCalculation(
          sharedIdentity.id,
          performanceInstance.performanceMonth,
          initialObjectives,
          keyResultProgress,
          previousKeyResultValues,
          previousKeyResultScores,
          keyResultDrafts
        )
      : initialRetainCalculation;

  const liveRetainData = applyRetainCalculation(
    initialObjectives,
    keyResultProgress,
    liveRetainCalculation
  );
  const objectives = liveRetainData.objectives;
  const runtimeKeyResultProgress = liveRetainData.progress;
  const runtimePreviousKeyResultValues = {
    ...previousKeyResultValues,
    ...(executionMode === "shared_identity"
      ? liveRetainCalculation.previousValueOverrides
      : {}),
  };

  const isAlissaKirklandDecember2026 =
    organizationId === KR_CUSTOM_ORGANIZATION_ID &&
    subject?.id === KR_CUSTOM_MEMBER_ID &&
    performanceInstance.memberId === KR_CUSTOM_MEMBER_ID &&
    performanceInstance.performanceMonth === KR_CUSTOM_MONTH &&
    executionMode === "member" &&
    !performanceInstance.performanceIdentityId;

  const customScoreByKeyResultId: Record<string, number | null> = {};

  if (isAlissaKirklandDecember2026) {
    const runtimeKeyResults = objectives.flatMap((objective) => objective.keyResults);
    const numeratorKeyResult = runtimeKeyResults.find((item) => item.title === KR_CUSTOM_NUMERATOR_TITLE);
    const denominatorKeyResult = runtimeKeyResults.find((item) => item.title === KR_CUSTOM_DENOMINATOR_TITLE);
    const numeratorProgress = numeratorKeyResult
      ? keyResultProgress.find((item) => item.performanceInstanceKeyResultId === numeratorKeyResult.id)
      : undefined;
    const denominatorProgress = denominatorKeyResult
      ? keyResultProgress.find((item) => item.performanceInstanceKeyResultId === denominatorKeyResult.id)
      : undefined;
    const numeratorDraft = numeratorProgress ? keyResultDrafts[numeratorProgress.id] : undefined;
    const denominatorDraft = denominatorProgress ? keyResultDrafts[denominatorProgress.id] : undefined;
    const numerator = parseKirklandActual(numeratorDraft?.currentValue ?? numeratorProgress?.currentValue);
    const denominator = parseKirklandActual(denominatorDraft?.currentValue ?? denominatorProgress?.currentValue);

    if (numeratorKeyResult) {
      customScoreByKeyResultId[numeratorKeyResult.id] =
        denominatorKeyResult && numerator !== null && denominator !== null && denominator > 0
          ? (numerator / denominator) * 100
          : null;
    }
  }

  /* ========================================================

     Runtime Draft Registration
  ======================================================== */

  /*

   * Keep this callback stable.

   *

   * KeyResultRow reports its draft through this callback

   * from a useEffect. If this function is recreated on

   * every PerformanceSheet render, the callback becomes a

   * changing dependency of that effect.

   *

   * The resulting cycle is:

   *

   * KeyResultRow effect

   *   -> onDraftChange

   *   -> setKeyResultDrafts

   *   -> PerformanceSheet render

   *   -> new callback

   *   -> KeyResultRow effect again

   *

   * useCallback prevents that render loop.

   */

  const handleKeyResultDraftChange =

    useCallback(

      (

        draft:

          RuntimePerformanceKeyResultDraft

      ) => {

        const existing = keyResultDraftsRef.current[draft.progressId];

        const isUnchanged =
          existing !== undefined &&
          existing.keyResultId === draft.keyResultId &&
          existing.progressId === draft.progressId &&
          Object.is(existing.target, draft.target) &&
          Object.is(existing.currentValue, draft.currentValue) &&
          Object.is(existing.score, draft.score) &&
          existing.employeeComment === draft.employeeComment &&
          existing.managerComment === draft.managerComment;

        if (isUnchanged) {
          return;
        }

        keyResultDraftsRef.current = {
          ...keyResultDraftsRef.current,
          [draft.progressId]: draft,
        };

        setKeyResultDrafts(keyResultDraftsRef.current);
        setSaveSuccessful(false);
        setSaveError(null);

      },

      []

    );

  /* ========================================================

     Employee Comments Draft Change
  ======================================================== */

  function handleEmployeeCommentsChange(

    comments: string

  ) {

    setEmployeeComments(

      comments

    );

    setSaveSuccessful(

      false

    );

    setSaveError(

      null

    );

  }

  /* ========================================================

     Global Performance Save
  ======================================================== */

  async function handleSavePerformance() {

    if (saving) {

      return;

    }

    setSaving(

      true

    );

    setSaveError(

      null

    );

    setSaveSuccessful(

      false

    );

    try {

      const drafts =

        Object.values(

          keyResultDrafts

        );

      const savePayload: RuntimePerformanceSavePayload = {

        organizationId,

        performanceInstanceId,

        employeeComments,

        keyResults: drafts,

      };

      const updated =
        executionMode === "shared_identity"
          ? sharedIdentity
            ? onSaveSharedPerformance
              ? await onSaveSharedPerformance(savePayload)
              : await saveRetainSharedPerformanceSheetAction(
                  sharedIdentity.identityKey,
                  savePayload
                )
            : (() => {
                throw new Error(
                  "The shared performance identity has not been configured."
                );
              })()
          : await saveRuntimePerformanceSheetAction(savePayload);

      /*

       * Saving the Performance Sheet is the Runtime

       * completion event.

       *

       * Completed does not lock the Performance Instance.

       */

      setCurrentStatus(

        updated.performanceInstance.status

      );

      setCurrentUpdatedAt(

        updated.performanceInstance.updatedAt

      );

      setCurrentOverallScore(

        updated.performanceInstance.overallScore

      );

      setEditing(

        false

      );

      setSaveSuccessful(

        true

      );

    } catch (

      error

    ) {

      console.error(

        "Failed to save Runtime Performance Sheet:",

        error

      );

      setSaveError(

        error instanceof Error

          ? error.message

          : "Failed to save the Performance Sheet."

      );

    } finally {

      setSaving(

        false

      );

    }

  }

  /* ========================================================

     Runtime Instance With Local Status
  ======================================================== */

  const runtimePerformanceInstance:

    PerformanceInstance =

    {

      ...performanceInstance,

      status:

        currentStatus,

      overallScore: currentOverallScore,

      updatedAt: currentUpdatedAt,

      employeeComments:

        employeeComments,

    };

  /* ========================================================

     Render
  ======================================================== */

  return (

    <main

      className={`

        mx-auto

        w-full

        max-w-none

        px-2

        py-2

        sm:px-3

        lg:px-4

        ${isPROrganization ? "bg-background text-foreground" : ""}

      `}

    >

      {/* ======================================================

          Sticky Performance Context

          ------------------------------------------------------

          Everything above the Performance section remains

          visible while the Performance content scrolls.

      ====================================================== */}

      <div

        className={`

          sticky

          ${stickyReturnBarVisible ? "top-[61px]" : "top-0"}

          z-40

          -mx-2

          bg-background

          px-2

          pb-2

          sm:-mx-3

          sm:px-3

          lg:-mx-4

          lg:px-4

        `}

      >

        <div

          className="

            space-y-4

          "

        >

          {/* ======================================================

              Runtime Navigation

          ====================================================== */}

          {!memberMode &&

            (
              members.length > 0 ||
              executionMode === "shared_identity"
            ) && (

              <RuntimeNavigation

                organizationId={

                  organizationId

                }

                members={

                  members

                }

                selectedSubjectId={

                  subject?.id

                }

                selectedSharedIdentityKey={

                  executionMode === "shared_identity"
                    ? sharedIdentity?.identityKey
                    : undefined

                }

                sharedIdentities={sharedIdentities}

                performanceMonth={

                  performanceInstance.performanceMonth

                }

                performanceMonths={

                  performanceMonths

                }

                operationalTables={

                  operationalTables

                }

                navigationTabs={

                  navigationTabs

                }

                selectedRuntimeTab={

                  selectedRuntimeTab

                }

              />

            )}

          {/* ======================================================

              Organization Dashboard

          ====================================================== */}

          {!memberMode &&

            !subject &&

            dashboard && (

              <RuntimeOverview
                dashboard={dashboard}
                organizationId={organizationId}
                organizationName={organization?.company_name ?? "Organization"}
                organizationLogoUrl={organization?.logo_url ?? null}
                performanceMonth={performanceInstance.performanceMonth}
                lastUpdatedAt={currentUpdatedAt}
                primaryColor={
                  isPROrganization
                    ? "#036E61"
                    : organizationId === KR_CUSTOM_ORGANIZATION_ID
                      ? "#FFDE1A"
                      : "var(--primary)"
                }
                stickyTopClassName={
                  stickyReturnBarVisible ? "top-[61px]" : "top-0"
                }
              />

            )}

          {/* ======================================================

              Runtime Header

          ====================================================== */}

          {organization && (

            <RuntimeHeader

              document={

                document

              }

              organization={

                organization

              }

              performanceInstance={

                runtimePerformanceInstance

              }

              subject={

                subject

              }

              sharedIdentity={
                executionMode === "shared_identity"
                  ? sharedIdentity
                  : undefined
              }

            />

          )}

          {/* ======================================================

              Runtime Summary

          ====================================================== */}

          <RuntimeSummary
            organizationId={organizationId}
            performanceInstance={
              runtimePerformanceInstance
            }
            editing={editing}
            saving={saving}
            onEdit={() => {
              setEditing(true);
              setSaveSuccessful(false);
              setSaveError(null);
            }}
            onSave={handleSavePerformance}
          />

        </div>

      </div>

      {/* ======================================================

          Runtime Performance Objectives

      ====================================================== */}

      <section

        className="

          space-y-3

        "

      >

        <div

          className="

            rounded-xl

            border

            border-border/80

            bg-card

            px-4

            py-3

            shadow-sm

            md:px-5

            md:py-3

          "

        >

          <div

            className="

              flex

              flex-col

              gap-2

              lg:flex-row

              lg:items-center

              lg:justify-between

            "

          >

            <div>

              <p

                className="

                  text-[10px]

                  font-bold

                  uppercase

                  tracking-[0.16em]

                  text-primary

                "

              >

                Performance

              </p>

              <h2

                className="

                  mt-1

                  text-xl

                  font-black

                  tracking-tight

                  text-primary

                "

              >

                Objectives

              </h2>

              <p

                className="

                  mt-1

                  max-w-3xl

                  text-xs

                  leading-5

                  text-muted-foreground

                "

              >

                Review and update the objectives,

                Key Results, and initiatives for this

                monthly performance instance.

              </p>

            </div>

          </div>

          {(saveSuccessful ||

            saveError) && (

            <div

              className="

                mt-3

                border-t

                border-border/70

                pt-3

              "

            >

              {saveSuccessful && (

                <p

                  className="

                    text-xs

                    font-semibold

                    text-primary

                  "

                >

                  Performance saved successfully.

                </p>

              )}

              {saveError && (

                <div

                  className="

                    rounded-lg

                    border

                    border-destructive/30

                    bg-destructive/5

                    px-3

                    py-2

                  "

                >

                  <p

                    className="

                      text-xs

                      font-bold

                      text-destructive

                    "

                  >

                    Unable to save performance

                  </p>

                  <p

                    className="

                      mt-1

                      text-xs

                      leading-5

                      text-muted-foreground

                    "

                  >

                    {

                      saveError

                    }

                  </p>

                </div>

              )}

            </div>

          )}

        </div>

        <div

          className="

            space-y-3

          "

        >

          {objectives.map(

            (objective) => (

              <ObjectiveCard

                key={

                  objective.id

                }

                objective={

                  objective

                }

                keyResultProgress={

                  runtimeKeyResultProgress

                }

                organizationId={

                  organizationId

                }

                performanceInstanceId={

                  performanceInstanceId

                }

                performanceMonth={

                  performanceInstance

                    .performanceMonth

                }

                executionMode={executionMode}

                sharedIdentityKey={sharedIdentity?.identityKey}

                previousKeyResultValues={

                  runtimePreviousKeyResultValues

                }
                previousKeyResultScores={

                  previousKeyResultScores

                }

                editing={

                  editing

                }

                customScoreByKeyResultId={customScoreByKeyResultId}

                onKeyResultDraftChange={

                  handleKeyResultDraftChange

                }

              />

            )

          )}


        </div>

      </section>

      {/* ======================================================

          Employee Comments

      ====================================================== */}

      <section

        className="

          overflow-hidden

          rounded-xl

          border

          border-border/80

          bg-card

          shadow-sm

        "

      >

        <div

          className="

            border-b

            border-border/70

            px-4

            py-3

            md:px-5

          "

        >

          <p

            className="

              text-[10px]

              font-bold

              uppercase

              tracking-[0.16em]

              text-primary

            "

          >

            Reflection

          </p>

          <h2

            className="

              mt-1

              text-lg

              font-black

              tracking-tight

              text-primary

            "

          >

            {executionMode === "shared_identity" ? "Shared Identity Comments" : "Employee Comments"}

          </h2>

        </div>

        <div

          className="

            px-4

            py-4

            md:px-5

            md:py-4

          "

        >

          <EmployeeComments

            initialComments={

              employeeComments

            }

            label={executionMode === "shared_identity" ? "Shared Identity Comments" : "Employee Comments"}

            placeholder={

              document

                .comments

                .placeholder

            }

            helpText={

              document

                .comments

                .helpText

            }

            editing={

              editing

            }

            onChange={

              handleEmployeeCommentsChange

            }

          />

        </div>

      </section>

    </main>

  );

}