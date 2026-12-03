
import type { PerformanceInstance } from "@/lib/domain/performanceinstance";
import type { MemberObjective } from "@/lib/domain/memberokr";

import {
  createPerformanceInstanceObjective,
  findPerformanceInstanceObjectives,
} from "@/lib/repositories/performanceinstanceobjectiverepository";

import {
  createPerformanceInstanceKeyResult,
  findPerformanceInstanceKeyResults,
  updatePerformanceInstanceKeyResult,
} from "@/lib/repositories/performanceinstancekeyresultrepository";

import {
  createPerformanceInstanceInitiative,
  findPerformanceInstanceInitiativesByKeyResults,
} from "@/lib/repositories/performanceinstanceinitiativerepository";

import {
  findKeyResultProgressByPerformanceInstance,
  createKeyResultProgress,
} from "@/lib/repositories/keyresultprogressrepository";

/* ==========================================================
   Initialize Member Performance Instance

   Member OKRs own employee performance definitions.
   Runtime owns monthly execution and historical records.

   Existing Runtime KR configuration is synchronized from
   Member OKRs, but progress, scores, and comments are not
   overwritten by this configuration update.

   IMPORTANT:
   Configuration synchronization must only be invoked for
   the active month's Runtime instance. Historical snapshots
   must retain their original configuration.
========================================================== */

