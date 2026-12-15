import "server-only";

import type {
  PerformanceInstance,
} from "@/lib/domain/performanceinstance";

import type {
  KeyResultProgress,
} from "@/lib/domain/keyresultprogress";

import type {
  SaveRuntimePerformanceSheetInput,
} from "@/lib/runtime/saveperformance";

import { supabaseAdmin } from "@/lib/supabase/admin";

import {
  loadRetainSharedPerformanceIdentity,
} from "@/services/retainsharedperformanceidentityservice";

import type {
  RetainSharedPerformanceIdentityKey,
} from "@/services/retainsharedperformanceauthorization";

interface PerformanceInstanceRecord {
  id: string;
  organization_id: string;
  assignment_id: string | null;
  performance_sheet_id: string;
  member_id: string | null;
  performance_identity_id: string | null;
  performance_month: string;
  overall_score: number;
  progress: number;
  status: PerformanceInstance["status"];
  employee_comments: string | null;
  manager_comments: string | null;
  created_at: string;
  updated_at: string;
  started_at: string | null;
  submitted_at: string | null;
  approved_at: string | null;
  completed_at: string | null;
}

interface PerformanceInstanceKeyResultRecord {
  id: string;
  performance_instance_id: string;
  title: string;
  target: unknown;
  weight: number | null;
  scoring_method: string | null;
}

interface KeyResultProgressRecord {
  id: string;
  performance_instance_id: string;
  performance_instance_key_result_id: string | null;
  objective_id: string;
  key_result_id: string;
  current_value: unknown;
  score: number | null;
  confidence: number | null;
  employee_comment: string | null;
  manager_comment: string | null;
  status: KeyResultProgress["status"];
  created_at: string;
  updated_at: string;
}

function mapPerformanceInstance(
  record: PerformanceInstanceRecord
): PerformanceInstance {
  return {
    id: record.id,
    organizationId: record.organization_id,
    assignmentId: record.assignment_id ?? undefined,
    performanceSheetId: record.performance_sheet_id,
    memberId: record.member_id ?? undefined,
    performanceIdentityId: record.performance_identity_id ?? undefined,
    performanceMonth: record.performance_month,
    overallScore: record.overall_score,
    progress: record.progress,
    status: record.status,
    employeeComments: record.employee_comments ?? undefined,
    managerComments: record.manager_comments ?? undefined,
    createdAt: record.created_at,
    updatedAt: record.updated_at,
    startedAt: record.started_at ?? undefined,
    submittedAt: record.submitted_at ?? undefined,
    approvedAt: record.approved_at ?? undefined,
    completedAt: record.completed_at ?? undefined,
  };
}

