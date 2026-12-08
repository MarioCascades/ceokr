"use client";

import {
  useEffect,
  useState,
} from "react";

import {
  loadRetainSharedOKRWorkspaceAction,
  createRetainSharedObjectiveAction,
  updateRetainSharedObjectiveAction,
  deleteRetainSharedObjectiveAction,
  hideRetainSharedObjectiveAction,
  activateRetainSharedObjectiveAction,
  createRetainSharedKeyResultAction,
  updateRetainSharedKeyResultAction,
  moveRetainSharedKeyResultAction,
  hideRetainSharedKeyResultAction,
  activateRetainSharedKeyResultAction,
  deleteRetainSharedKeyResultAction,
  createRetainSharedInitiativeAction,
  updateRetainSharedInitiativeAction,
  deleteRetainSharedInitiativeAction,
} from "@/app/organization/users/retainsharedactions";

import type {
  RetainSharedPerformanceIdentityKey,
} from "@/services/retainsharedperformanceauthorization";

import type {
  RetainSharedPerformanceObjective,
} from "@/lib/domain/retainsharedperformanceokr";

import KeyResultEditor from "@/components/admin/users/memberkeyresulteditor";
import InitiativeEditor from "@/components/runtime/initiatives/initiativeeditor";

import type {
  MemberKeyResultScoringDirection,
} from "@/lib/domain/memberokr";


interface RetainSharedOKRWorkspaceProps {
  identityKey: RetainSharedPerformanceIdentityKey;
}


/* ==========================================================
   Objective Form
   ----------------------------------------------------------
   The existing ObjectiveEditor is Runtime-specific.

   This temporary local form keeps the Member OKR workspace
   independent from Runtime while we later extract a reusable
   Objective editor.
========================================================== */

interface ObjectiveFormProps {
  objective?: RetainSharedPerformanceObjective;

  onSave: (
    values: {
      title: string;
      description: string;
    }
  ) => Promise<void>;

  onCancel: () => void;
}


function ObjectiveForm({
  objective,
  onSave,
  onCancel,
}: ObjectiveFormProps) {
  const [
    title,
    setTitle,
  ] = useState(
    objective?.title ?? ""
  );

  const [
    description,
    setDescription,
  ] = useState(
    objective?.description ?? ""
  );

  const [
    saving,
    setSaving,
  ] = useState(false);

  const [
    error,
    setError,
  ] = useState<string | null>(
    null
  );


  async function handleSave() {
    const trimmedTitle =
      title.trim();

    if (!trimmedTitle) {
      setError(
        "Objective title is required."
      );

      return;
    }

    setSaving(
      true
    );

    setError(
      null
    );

    try {
      await onSave({
        title:
          trimmedTitle,

        description:
          description.trim(),
      });
    } catch (caughtError) {
      setError(
        caughtError instanceof Error
          ? caughtError.message
          : "Failed to save Objective."
      );

      setSaving(
        false
      );
    }
  }


  return (
    <section className="rounded-lg border bg-muted/20 p-5">
      <h3 className="text-lg font-semibold">
        {objective
          ? "Edit Objective"
          : "Add Objective"}
      </h3>

      <div className="mt-4 space-y-4">
        <div>
          <label
            htmlFor="member-okr-objective-title"
            className="mb-1 block text-sm font-medium"
          >
            Objective
          </label>

          <input
            id="member-okr-objective-title"
            value={title}
            onChange={(event) =>
              setTitle(
                event.target.value
              )
            }
            disabled={saving}
            className="w-full rounded-md border bg-white px-3 py-2 text-sm"
            placeholder="Enter objective"
            autoFocus
          />
        </div>

        <div>
          <label
            htmlFor="member-okr-objective-description"
            className="mb-1 block text-sm font-medium"
          >
            Description
          </label>

          <textarea
            id="member-okr-objective-description"
            value={description}
            onChange={(event) =>
              setDescription(
                event.target.value
              )
            }
            disabled={saving}
            rows={3}
            className="w-full rounded-md border bg-white px-3 py-2 text-sm"
            placeholder="Describe what you want to accomplish"
          />
        </div>

        {error && (
          <p className="text-sm text-red-600">
            {error}
          </p>
        )}

        <div className="flex gap-3">
          <button
            type="button"
            onClick={() =>
              void handleSave()
            }
            disabled={saving}
            className="rounded-md bg-black px-4 py-2 text-sm font-medium text-white disabled:opacity-50"
          >
            {saving
              ? "Saving..."
              : objective
                ? "Save Objective"
                : "Add Objective"}
          </button>

          <button
            type="button"
            onClick={onCancel}
            disabled={saving}
            className="rounded-md border px-4 py-2 text-sm font-medium disabled:opacity-50"
          >
            Cancel
          </button>
        </div>
      </div>
    </section>
  );
}


/* ==========================================================
   Main Workspace
========================================================== */