export async function initializeMemberPerformanceInstance(
  performanceInstance: PerformanceInstance,
  objectives: MemberObjective[]
) {
  const [
    objectivesResult,
    keyResultsResult,
    progressResult,
  ] = await Promise.allSettled([
    findPerformanceInstanceObjectives(
      performanceInstance.id
    ),
    findPerformanceInstanceKeyResults(
      performanceInstance.id
    ),
    findKeyResultProgressByPerformanceInstance(
      performanceInstance.id
    ),
  ]);

  // Preserve the original read/error precedence while allowing
  // all three independent reads to execute concurrently.
  if (objectivesResult.status === "rejected") {
    throw objectivesResult.reason;
  }

  if (keyResultsResult.status === "rejected") {
    throw keyResultsResult.reason;
  }

  if (progressResult.status === "rejected") {
    throw progressResult.reason;
  }

  const existingObjectives = objectivesResult.value;
  const existingKeyResults = keyResultsResult.value;
  const existingProgress = progressResult.value;

  /* ========================================================
     Load Existing Initiatives in One Request

     Only existing Runtime Key Results that correspond to
     visible Member Key Results need initiative reconciliation.
     Newly-created Runtime Key Results cannot have existing
     initiative rows from this initialization pass.
  ======================================================== */

  const activeSourceKeyResultIds = new Set(
    objectives
      .filter((objective) => !objective.isHidden)
      .flatMap((objective) =>
        objective.keyResults
          .filter((keyResult) => !keyResult.isHidden)
          .map((keyResult) => keyResult.id)
      )
  );

  const existingRuntimeKeyResultIds = existingKeyResults
    .filter(
      (keyResult) =>
        typeof keyResult.sourceKeyResultId === "string" &&
        activeSourceKeyResultIds.has(keyResult.sourceKeyResultId)
    )
    .map((keyResult) => keyResult.id);

  const existingInitiatives =
    await findPerformanceInstanceInitiativesByKeyResults(
      existingRuntimeKeyResultIds
    );

  const existingInitiativeIdsByKeyResultId =
    new Map<string, Set<string>>();

  for (const initiative of existingInitiatives) {
    if (!initiative.sourceInitiativeId) {
      continue;
    }

    const sourceInitiativeIds =
      existingInitiativeIdsByKeyResultId.get(
        initiative.performanceInstanceKeyResultId
      ) ?? new Set<string>();

    sourceInitiativeIds.add(initiative.sourceInitiativeId);

    existingInitiativeIdsByKeyResultId.set(
      initiative.performanceInstanceKeyResultId,
      sourceInitiativeIds
    );
  }

  const objectiveBySourceId = new Map(
    existingObjectives.map((objective) => [
      objective.sourceObjectiveId,
      objective,
    ])
  );

  const keyResultBySourceId = new Map(
    existingKeyResults
      .filter(
        (keyResult) =>
          keyResult.sourceKeyResultId
      )
      .map((keyResult) => [
        keyResult.sourceKeyResultId!,
        keyResult,
      ])
  );

  const progressBySourceKeyResultId = new Map(
    existingProgress.map((progress) => [
      progress.keyResultId,
      progress,
    ])
  );

  const createdProgress = [];

  for (
    let objectivePosition = 0;
    objectivePosition < objectives.length;
    objectivePosition++
  ) {
    const objective = objectives[objectivePosition];

    if (objective.isHidden) {
      continue;
    }

    const activeKeyResults =
      objective.keyResults.filter(
        (keyResult) => !keyResult.isHidden
      );

    if (activeKeyResults.length === 0) {
      continue;
    }

    let instanceObjective =
      objectiveBySourceId.get(objective.id);

    if (!instanceObjective) {
      instanceObjective =
        await createPerformanceInstanceObjective({
          performanceInstanceId:
            performanceInstance.id,
          sourceObjectiveId:
            objective.id,
          title:
            objective.title,
          description:
            objective.description,
          weight:
            objective.weight,
          position:
            objectivePosition,
        });

      objectiveBySourceId.set(
        objective.id,
        instanceObjective
      );
    }

    for (
      let keyResultPosition = 0;
      keyResultPosition < activeKeyResults.length;
      keyResultPosition++
    ) {
      const keyResult =
        activeKeyResults[keyResultPosition];

      let instanceKeyResult =
        keyResultBySourceId.get(keyResult.id);

      if (!instanceKeyResult) {
        instanceKeyResult =
          await createPerformanceInstanceKeyResult({
            performanceInstanceId:
              performanceInstance.id,
            performanceInstanceObjectiveId:
              instanceObjective.id,
            sourceKeyResultId:
              keyResult.id,
            title:
              keyResult.title,
            target:
              keyResult.target,
            weight:
              keyResult.weight,
            measurementType:
              keyResult.measurementType,
            scoringMethod:
              keyResult.scoringMethod,
            scoringDirection:
              keyResult.scoringDirection,
            position:
              keyResultPosition,
          });

        keyResultBySourceId.set(
          keyResult.id,
          instanceKeyResult
        );
      } else {
        const configurationChanged =
          instanceKeyResult.performanceInstanceObjectiveId !==
            instanceObjective.id ||
          instanceKeyResult.title !==
            keyResult.title ||
          String(instanceKeyResult.target ?? "") !==
            String(keyResult.target ?? "") ||
          instanceKeyResult.weight !==
            keyResult.weight ||
          instanceKeyResult.measurementType !==
            keyResult.measurementType ||
          instanceKeyResult.scoringMethod !==
            keyResult.scoringMethod ||
          instanceKeyResult.scoringDirection !==
            keyResult.scoringDirection ||
          instanceKeyResult.position !==
            keyResultPosition;

        if (configurationChanged) {
          instanceKeyResult =
            await updatePerformanceInstanceKeyResult({
              performanceInstanceId:
                performanceInstance.id,
              keyResultId:
                instanceKeyResult.id,
              performanceInstanceObjectiveId:
                instanceObjective.id,
              title:
                keyResult.title,
              target:
                keyResult.target,
              weight:
                keyResult.weight,
              measurementType:
                keyResult.measurementType,
              scoringMethod:
                keyResult.scoringMethod,
              scoringDirection:
                keyResult.scoringDirection,
              position:
                keyResultPosition,
            });

          keyResultBySourceId.set(
            keyResult.id,
            instanceKeyResult
          );
        }
      }

      const initiatives =
        keyResult.initiatives ?? [];

      const existingInitiativeIds =
        existingInitiativeIdsByKeyResultId.get(
          instanceKeyResult.id
        ) ?? new Set<string>();

      for (
        let initiativePosition = 0;
        initiativePosition < initiatives.length;
        initiativePosition++
      ) {
        const initiative =
          initiatives[initiativePosition];

        if (
          existingInitiativeIds.has(
            initiative.id
          )
        ) {
          continue;
        }

        await createPerformanceInstanceInitiative({
          performanceInstanceKeyResultId:
            instanceKeyResult.id,
          sourceInitiativeId:
            initiative.id,
          text:
            initiative.text,
          position:
            initiativePosition,
        });
      }

      const existing =
        progressBySourceKeyResultId.get(
          keyResult.id
        );

      if (existing) {
        continue;
      }

      const progress =
        await createKeyResultProgress({
          performanceInstanceId:
            performanceInstance.id,
          performanceInstanceKeyResultId:
            instanceKeyResult.id,
          objectiveId:
            objective.id,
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

      createdProgress.push(progress);
    }
  }

  return createdProgress;
}
