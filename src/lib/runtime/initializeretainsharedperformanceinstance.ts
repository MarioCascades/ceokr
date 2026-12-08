/**
 * ==========================================================
 * Headwaters Performance Platform
 *
 * RETAIN Shared Performance Instance Initializer
 * ----------------------------------------------------------
 * Creates and synchronizes monthly Runtime snapshots for
 * RETAIN's non-login shared performance identities.
 *
 * This is a dedicated server-only path. It does not use or
 * modify the existing member Runtime repositories.
 *
 * The caller must first validate the signed-in actor and
 * selected RETAIN identity through the shared authorization
 * service. This initializer repeats that authorization at
 * its own boundary before using the service-role client.
 *
 * Existing progress values, scores, confidence, comments,
 * and statuses are never overwritten during configuration
 * synchronization.
 *
 * Historical snapshot configuration must not be synchronized.
 * The execution service is responsible for calling this only
 * for the active performance month.
 * ==========================================================
 */

import "server-only";

import { supabaseAdmin } from "@/lib/supabase/admin";

import {
  loadRetainSharedPerformanceIdentity,
} from "@/services/retainsharedperformanceidentityservice";

import type {
  RetainSharedPerformanceIdentityKey,
} from "@/services/retainsharedperformanceauthorization";

import {
  loadRetainSharedPerformanceOKRs,
  type RetainSharedPerformanceObjective,
} from "@/lib/repositories/retainsharedperformanceidentityrepository";

interface InstanceObjectiveRecord {
  id: string;
  performance_instance_id: string;
  source_objective_id: string | null;
  title: string;
  description: string | null;
  weight: number | null;
  position: number;
}

interface InstanceKeyResultRecord {
  id: string;
  performance_instance_id: string;
  performance_instance_objective_id: string;
  source_key_result_id: string | null;
  title: string;
  target: unknown;
  weight: number | null;
  measurement_type: string | null;
  scoring_method: string | null;
  scoring_direction: string | null;
  position: number;
}

interface ProgressRecord {
  id: string;
  performance_instance_id: string;
  performance_instance_key_result_id: string | null;
  objective_id: string;
  key_result_id: string;
}

interface InitiativeRecord {
  id: string;
  performance_instance_key_result_id: string;
  source_initiative_id: string | null;
  text: string;
  position: number;
}

function throwDatabaseError(
  operation: string,
  error: { message: string } | null
): void {
  if (error) {
    throw new Error(`${operation}: ${error.message}`);
  }
}

/**
 * Initialize or synchronize the snapshot tree for one
 * authorized RETAIN shared identity and monthly instance.
 *
 * This function intentionally does not create the
 * Performance Instance itself. That is handled by the
 * shared execution service.
 */