export default function RetainSharedOKRWorkspace({
  identityKey,
}: RetainSharedOKRWorkspaceProps) {
  const [
    identityLoaded,
    setIdentityLoaded,
  ] = useState(false);

  const identityLabels: Record<RetainSharedPerformanceIdentityKey, string> = {
    sales: "Sales",
    client_success: "Client Success",
    patient_success: "Patient Success",
    social_media: "Social Media",
  };

  const identityLabel = identityLabels[identityKey];

  const [
    objectives,
    setObjectives,
  ] = useState<RetainSharedPerformanceObjective[]>([]);

  const [
    loading,
    setLoading,
  ] = useState(true);

  const [
    error,
    setError,
  ] = useState<string | null>(
    null
  );

  const [
    addingObjective,
    setAddingObjective,
  ] = useState(false);

  const [
    editingObjectiveId,
    setEditingObjectiveId,
  ] = useState<string | null>(
    null
  );

  const [
    addingKeyResultObjectiveId,
    setAddingKeyResultObjectiveId,
  ] = useState<string | null>(
    null
  );

  const [
    editingKeyResultId,
    setEditingKeyResultId,
  ] = useState<string | null>(
    null
  );

  const [
    addingInitiativeKeyResultId,
    setAddingInitiativeKeyResultId,
  ] = useState<string | null>(
    null
  );

  const [
    editingInitiativeId,
    setEditingInitiativeId,
  ] = useState<string | null>(
    null
  );

  const [
    showHiddenObjectives,
    setShowHiddenObjectives,
  ] = useState(false);

  const [
    showHiddenKeyResults,
    setShowHiddenKeyResults,
  ] = useState(false);

  const [
    draggedKeyResultId,
    setDraggedKeyResultId,
  ] = useState<string | null>(
    null
  );

  const [
    draggedObjectiveId,
    setDraggedObjectiveId,
  ] = useState<string | null>(
    null
  );

  const [
    reorderingObjectives,
    setReorderingObjectives,
  ] = useState(false);

  const [
    reorderingObjectiveId,
    setReorderingObjectiveId,
  ] = useState<string | null>(
    null
  );


  /* ========================================================
     Load Workspace
  ======================================================== */

  async function loadWorkspace() {
    setLoading(true);
    setError(null);

    try {
      const result =
        await loadRetainSharedOKRWorkspaceAction(identityKey);

      setIdentityLoaded(true);
      setObjectives(result);
    } catch (caughtError) {
      setError(
        caughtError instanceof Error
          ? caughtError.message
          : "Failed to load shared identity OKRs."
      );
    } finally {
      setLoading(false);
    }
  }


  useEffect(() => {
    void loadWorkspace();
  }, [identityKey]);


  /* ========================================================
     Objective Save
  ======================================================== */

  async function saveObjective(
    values: {
      title: string;
      description: string;
    }
  ) {
    if (!identityLoaded) {
      throw new Error("Shared identity is not loaded.");
    }

    if (editingObjectiveId) {
      const updated =
        await updateRetainSharedObjectiveAction(
          identityKey,
          {
            objectiveId:
              editingObjectiveId,

            title:
              values.title,

            description:
              values.description,
          }
        );

      setObjectives(
        (items) =>
          items.map(
            (objective) =>
              objective.id ===
              updated.id
                ? {
                    ...objective,
                    ...updated,
                    keyResults:
                      objective.keyResults,
                  }
                : objective
          )
      );
    } else {
      const created =
        await createRetainSharedObjectiveAction(
          identityKey,
          {
            title:
              values.title,

            description:
              values.description,
          }
        );

      setObjectives(
        (items) => [
          ...items,
          created,
        ]
      );
    }

    setAddingObjective(false);
    setEditingObjectiveId(null);
  }


  /* ========================================================
     Objective Delete
  ======================================================== */

  async function deleteObjective(
    objectiveId: string
  ) {
    if (!identityLoaded) {
      return;
    }

    if (
      !window.confirm(
        "Delete this Objective and its Key Results?"
      )
    ) {
      return;
    }

    try {
      setError(null);

      await deleteRetainSharedObjectiveAction(
        identityKey,
        objectiveId
      );

      setObjectives(
        (items) =>
          items.filter(
            (objective) =>
              objective.id !==
              objectiveId
          )
      );
    } catch (caughtError) {
      setError(
        caughtError instanceof Error
          ? caughtError.message
          : "Failed to delete Objective."
      );
    }
  }


  /* ========================================================
     Objective Hide
     --------------------------------------------------------
     Hides the persistent Objective without changing the
     visibility state of any Key Results beneath it.
  ======================================================== */

  async function hideObjective(
    objectiveId: string
  ) {
    if (!identityLoaded) {
      return;
    }

    try {
      setError(null);

      const hidden =
        await hideRetainSharedObjectiveAction(
          identityKey,
          objectiveId
        );

      setObjectives(
        (items) =>
          items.map(
            (objective) =>
              objective.id === hidden.id
                ? {
                    ...objective,
                    ...hidden,
                    isHidden: true,
                    keyResults:
                      objective.keyResults,
                  }
                : objective
          )
      );
    } catch (caughtError) {
      setError(
        caughtError instanceof Error
          ? caughtError.message
          : "Failed to hide Objective."
      );
    }
  }


  /* ========================================================
     Objective Activate
     --------------------------------------------------------
     Restores a previously hidden Objective.

     Key Result visibility is preserved independently.
  ======================================================== */

  async function activateObjective(
    objectiveId: string
  ) {
    if (!identityLoaded) {
      return;
    }

    try {
      setError(null);

      const activated =
        await activateRetainSharedObjectiveAction(
          identityKey,
          objectiveId
        );

      setObjectives(
        (items) =>
          items.map(
            (objective) =>
              objective.id === activated.id
                ? {
                    ...objective,
                    ...activated,
                    isHidden: false,
                    keyResults:
                      objective.keyResults,
                  }
                : objective
          )
      );
    } catch (caughtError) {
      setError(
        caughtError instanceof Error
          ? caughtError.message
          : "Failed to activate Objective."
      );
    }
  }


  /* ========================================================
     Key Result Save
  ======================================================== */

  async function saveKeyResult(
    objectiveId: string,
    values: {
      title: string;
      target: unknown;
      measurementType:
        | "percentage"
        | "numeric"
        | "financial";
      scoringMethod:
        | "percent_into_period"
        | "percentage_of_target"
        | "display_only";
      scoringDirection: MemberKeyResultScoringDirection;
      weight?: number;
    }
  ) {
    if (!identityLoaded) {
      throw new Error("Shared identity is not loaded.");
    }

    const existing =
      objectives
        .flatMap(
          (objective) =>
            objective.keyResults
        )
        .find(
          (keyResult) =>
            keyResult.id ===
            editingKeyResultId
        );

    if (existing) {
      const updated =
        await updateRetainSharedKeyResultAction(
          identityKey,
          {
            keyResultId:
              existing.id,

            title:
              values.title,

            target:
              values.target,

            measurementType:
              values.measurementType,

            scoringMethod:
              values.scoringMethod,

            scoringDirection:
              values.scoringDirection,

            weight:
              values.weight,
          }
        );

      setObjectives(
        (items) =>
          items.map(
            (objective) =>
              objective.id ===
              objectiveId
                ? {
                    ...objective,

                    keyResults:
                      objective.keyResults.map(
                        (keyResult) =>
                          keyResult.id ===
                          updated.id
                            ? {
                                ...keyResult,
                                ...updated,
                                initiatives:
                                  keyResult.initiatives,
                              }
                            : keyResult
                      ),
                  }
                : objective
          )
      );
    } else {
      const created =
        await createRetainSharedKeyResultAction(
          identityKey,
          {
            objectiveId,

            title:
              values.title,

            target:
              values.target,

            measurementType:
              values.measurementType,

            scoringMethod:
              values.scoringMethod,

            scoringDirection:
              values.scoringDirection,

            weight:
              values.weight,
          }
        );

      setObjectives(
        (items) =>
          items.map(
            (objective) =>
              objective.id ===
              objectiveId
                ? {
                    ...objective,

                    keyResults: [
                      ...objective.keyResults,
                      created,
                    ],
                  }
                : objective
          )
      );
    }

    setAddingKeyResultObjectiveId(
      null
    );

    setEditingKeyResultId(
      null
    );
  }


  /* ========================================================
     Objective Reorder
     ----------------------------------------------------------
     Reorders the complete persistent Objective list so hidden
     Objectives retain their saved positions relative to one
     another. Visibility only filters presentation.
  ======================================================== */

  async function reorderObjectives(
    draggedId: string,
    targetId: string
  ) {
    if (
      !identityLoaded ||
      draggedId === targetId ||
      reorderingObjectives
    ) {
      return;
    }

    const ordered = [...objectives].sort(
      (a, b) => a.position - b.position
    );

    const draggedIndex = ordered.findIndex(
      (objective) => objective.id === draggedId
    );

    const targetIndex = ordered.findIndex(
      (objective) => objective.id === targetId
    );

    if (draggedIndex < 0 || targetIndex < 0) {
      return;
    }

    const [dragged] = ordered.splice(draggedIndex, 1);
    ordered.splice(targetIndex, 0, dragged);

    try {
      setError(null);
      setReorderingObjectives(true);

      const updated = await Promise.all(
        ordered.map((objective, index) =>
          updateRetainSharedObjectiveAction(
            identityKey,
            {
              objectiveId: objective.id,
              title: objective.title,
              description: objective.description ?? "",
              weight: objective.weight,
              position: index,
            }
          )
        )
      );

      const updatedById = new Map(
        updated.map((objective) => [objective.id, objective])
      );

      setObjectives((items) =>
        items
          .map((objective) => {
            const replacement = updatedById.get(objective.id);

            return replacement
              ? {
                  ...objective,
                  ...replacement,
                  keyResults: objective.keyResults,
                }
              : objective;
          })
          .sort((a, b) => a.position - b.position)
      );
    } catch (caughtError) {
      setError(
        caughtError instanceof Error
          ? caughtError.message
          : "Failed to reorder Objectives."
      );
      await loadWorkspace();
    } finally {
      setReorderingObjectives(false);
      setDraggedObjectiveId(null);
    }
  }


  /* ========================================================
     Key Result Reorder
  ======================================================== */

  async function reorderKeyResults(
    objectiveId: string,
    draggedKeyResultId: string,
    targetKeyResultId: string
  ) {
    if (
      !identityLoaded ||
      draggedKeyResultId ===
        targetKeyResultId
    ) {
      return;
    }

    const objective =
      objectives.find(
        (item) =>
          item.id ===
          objectiveId
      );

    if (!objective) {
      return;
    }

    const ordered =
      [...objective.keyResults]
        .sort(
          (a, b) =>
            a.position -
            b.position
        );

    const draggedIndex =
      ordered.findIndex(
        (keyResult) =>
          keyResult.id ===
          draggedKeyResultId
      );

    const targetIndex =
      ordered.findIndex(
        (keyResult) =>
          keyResult.id ===
          targetKeyResultId
      );

    if (
      draggedIndex < 0 ||
      targetIndex < 0
    ) {
      return;
    }

    const [
      dragged,
    ] = ordered.splice(
      draggedIndex,
      1
    );

    ordered.splice(
      targetIndex,
      0,
      dragged
    );

    try {
      setError(null);
      setReorderingObjectiveId(
        objectiveId
      );

      const updated =
        await Promise.all(
          ordered.map(
            (
              keyResult,
              index
            ) =>
              updateRetainSharedKeyResultAction(
                identityKey,
                {
                  keyResultId:
                    keyResult.id,

                  title:
                    keyResult.title,

                  target:
                    keyResult.target,

                  measurementType:
                    keyResult.measurementType,

                  scoringMethod:
                    keyResult.scoringMethod,

                  scoringDirection:
                    keyResult.scoringDirection ??
                    "higher_is_better",

                  weight:
                    keyResult.weight,

                  position:
                    index,
                }
              )
          )
        );

      setObjectives(
        (items) =>
          items.map(
            (item) =>
              item.id ===
              objectiveId
                ? {
                    ...item,

                    keyResults:
                      item.keyResults.map(
                        (keyResult) => {
                          const replacement =
                            updated.find(
                              (
                                candidate
                              ) =>
                                candidate.id ===
                                keyResult.id
                            );

                          return replacement
                            ? {
                                ...keyResult,
                                ...replacement,
                                initiatives:
                                  keyResult.initiatives,
                              }
                            : keyResult;
                        }
                      ).sort(
                        (a, b) =>
                          a.position -
                          b.position
                      ),
                  }
                : item
          )
      );
    } catch (caughtError) {
      setError(
        caughtError instanceof Error
          ? caughtError.message
          : "Failed to reorder Key Results."
      );
    } finally {
      setReorderingObjectiveId(
        null
      );

      setDraggedKeyResultId(
        null
      );
    }
  }


  /* ========================================================
     Key Result Move Between Objectives
  ======================================================== */

  async function moveKeyResultToObjective(
    keyResultId: string,
    destinationObjectiveId: string
  ) {
    if (!identityLoaded) {
      return;
    }

    const sourceObjective = objectives.find(
      (objective) =>
        objective.keyResults.some(
          (keyResult) => keyResult.id === keyResultId
        )
    );

    if (!sourceObjective) {
      return;
    }

    if (sourceObjective.id === destinationObjectiveId) {
      return;
    }

    const sourceKeyResult =
      sourceObjective.keyResults.find(
        (keyResult) => keyResult.id === keyResultId
      );

    if (!sourceKeyResult) {
      return;
    }

    try {
      setError(null);
      setReorderingObjectiveId(destinationObjectiveId);

      const movedKeyResult =
        await moveRetainSharedKeyResultAction(
          identityKey,
          keyResultId,
          destinationObjectiveId
        );

      setObjectives((items) =>
        items.map((objective) => {
          if (objective.id === sourceObjective.id) {
            return {
              ...objective,
              keyResults: objective.keyResults.filter(
                (keyResult) => keyResult.id !== keyResultId
              ),
            };
          }

          if (objective.id === destinationObjectiveId) {
            return {
              ...objective,
              keyResults: [
                ...objective.keyResults,
                {
                  ...movedKeyResult,
                  initiatives: sourceKeyResult.initiatives,
                },
              ].sort(
                (a, b) => a.position - b.position
              ),
            };
          }

          return objective;
        })
      );
    } catch (caughtError) {
      setError(
        caughtError instanceof Error
          ? caughtError.message
          : "Failed to move Key Result to the selected Objective."
      );
    } finally {
      setReorderingObjectiveId(null);
      setDraggedKeyResultId(null);
    }
  }

  async function handleKeyResultDrop(
    destinationObjectiveId: string,
    draggedId: string,
    targetKeyResultId?: string
  ) {
    const sourceObjective = objectives.find(
      (objective) =>
        objective.keyResults.some(
          (keyResult) => keyResult.id === draggedId
        )
    );

    if (!sourceObjective) {
      return;
    }

    if (sourceObjective.id !== destinationObjectiveId) {
      await moveKeyResultToObjective(
        draggedId,
        destinationObjectiveId
      );
      return;
    }

    if (targetKeyResultId) {
      await reorderKeyResults(
        destinationObjectiveId,
        draggedId,
        targetKeyResultId
      );
    }
  }


  /* ========================================================
     Key Result Hide
     --------------------------------------------------------
     Hiding a Key Result removes it from the active Member
     OKR view and future Runtime initialization.

     The persistent Key Result remains stored.
     Historical Runtime records are not modified.
  ======================================================== */

  async function hideKeyResult(
    keyResultId: string
  ) {
    if (!identityLoaded) {
      return;
    }

    try {
      setError(null);

      const hidden =
        await hideRetainSharedKeyResultAction(
          identityKey,
          keyResultId
        );

      setObjectives(
        (items) =>
          items.map(
            (objective) => ({
              ...objective,

              keyResults:
                objective.keyResults.map(
                  (keyResult) =>
                    keyResult.id ===
                    hidden.id
                      ? {
                          ...keyResult,
                          ...hidden,
                          isHidden:
                            true,
                          initiatives:
                            keyResult.initiatives,
                        }
                      : keyResult
                ),
            })
          )
      );
    } catch (caughtError) {
      setError(
        caughtError instanceof Error
          ? caughtError.message
          : "Failed to hide Key Result."
      );
    }
  }


  /* ========================================================
     Key Result Activate
     --------------------------------------------------------
     Restores a previously hidden Key Result to the active
     Member OKR list.
  ======================================================== */

  async function activateKeyResult(
    keyResultId: string
  ) {
    if (!identityLoaded) {
      return;
    }

    try {
      setError(null);

      const activated =
        await activateRetainSharedKeyResultAction(
          identityKey,
          keyResultId
        );

      setObjectives(
        (items) =>
          items.map(
            (objective) => ({
              ...objective,

              keyResults:
                objective.keyResults.map(
                  (keyResult) =>
                    keyResult.id ===
                    activated.id
                      ? {
                          ...keyResult,
                          ...activated,
                          isHidden:
                            false,
                          initiatives:
                            keyResult.initiatives,
                        }
                      : keyResult
                ),
            })
          )
      );
    } catch (caughtError) {
      setError(
        caughtError instanceof Error
          ? caughtError.message
          : "Failed to activate Key Result."
      );
    }
  }


  /* ========================================================
     Key Result Delete
  ======================================================== */

  async function deleteKeyResult(
    keyResultId: string
  ) {
    if (!identityLoaded) {
      return;
    }

    if (
      !window.confirm(
        "Delete this Key Result?"
      )
    ) {
      return;
    }

    try {
      setError(null);

      await deleteRetainSharedKeyResultAction(
        identityKey,
        keyResultId
      );

      setObjectives(
        (items) =>
          items.map(
            (objective) => ({
              ...objective,

              keyResults:
                objective.keyResults.filter(
                  (keyResult) =>
                    keyResult.id !==
                    keyResultId
                ),
            })
          )
      );
    } catch (caughtError) {
      setError(
        caughtError instanceof Error
          ? caughtError.message
          : "Failed to delete Key Result."
      );
    }
  }


  /* ========================================================
     Initiative Save
  ======================================================== */

  async function saveInitiative(
    keyResultId: string,
    text: string
  ) {
    if (!identityLoaded) {
      throw new Error("Shared identity is not loaded.");
    }

    const existing =
      objectives
        .flatMap(
          (objective) =>
            objective.keyResults
        )
        .flatMap(
          (keyResult) =>
            keyResult.initiatives
        )
        .find(
          (initiative) =>
            initiative.id ===
            editingInitiativeId
        );

    if (existing) {
      const updated =
        await updateRetainSharedInitiativeAction(
          identityKey,
          {
            initiativeId:
              existing.id,

            text:
              text.trim(),

            position:
              existing.position,
          }
        );

      setObjectives(
        (items) =>
          items.map(
            (objective) => ({
              ...objective,

              keyResults:
                objective.keyResults.map(
                  (keyResult) =>
                    keyResult.id ===
                    keyResultId
                      ? {
                          ...keyResult,

                          initiatives:
                            keyResult.initiatives.map(
                              (initiative) =>
                                initiative.id ===
                                updated.id
                                  ? updated
                                  : initiative
                            ),
                        }
                      : keyResult
                ),
            })
          )
      );
    } else {
      const existingInitiatives =
        objectives
          .flatMap(
            (objective) =>
              objective.keyResults
          )
          .find(
            (keyResult) =>
              keyResult.id ===
              keyResultId
          )
          ?.initiatives ?? [];

      const created =
        await createRetainSharedInitiativeAction(
          identityKey,
          {
            keyResultId,

            text:
              text.trim(),

            position:
              existingInitiatives.length,
          }
        );

      setObjectives(
        (items) =>
          items.map(
            (objective) => ({
              ...objective,

              keyResults:
                objective.keyResults.map(
                  (keyResult) =>
                    keyResult.id ===
                    keyResultId
                      ? {
                          ...keyResult,

                          initiatives: [
                            ...keyResult.initiatives,
                            created,
                          ],
                        }
                      : keyResult
                ),
            })
          )
      );
    }

    setAddingInitiativeKeyResultId(
      null
    );

    setEditingInitiativeId(
      null
    );
  }


  /* ========================================================
     Initiative Delete
  ======================================================== */

  async function deleteInitiative(
    initiativeId: string
  ) {
    if (!identityLoaded) {
      return;
    }

    if (
      !window.confirm(
        "Delete this Initiative?"
      )
    ) {
      return;
    }

    try {
      setError(null);

      await deleteRetainSharedInitiativeAction(
        identityKey,
        initiativeId
      );

      setObjectives(
        (items) =>
          items.map(
            (objective) => ({
              ...objective,

              keyResults:
                objective.keyResults.map(
                  (keyResult) => ({
                    ...keyResult,

                    initiatives:
                      keyResult.initiatives.filter(
                        (initiative) =>
                          initiative.id !==
                          initiativeId
                      ),
                  })
                ),
            })
          )
      );
    } catch (caughtError) {
      setError(
        caughtError instanceof Error
          ? caughtError.message
          : "Failed to delete Initiative."
      );
    }
  }


  /* ========================================================
     Loading State
  ======================================================== */

  if (loading) {
    return (
      <main className="min-h-screen bg-gray-50 px-8 py-10">
        <div className="mx-auto max-w-6xl">
          <section className="rounded-xl border bg-white p-8 text-center shadow-sm">
            <p className="text-sm text-muted-foreground">
              Loading shared identity OKRs...
            </p>
          </section>
        </div>
      </main>
    );
  }


  /* ========================================================
     Error State
  ======================================================== */

  if (!identityLoaded) {
    return (
      <main className="min-h-screen bg-gray-50 px-8 py-10">
        <div className="mx-auto max-w-6xl space-y-6">

          <button
            type="button"
            onClick={() =>
              window.history.back()
            }
            className="rounded-md border bg-white px-3 py-2 text-sm"
          >
            Back to Shared Identities
          </button>

          <section className="rounded-xl border bg-white p-8 shadow-sm">
            <h1 className="text-xl font-semibold">
              Unable to open shared identity OKRs
            </h1>

            <p className="mt-2 text-sm text-red-600">
              {error ??
                "Shared Identity OKRs could not be loaded."}
            </p>
          </section>
        </div>
      </main>
    );
  }


  /* ========================================================
     Derived Objective Visibility
  ======================================================== */

  const hiddenObjectiveCount =
    objectives.filter(
      (objective) =>
        objective.isHidden
    ).length;

  const visibleObjectives =
    objectives
      .filter(
        (objective) =>
          showHiddenObjectives
            ? true
            : !objective.isHidden
      )
      .sort(
        (a, b) =>
          a.position - b.position
      );


  /* ========================================================
     Derived Key Result Visibility
  ======================================================== */

  const hiddenKeyResultCount =
    objectives.reduce(
      (count, objective) =>
        count +
        objective.keyResults.filter(
          (keyResult) =>
            keyResult.isHidden
        ).length,
      0
    );

  const activeKeyResultCount =
    objectives.reduce(
      (count, objective) =>
        count +
        objective.keyResults.filter(
          (keyResult) =>
            !keyResult.isHidden
        ).length,
      0
    );


  /* ========================================================
     Workspace
  ======================================================== */

  return (
    <main className="min-h-screen bg-gray-50 px-8 py-10">
      <div className="mx-auto max-w-6xl space-y-6">

        {/* ==================================================
            Member Header
        ================================================== */}

        <section className="rounded-xl border bg-white p-6 shadow-sm">
          <button
            type="button"
            onClick={() =>
              window.history.back()
            }
            className="mb-4 rounded-md border px-3 py-1.5 text-sm"
          >
            Back to Shared Identities
          </button>

          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                Shared Identity OKRs
              </p>

              <h1 className="mt-1 text-2xl font-semibold">
                {identityLabel}
              </h1>

              <p className="mt-1 text-sm text-muted-foreground">
                RETAIN shared performance identity
              </p>
            </div>

            <div className="rounded-lg bg-gray-100 px-4 py-3 text-right">
              <p className="text-xs uppercase tracking-wide text-muted-foreground">
                Objectives
              </p>

              <p className="mt-1 text-2xl font-semibold">
                {visibleObjectives.length}
              </p>
            </div>
          </div>
        </section>


        {/* ==================================================
            Error
        ================================================== */}

        {error && (
          <div className="rounded-lg border border-red-200 bg-red-50 p-4">
            <p className="text-sm text-red-700">
              {error}
            </p>
          </div>
        )}


        {/* ==================================================
            Objectives Toolbar
        ================================================== */}

        <section className="flex items-center justify-between rounded-xl border bg-white p-4 shadow-sm">
          <div>
            <h2 className="font-semibold">
              Objectives
            </h2>

            <p className="mt-1 text-sm text-muted-foreground">
              Manage this identity's persistent Objectives,
              Key Results, and Initiatives.
            </p>
          </div>

          <button
            type="button"
            className="rounded-md bg-black px-4 py-2 text-sm font-medium text-white"
            onClick={() => {
              setAddingObjective(
                true
              );

              setEditingObjectiveId(
                null
              );
            }}
          >
            + Add Objective
          </button>
        </section>


        {/* ==================================================
            Hidden Objectives Toolbar
        ================================================== */}

        {hiddenObjectiveCount > 0 && (
          <section className="flex items-center justify-between rounded-xl border bg-white px-4 py-3 shadow-sm">
            <div>
              <p className="text-sm font-medium">
                Hidden Objectives
              </p>

              <p className="mt-1 text-xs text-muted-foreground">
                {hiddenObjectiveCount} hidden Objective
                {hiddenObjectiveCount === 1
                  ? ""
                  : "s"} are preserved for historical records.
              </p>
            </div>

            <button
              type="button"
              className="rounded-md border px-3 py-1.5 text-sm"
              onClick={() =>
                setShowHiddenObjectives(
                  (visible) => !visible
                )
              }
            >
              {showHiddenObjectives
                ? "Hide Hidden Objectives"
                : "Show Hidden Objectives"}
            </button>
          </section>
        )}


        {/* ==================================================
            Hidden Key Results Toolbar
        ================================================== */}

        {hiddenKeyResultCount > 0 && (
          <section className="flex items-center justify-between rounded-xl border bg-white px-4 py-3 shadow-sm">
            <div>
              <p className="text-sm font-medium">
                Hidden Key Results
              </p>

              <p className="mt-1 text-xs text-muted-foreground">
                {hiddenKeyResultCount} hidden Key Result
                {hiddenKeyResultCount === 1
                  ? ""
                  : "s"} are preserved for historical records.
              </p>
            </div>

            <button
              type="button"
              className="rounded-md border px-3 py-1.5 text-sm"
              onClick={() =>
                setShowHiddenKeyResults(
                  (visible) => !visible
                )
              }
            >
              {showHiddenKeyResults
                ? "Hide Hidden Key Results"
                : "Show Hidden Key Results"}
            </button>
          </section>
        )}


        {/* ==================================================
            Add Objective
        ================================================== */}

        {addingObjective && (
          <ObjectiveForm
            onSave={saveObjective}
            onCancel={() =>
              setAddingObjective(
                false
              )
            }
          />
        )}


        {/* ==================================================
            Empty State
        ================================================== */}

        {visibleObjectives.length === 0 &&
          !addingObjective && (
            <section className="rounded-xl border bg-white p-8 text-center shadow-sm">
              <h2 className="font-semibold">
                {objectives.length === 0
                  ? "No Objectives yet"
                  : "No Active Objectives"}
              </h2>

              <p className="mt-2 text-sm text-muted-foreground">
                {objectives.length === 0
                  ? "Add an Objective to start building this identity's OKRs."
                  : "All Objectives are currently hidden. Use Show Hidden Objectives to recover them."}
              </p>
            </section>
          )}


        {/* ==================================================
            Objective List
        ================================================== */}

        <section className="space-y-5">
          {visibleObjectives.map(
            (objective) => (
              <section
                key={
                  objective.id
                }
                draggable={
                  !reorderingObjectives &&
                  reorderingObjectiveId !== objective.id
                }
                onDragStart={(event) => {
                  if (reorderingObjectiveId) {
                    event.preventDefault();
                    return;
                  }

                  event.dataTransfer.effectAllowed = "move";
                  setDraggedObjectiveId(objective.id);
                }}
                onDragOver={(event) => {
                  if (draggedObjectiveId || draggedKeyResultId) {
                    event.preventDefault();
                    event.dataTransfer.dropEffect = "move";
                  }
                }}
                onDrop={(event) => {
                  event.preventDefault();
                  event.stopPropagation();

                  if (draggedObjectiveId) {
                    void reorderObjectives(
                      draggedObjectiveId,
                      objective.id
                    );
                  } else if (draggedKeyResultId) {
                    void moveKeyResultToObjective(
                      draggedKeyResultId,
                      objective.id
                    );
                  }
                }}
                onDragEnd={() => {
                  setDraggedObjectiveId(null);
                }}
                className={`rounded-xl border bg-white p-6 shadow-sm ${
                  draggedObjectiveId === objective.id
                    ? "opacity-60"
                    : ""
                }`}
              >

                {/* ==========================================
                    Objective Editor
                ========================================== */}

                {editingObjectiveId ===
                objective.id ? (
                  <ObjectiveForm
                    objective={
                      objective
                    }
                    onSave={
                      saveObjective
                    }
                    onCancel={() =>
                      setEditingObjectiveId(
                        null
                      )
                    }
                  />
                ) : (
                  <>
                    <div className="flex items-start justify-between gap-4">
                      <div>
                        <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                          Objective{" "}
                          {objective.position +
                            1}
                        </p>

                        <div className="mt-1 flex items-center gap-2">
                          <h2 className="text-lg font-semibold">
                            {
                              objective.title
                            }
                          </h2>

                          {objective.isHidden && (
                            <span className="rounded-full bg-gray-100 px-2 py-0.5 text-xs font-medium text-gray-600">
                              Hidden
                            </span>
                          )}
                        </div>

                        {objective.description && (
                          <p className="mt-2 text-sm text-muted-foreground">
                            {
                              objective.description
                            }
                          </p>
                        )}
                      </div>

                      <div className="flex gap-2">
                        <button
                          type="button"
                          className="rounded-md border px-3 py-1.5 text-sm"
                          onClick={() =>
                            setEditingObjectiveId(
                              objective.id
                            )
                          }
                        >
                          Edit
                        </button>

                        <button
                          type="button"
                          className="rounded-md border px-3 py-1.5 text-sm"
                          onClick={() =>
                            objective.isHidden
                              ? void activateObjective(
                                  objective.id
                                )
                              : void hideObjective(
                                  objective.id
                                )
                          }
                        >
                          {objective.isHidden
                            ? "Activate"
                            : "Hide"}
                        </button>

                        <button
                          type="button"
                          className="rounded-md border px-3 py-1.5 text-sm text-red-600"
                          onClick={() =>
                            void deleteObjective(
                              objective.id
                            )
                          }
                        >
                          Delete
                        </button>
                      </div>
                    </div>


                    {/* ======================================
                        Key Results Header
                    ====================================== */}

                    <div className="mt-6 flex items-center justify-between">
                      <div>
                        <h3 className="font-medium">
                          Key Results
                        </h3>

                        <p className="mt-1 text-xs text-muted-foreground">
                          {objective.keyResults.filter(
                            (keyResult) =>
                              !keyResult.isHidden
                          ).length} active Key Result
                          {objective.keyResults.filter(
                            (keyResult) =>
                              !keyResult.isHidden
                          ).length === 1
                            ? ""
                            : "s"}
                        </p>
                      </div>

                      <button
                        type="button"
                        className="rounded-md border px-3 py-1.5 text-sm"
                        onClick={() => {
                          setAddingKeyResultObjectiveId(
                            objective.id
                          );

                          setEditingKeyResultId(
                            null
                          );
                        }}
                      >
                        + Add Key Result
                      </button>
                    </div>


                    {/* ======================================
                        Add Key Result
                    ====================================== */}

                    {addingKeyResultObjectiveId ===
                      objective.id && (
                      <div className="mt-4">
                        <KeyResultEditor
                          onCancel={() =>
                            setAddingKeyResultObjectiveId(
                              null
                            )
                          }
                          onSave={(
                            values
                          ) =>
                            saveKeyResult(
                              objective.id,
                              values
                            )
                          }
                        />
                      </div>
                    )}


                    {/* ======================================
                        Key Result List
                    ====================================== */}

                    <div className="mt-4 space-y-4">
                      {objective.keyResults
                        .filter(
                          (keyResult) =>
                            showHiddenKeyResults
                              ? true
                              : !keyResult.isHidden
                        )
                        .sort(
                          (a, b) =>
                            a.position -
                            b.position
                        )
                        .map(
                          (keyResult) => (
                            <div
                              key={
                                keyResult.id
                              }
                              draggable={
                                reorderingObjectiveId !==
                                  objective.id
                              }
                              onDragStart={(event) => {
                                event.stopPropagation();
                                event.dataTransfer.effectAllowed = "move";
                                setDraggedKeyResultId(
                                  keyResult.id
                                );
                              }}
                              onDragOver={(event) =>
                                event.preventDefault()
                              }
                              onDrop={(event) => {
                                event.preventDefault();
                                event.stopPropagation();

                                if (
                                  draggedKeyResultId
                                ) {
                                  void handleKeyResultDrop(
                                    objective.id,
                                    draggedKeyResultId,
                                    keyResult.id
                                  );
                                }
                              }}
                              onDragEnd={(event) => {
                                event.stopPropagation();
                                setDraggedKeyResultId(null);
                              }}
                              className={
                                keyResult.isHidden
                                  ? "rounded-lg border border-dashed bg-gray-100 p-4 opacity-80"
                                  : "rounded-lg border bg-gray-50 p-4"
                              }
                            >

                              {editingKeyResultId ===
                              keyResult.id ? (
                                <KeyResultEditor
                                  keyResult={
                                    keyResult
                                  }
                                  onCancel={() =>
                                    setEditingKeyResultId(
                                      null
                                    )
                                  }
                                  onSave={(
                                    values
                                  ) =>
                                    saveKeyResult(
                                      objective.id,
                                      values
                                    )
                                  }
                                />
                              ) : (
                                <>
                                  <div className="flex items-start justify-between gap-4">
                                    <div className="min-w-0">
                                      <div className="flex items-center gap-2">
                                        <p className="font-medium">
                                          {
                                            keyResult.title
                                          }
                                        </p>

                                        {keyResult.isHidden && (
                                          <span className="rounded-full bg-gray-200 px-2 py-0.5 text-xs font-medium text-gray-600">
                                            Hidden
                                          </span>
                                        )}
                                      </div>

                                      <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
                                        <span>
                                          Target:{" "}
                                          {String(
                                            keyResult.target ??
                                              ""
                                          )}
                                        </span>

                                        <span>
                                          Measurement:{" "}
                                          {keyResult.measurementType ??
                                            "numeric"}
                                        </span>

                                        <span>
                                          Scoring:{" "}
                                          {keyResult.scoringMethod ??
                                            "percent_into_period"}
                                        </span>

                                        <span>
                                          Direction:{" "}
                                          {(keyResult.scoringDirection ??
                                            "higher_is_better") ===
                                          "lower_is_better"
                                            ? "Lower is Better"
                                            : "Higher is Better"}
                                        </span>
                                      </div>
                                    </div>

                                    <div className="flex shrink-0 gap-2">
                                      <button
                                        type="button"
                                        className="rounded-md border px-3 py-1.5 text-sm"
                                        onClick={() =>
                                          setEditingKeyResultId(
                                            keyResult.id
                                          )
                                        }
                                      >
                                        Edit
                                      </button>

                                      <button
                                        type="button"
                                        className="rounded-md border px-3 py-1.5 text-sm"
                                        onClick={() =>
                                          keyResult.isHidden
                                            ? void activateKeyResult(
                                                keyResult.id
                                              )
                                            : void hideKeyResult(
                                                keyResult.id
                                              )
                                        }
                                      >
                                        {keyResult.isHidden
                                          ? "Activate"
                                          : "Hide"}
                                      </button>

                                      <button
                                        type="button"
                                        className="rounded-md border px-3 py-1.5 text-sm text-red-600"
                                        onClick={() =>
                                          void deleteKeyResult(
                                            keyResult.id
                                          )
                                        }
                                      >
                                        Delete
                                      </button>
                                    </div>
                                  </div>


                                  {/* ==============================
                                      Initiatives
                                  ============================== */}

                                  <div className="mt-4 rounded-lg border bg-white p-4">
                                    <div className="flex items-center justify-between">
                                      <div>
                                        <h4 className="text-sm font-medium">
                                          Initiatives
                                        </h4>

                                        <p className="mt-1 text-xs text-muted-foreground">
                                          Supporting work for this Key Result.
                                        </p>
                                      </div>

                                      <button
                                        type="button"
                                        className="rounded-md border px-3 py-1.5 text-sm"
                                        onClick={() => {
                                          setAddingInitiativeKeyResultId(
                                            keyResult.id
                                          );

                                          setEditingInitiativeId(
                                            null
                                          );
                                        }}
                                      >
                                        + Add Initiative
                                      </button>
                                    </div>


                                    {addingInitiativeKeyResultId ===
                                      keyResult.id && (
                                      <div className="mt-4">
                                        <InitiativeEditor
                                          onCancel={() =>
                                            setAddingInitiativeKeyResultId(
                                              null
                                            )
                                          }
                                          onSave={(
                                            text
                                          ) =>
                                            saveInitiative(
                                              keyResult.id,
                                              text
                                            )
                                          }
                                        />
                                      </div>
                                    )}


                                    <div className="mt-4 space-y-3">
                                      {keyResult.initiatives
                                        .sort(
                                          (a, b) =>
                                            a.position -
                                            b.position
                                        )
                                        .map(
                                          (initiative) => (
                                            <div
                                              key={
                                                initiative.id
                                              }
                                              className="rounded-md border bg-gray-50 p-3"
                                            >
                                              {editingInitiativeId ===
initiative.id ? (
  <InitiativeEditor
    initialText={
      initiative.text
    }
    onCancel={() =>
      setEditingInitiativeId(
        null
      )
    }
                                                  onSave={(
                                                    text
                                                  ) =>
                                                    saveInitiative(
                                                      keyResult.id,
                                                      text
                                                    )
                                                  }
                                                />
                                              ) : (
                                                <div className="flex items-start justify-between gap-4">
                                                  <p className="text-sm">
                                                    {
                                                      initiative.text
                                                    }
                                                  </p>

                                                  <div className="flex shrink-0 gap-2">
                                                    <button
                                                      type="button"
                                                      className="rounded-md border px-3 py-1.5 text-sm"
                                                      onClick={() =>
                                                        setEditingInitiativeId(
                                                          initiative.id
                                                        )
                                                      }
                                                    >
                                                      Edit
                                                    </button>

                                                    <button
                                                      type="button"
                                                      className="rounded-md border px-3 py-1.5 text-sm text-red-600"
                                                      onClick={() =>
                                                        void deleteInitiative(
                                                          initiative.id
                                                        )
                                                      }
                                                    >
                                                      Delete
                                                    </button>
                                                  </div>
                                                </div>
                                              )}
                                            </div>
                                          )
                                        )}
                                    </div>
                                  </div>
                                </>
                              )}
                            </div>
                          )
                        )}
                    </div>
                  </>
                )}
              </section>
            )
          )}
        </section>
      </div>
    </main>
  );
}