function mapKeyResultProgress(
  record: KeyResultProgressRecord
): KeyResultProgress {
  if (!record.performance_instance_key_result_id) {
    throw new Error(
      "Key Result progress is missing its Runtime Key Result relationship."
    );
  }

  return {
    id: record.id,
    performanceInstanceId: record.performance_instance_id,
    performanceInstanceKeyResultId:
      record.performance_instance_key_result_id,
    objectiveId: record.objective_id,
    keyResultId: record.key_result_id,
    currentValue: record.current_value as number | string,
    score: record.score,
    confidence: record.confidence ?? undefined,
    employeeComment: record.employee_comment ?? undefined,
    managerComment: record.manager_comment ?? undefined,
    status: record.status,
    createdAt: record.created_at,
    updatedAt: record.updated_at,
  };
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
 * Saves a RETAIN shared identity Runtime sheet.
 *
 * This deliberately has its own authorization and ownership checks. It does
 * not call the individual-member save service and cannot save a member or
 * legacy assignment Performance Instance.
 */
export async function saveRetainSharedPerformanceSheet(
  identityKey: RetainSharedPerformanceIdentityKey,
  input: SaveRuntimePerformanceSheetInput
): Promise<{
  performanceInstance: PerformanceInstance;
  keyResultProgress: KeyResultProgress[];
}> {
  if (!input.organizationId?.trim() || !input.performanceInstanceId?.trim()) {
    throw new Error("Organization ID and Performance Instance ID are required.");
  }

  if (!Array.isArray(input.keyResults)) {
    throw new Error("Runtime Key Result drafts must be provided.");
  }

  // Validate the signed-in actor, active RETAIN membership, and active identity
  // before using the service-role client for any identity-owned records.
  const access = await loadRetainSharedPerformanceIdentity(identityKey);
  const organizationId = access.identity.organization_id;
  const identityId = access.identity.id;

  if (input.organizationId !== organizationId) {
    throw new Error("The requested organization is not the RETAIN organization.");
  }

  // The exact identity + organization + instance relationship is checked here;
  // a caller cannot substitute another identity's or an individual instance.
  const instanceResult = await supabaseAdmin
    .from("performance_instances")
    .select("*")
    .eq("id", input.performanceInstanceId)
    .eq("organization_id", organizationId)
    .eq("performance_identity_id", identityId)
    .is("member_id", null)
    .is("assignment_id", null)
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

  const performanceInstance = mapPerformanceInstance(
    instanceResult.data as PerformanceInstanceRecord
  );

  const [keyResultsResult, progressResult] = await Promise.all([
    supabaseAdmin
      .from("performance_instance_key_results")
      .select("id, performance_instance_id, title, target, weight, scoring_method")
      .eq("performance_instance_id", performanceInstance.id),
    supabaseAdmin
      .from("key_result_progress")
      .select("*")
      .eq("performance_instance_id", performanceInstance.id)
      .order("created_at", { ascending: true }),
  ]);

  throwDatabaseError(
    "Failed to load RETAIN Runtime Key Results",
    keyResultsResult.error
  );
  throwDatabaseError(
    "Failed to load RETAIN Runtime progress",
    progressResult.error
  );

  const keyResultRecords =
    (keyResultsResult.data ?? []) as PerformanceInstanceKeyResultRecord[];
  const progressRecords =
    (progressResult.data ?? []) as KeyResultProgressRecord[];

  const keyResultMap = new Map(
    keyResultRecords.map((keyResult) => [keyResult.id, keyResult])
  );
  const progressMap = new Map(
    progressRecords.map((progress) => [progress.id, progress])
  );

  const seenProgressIds = new Set<string>();

  for (const draft of input.keyResults) {
    if (seenProgressIds.has(draft.progressId)) {
      throw new Error("A Runtime Key Result progress item was submitted more than once.");
    }
    seenProgressIds.add(draft.progressId);

    const progress = progressMap.get(draft.progressId);
    if (!progress || progress.performance_instance_id !== performanceInstance.id) {
      throw new Error(
        `Key Result progress ${draft.progressId} does not belong to this shared Performance Instance.`
      );
    }

    const runtimeKeyResultId = progress.performance_instance_key_result_id;
    if (!runtimeKeyResultId) {
      throw new Error(
        `Key Result progress ${progress.id} is missing its Runtime Key Result relationship.`
      );
    }

    const keyResult = keyResultMap.get(runtimeKeyResultId);
    if (!keyResult || keyResult.performance_instance_id !== performanceInstance.id) {
      throw new Error(
        `Runtime Key Result ${runtimeKeyResultId} does not belong to this shared Performance Instance.`
      );
    }

    if (draft.score === null || !Number.isFinite(draft.score) || draft.score < 0 || draft.score > 100) {
      throw new Error(`Key Result "${keyResult.title}" must have a score between 0 and 100.`);
    }

    const targetUpdate = await supabaseAdmin
      .from("performance_instance_key_results")
      .update({ target: draft.target })
      .eq("id", runtimeKeyResultId)
      .eq("performance_instance_id", performanceInstance.id)
      .select("id")
      .maybeSingle();

    throwDatabaseError(
      `Failed to save the target for Key Result "${keyResult.title}"`,
      targetUpdate.error
    );

    if (!targetUpdate.data) {
      throw new Error(`Key Result "${keyResult.title}" could not be updated.`);
    }

    const progressUpdate = await supabaseAdmin
      .from("key_result_progress")
      .update({
        current_value: draft.currentValue,
        score: draft.score,
        ...(draft.employeeComment !== undefined
          ? { employee_comment: draft.employeeComment }
          : {}),
        ...(draft.managerComment !== undefined
          ? { manager_comment: draft.managerComment }
          : {}),
        status: "completed",
      })
      .eq("id", progress.id)
      .eq("performance_instance_id", performanceInstance.id)
      .select("*")
      .single();

    throwDatabaseError(
      `Failed to save progress for Key Result "${keyResult.title}"`,
      progressUpdate.error
    );

    if (!progressUpdate.data) {
      throw new Error(`Progress for Key Result "${keyResult.title}" was not saved.`);
    }

  }

  // Reload all progress after the writes. Progress records omitted from the
  // submitted draft are retained and continue contributing exactly as before.
  const persistedProgressResult = await supabaseAdmin
    .from("key_result_progress")
    .select("*")
    .eq("performance_instance_id", performanceInstance.id)
    .order("created_at", { ascending: true });

  throwDatabaseError(
    "Failed to reload saved RETAIN Runtime progress",
    persistedProgressResult.error
  );

  const finalProgress = (
    (persistedProgressResult.data ?? []) as KeyResultProgressRecord[]
  ).map(mapKeyResultProgress);

  let weightedScoreTotal = 0;
  let includedWeightTotal = 0;

  for (const progress of finalProgress) {
    const keyResult = keyResultMap.get(progress.performanceInstanceKeyResultId);
    if (!keyResult || keyResult.scoring_method === "display_only") {
      continue;
    }

    const weight = keyResult.weight;
    if (typeof weight !== "number" || !Number.isFinite(weight) || weight <= 0) {
      continue;
    }

    const currentValue = progress.currentValue;
    const hasActualValue =
      typeof currentValue === "number"
        ? Number.isFinite(currentValue)
        : typeof currentValue === "string" && currentValue.trim().length > 0;

    if (
      !hasActualValue ||
      typeof progress.score !== "number" ||
      !Number.isFinite(progress.score)
    ) {
      continue;
    }

    weightedScoreTotal += progress.score * weight;
    includedWeightTotal += weight;
  }

  const overallScore =
    includedWeightTotal > 0
      ? weightedScoreTotal / includedWeightTotal
      : 100;
  const progressPercentage = finalProgress.length > 0 ? 100 : 0;

  const instanceUpdate = await supabaseAdmin
    .from("performance_instances")
    .update({
      employee_comments: input.employeeComments ?? performanceInstance.employeeComments ?? null,
      overall_score: overallScore,
      progress: progressPercentage,
      status: "completed",
      updated_at: new Date().toISOString(),
    })
    .eq("id", performanceInstance.id)
    .eq("organization_id", organizationId)
    .eq("performance_identity_id", identityId)
    .is("member_id", null)
    .is("assignment_id", null)
    .select("*")
    .single();

  throwDatabaseError(
    "Failed to save the RETAIN shared Performance Instance",
    instanceUpdate.error
  );

  if (!instanceUpdate.data) {
    throw new Error("The RETAIN shared Performance Instance was not updated.");
  }

  return {
    performanceInstance: mapPerformanceInstance(
      instanceUpdate.data as PerformanceInstanceRecord
    ),
    keyResultProgress: finalProgress,
  };
}