export async function initializeRetainSharedPerformanceInstance(
  identityKey: RetainSharedPerformanceIdentityKey,
  performanceInstanceId: string
): Promise<void> {
  if (!performanceInstanceId.trim()) {
    throw new Error("Performance Instance ID is required.");
  }

  // Revalidate the actor and identity at this privileged boundary.
  const access =
    await loadRetainSharedPerformanceIdentity(identityKey);

  const instanceResult = await supabaseAdmin
    .from("performance_instances")
    .select("*")
    .eq("id", performanceInstanceId)
    .eq("organization_id", access.identity.organization_id)
    .eq("performance_identity_id", access.identity.id)
    .maybeSingle();

  throwDatabaseError(
    "Failed to validate the RETAIN shared Performance Instance",
    instanceResult.error
  );

  if (!instanceResult.data) {
    throw new Error(
      "The Performance Instance does not belong to the selected RETAIN shared identity."
    );
  }

  const sourceObjectives =
    await loadRetainSharedPerformanceOKRs(identityKey);

  const [
    objectivesResult,
    keyResultsResult,
    progressResult,
  ] = await Promise.all([
    supabaseAdmin
      .from("performance_instance_objectives")
      .select("*")
      .eq("performance_instance_id", performanceInstanceId)
      .order("position", { ascending: true }),

    supabaseAdmin
      .from("performance_instance_key_results")
      .select("*")
      .eq("performance_instance_id", performanceInstanceId)
      .order("position", { ascending: true }),

    supabaseAdmin
      .from("key_result_progress")
      .select("*")
      .eq("performance_instance_id", performanceInstanceId)
      .order("created_at", { ascending: true }),
  ]);

  throwDatabaseError(
    "Failed to load RETAIN Runtime Objectives",
    objectivesResult.error
  );
  throwDatabaseError(
    "Failed to load RETAIN Runtime Key Results",
    keyResultsResult.error
  );
  throwDatabaseError(
    "Failed to load RETAIN Runtime progress",
    progressResult.error
  );

  const existingObjectives =
    (objectivesResult.data ?? []) as InstanceObjectiveRecord[];

  const existingKeyResults =
    (keyResultsResult.data ?? []) as InstanceKeyResultRecord[];

  const existingProgress =
    (progressResult.data ?? []) as ProgressRecord[];

  const activeSourceKeyResultIds = new Set(
    sourceObjectives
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
        typeof keyResult.source_key_result_id === "string" &&
        activeSourceKeyResultIds.has(keyResult.source_key_result_id)
    )
    .map((keyResult) => keyResult.id);

  let existingInitiatives: InitiativeRecord[] = [];

  if (existingRuntimeKeyResultIds.length > 0) {
    const initiativeResult = await supabaseAdmin
      .from("performance_instance_initiatives")
      .select("*")
      .in(
        "performance_instance_key_result_id",
        existingRuntimeKeyResultIds
      )
      .order("position", { ascending: true });

    throwDatabaseError(
      "Failed to load RETAIN Runtime Initiatives",
      initiativeResult.error
    );

    existingInitiatives =
      (initiativeResult.data ?? []) as InitiativeRecord[];
  }

  const existingInitiativeIdsByKeyResultId =
    new Map<string, Set<string>>();

  for (const initiative of existingInitiatives) {
    if (!initiative.source_initiative_id) {
      continue;
    }

    const sourceIds =
      existingInitiativeIdsByKeyResultId.get(
        initiative.performance_instance_key_result_id
      ) ?? new Set<string>();

    sourceIds.add(initiative.source_initiative_id);

    existingInitiativeIdsByKeyResultId.set(
      initiative.performance_instance_key_result_id,
      sourceIds
    );
  }

  const objectiveBySourceId = new Map(
    existingObjectives
      .filter((objective) => objective.source_objective_id)
      .map((objective) => [
        objective.source_objective_id as string,
        objective,
      ])
  );

  const keyResultBySourceId = new Map(
    existingKeyResults
      .filter((keyResult) => keyResult.source_key_result_id)
      .map((keyResult) => [
        keyResult.source_key_result_id as string,
        keyResult,
      ])
  );

  const progressBySourceKeyResultId = new Map(
    existingProgress.map((progress) => [
      progress.key_result_id,
      progress,
    ])
  );

  for (
    let objectivePosition = 0;
    objectivePosition < sourceObjectives.length;
    objectivePosition++
  ) {
    const objective = sourceObjectives[objectivePosition];

    if (objective.isHidden) {
      continue;
    }

    const activeKeyResults =
      objective.keyResults.filter((keyResult) => !keyResult.isHidden);

    if (activeKeyResults.length === 0) {
      continue;
    }

    let instanceObjective =
      objectiveBySourceId.get(objective.id);

    if (!instanceObjective) {
      const createObjectiveResult = await supabaseAdmin
        .from("performance_instance_objectives")
        .insert({
          performance_instance_id: performanceInstanceId,
          source_objective_id: objective.id,
          title: objective.title,
          description: objective.description ?? null,
          weight: objective.weight ?? null,
          position: objectivePosition,
        })
        .select("*")
        .single();

      throwDatabaseError(
        "Failed to create RETAIN Runtime Objective",
        createObjectiveResult.error
      );

      instanceObjective =
        createObjectiveResult.data as InstanceObjectiveRecord;

      objectiveBySourceId.set(objective.id, instanceObjective);
    }

    for (
      let keyResultPosition = 0;
      keyResultPosition < activeKeyResults.length;
      keyResultPosition++
    ) {
      const keyResult = activeKeyResults[keyResultPosition];

      let instanceKeyResult =
        keyResultBySourceId.get(keyResult.id);

      if (!instanceKeyResult) {
        const createKeyResultResult = await supabaseAdmin
          .from("performance_instance_key_results")
          .insert({
            performance_instance_id: performanceInstanceId,
            performance_instance_objective_id: instanceObjective.id,
            source_key_result_id: keyResult.id,
            title: keyResult.title,
            target: keyResult.target,
            weight: keyResult.weight ?? null,
            measurement_type: keyResult.measurementType ?? null,
            scoring_method: keyResult.scoringMethod ?? null,
            scoring_direction:
              keyResult.scoringDirection ?? "higher_is_better",
            position: keyResultPosition,
          })
          .select("*")
          .single();

        throwDatabaseError(
          "Failed to create RETAIN Runtime Key Result",
          createKeyResultResult.error
        );

        instanceKeyResult =
          createKeyResultResult.data as InstanceKeyResultRecord;

        keyResultBySourceId.set(keyResult.id, instanceKeyResult);
      } else {
        const configurationChanged =
          instanceKeyResult.performance_instance_objective_id !==
            instanceObjective.id ||
          instanceKeyResult.title !== keyResult.title ||
          String(instanceKeyResult.target ?? "") !==
            String(keyResult.target ?? "") ||
          instanceKeyResult.weight !== (keyResult.weight ?? null) ||
          instanceKeyResult.measurement_type !==
            (keyResult.measurementType ?? null) ||
          instanceKeyResult.scoring_method !==
            (keyResult.scoringMethod ?? null) ||
          instanceKeyResult.scoring_direction !==
            (keyResult.scoringDirection ?? "higher_is_better") ||
          instanceKeyResult.position !== keyResultPosition;

        if (configurationChanged) {
          const updateKeyResultResult = await supabaseAdmin
            .from("performance_instance_key_results")
            .update({
              performance_instance_objective_id: instanceObjective.id,
              title: keyResult.title,
              target: keyResult.target,
              weight: keyResult.weight ?? null,
              measurement_type: keyResult.measurementType ?? null,
              scoring_method: keyResult.scoringMethod ?? null,
              scoring_direction:
                keyResult.scoringDirection ?? "higher_is_better",
              position: keyResultPosition,
            })
            .eq("id", instanceKeyResult.id)
            .eq("performance_instance_id", performanceInstanceId)
            .select("*")
            .single();

          throwDatabaseError(
            "Failed to synchronize RETAIN Runtime Key Result configuration",
            updateKeyResultResult.error
          );

          instanceKeyResult =
            updateKeyResultResult.data as InstanceKeyResultRecord;

          keyResultBySourceId.set(keyResult.id, instanceKeyResult);
        }
      }

      const existingInitiativeIds =
        existingInitiativeIdsByKeyResultId.get(instanceKeyResult.id) ??
        new Set<string>();

      for (
        let initiativePosition = 0;
        initiativePosition < keyResult.initiatives.length;
        initiativePosition++
      ) {
        const initiative = keyResult.initiatives[initiativePosition];

        if (existingInitiativeIds.has(initiative.id)) {
          continue;
        }

        const createInitiativeResult = await supabaseAdmin
          .from("performance_instance_initiatives")
          .insert({
            performance_instance_key_result_id: instanceKeyResult.id,
            source_initiative_id: initiative.id,
            text: initiative.text,
            position: initiativePosition,
          })
          .select("id")
          .single();

        throwDatabaseError(
          "Failed to create RETAIN Runtime Initiative",
          createInitiativeResult.error
        );

        existingInitiativeIds.add(initiative.id);
        existingInitiativeIdsByKeyResultId.set(
          instanceKeyResult.id,
          existingInitiativeIds
        );
      }

      if (progressBySourceKeyResultId.has(keyResult.id)) {
        continue;
      }

      const createProgressResult = await supabaseAdmin
        .from("key_result_progress")
        .insert({
          performance_instance_id: performanceInstanceId,
          performance_instance_key_result_id: instanceKeyResult.id,
          objective_id: objective.id,
          key_result_id: keyResult.id,
          current_value: "",
          score: 0,
          confidence: null,
          employee_comment: null,
          manager_comment: null,
          status: "not_started",
        })
        .select("id")
        .single();

      throwDatabaseError(
        "Failed to create RETAIN Runtime Key Result progress",
        createProgressResult.error
      );

      const createdProgress = createProgressResult.data;

      if (!createdProgress) {
        throw new Error(
          "Failed to create RETAIN Runtime Key Result progress: no record was returned."
        );
      }

      progressBySourceKeyResultId.set(keyResult.id, {
        id: createdProgress.id,
        performance_instance_id: performanceInstanceId,
        performance_instance_key_result_id: instanceKeyResult.id,
        objective_id: objective.id,
        key_result_id: keyResult.id,
      });
    }
  }
}
