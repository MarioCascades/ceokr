"use server";

import type { RetainSharedPerformanceIdentityKey } from "@/services/retainsharedperformanceauthorization";
import { requireRetainSharedIdentityAdmin } from "@/services/retainsharedidentityadminauthorization";
import type {
  CreateRetainSharedObjectiveInput, UpdateRetainSharedObjectiveInput,
  CreateRetainSharedKeyResultInput, UpdateRetainSharedKeyResultInput,
  CreateRetainSharedInitiativeInput, UpdateRetainSharedInitiativeInput,
  RetainSharedPerformanceObjective, RetainSharedPerformanceKeyResult,
  RetainSharedPerformanceInitiative,
} from "@/lib/domain/retainsharedperformanceokr";
import {
  loadRetainSharedPerformanceOKRs,
  createRetainSharedObjective,
  updateRetainSharedObjective,
  setRetainSharedObjectiveHidden,
  deleteRetainSharedObjective,
  createRetainSharedKeyResult,
  updateRetainSharedKeyResult,
  moveRetainSharedKeyResult,
  setRetainSharedKeyResultHidden,
  deleteRetainSharedKeyResult,
  createRetainSharedInitiative,
  updateRetainSharedInitiative,
  deleteRetainSharedInitiative,
} from "@/lib/repositories/retainsharedperformanceokrepository";

export async function loadRetainSharedOKRWorkspaceAction(
  identityKey: RetainSharedPerformanceIdentityKey
): Promise<RetainSharedPerformanceObjective[]> {
  await requireRetainSharedIdentityAdmin();
  return loadRetainSharedPerformanceOKRs(identityKey);
}

export async function createRetainSharedObjectiveAction(
  identityKey: RetainSharedPerformanceIdentityKey,
  input: CreateRetainSharedObjectiveInput
): Promise<RetainSharedPerformanceObjective> {
  await requireRetainSharedIdentityAdmin();
  return createRetainSharedObjective(identityKey, input);
}

export async function updateRetainSharedObjectiveAction(
  identityKey: RetainSharedPerformanceIdentityKey,
  input: UpdateRetainSharedObjectiveInput
): Promise<RetainSharedPerformanceObjective> {
  await requireRetainSharedIdentityAdmin();
  return updateRetainSharedObjective(identityKey, input);
}

export async function hideRetainSharedObjectiveAction(
  identityKey: RetainSharedPerformanceIdentityKey,
  objectiveId: string
): Promise<RetainSharedPerformanceObjective> {
  await requireRetainSharedIdentityAdmin();
  return setRetainSharedObjectiveHidden(identityKey, objectiveId, true);
}

export async function activateRetainSharedObjectiveAction(
  identityKey: RetainSharedPerformanceIdentityKey,
  objectiveId: string
): Promise<RetainSharedPerformanceObjective> {
  await requireRetainSharedIdentityAdmin();
  return setRetainSharedObjectiveHidden(identityKey, objectiveId, false);
}

export async function deleteRetainSharedObjectiveAction(
  identityKey: RetainSharedPerformanceIdentityKey,
  objectiveId: string
): Promise<void> {
  await requireRetainSharedIdentityAdmin();
  return deleteRetainSharedObjective(identityKey, objectiveId);
}

export async function createRetainSharedKeyResultAction(
  identityKey: RetainSharedPerformanceIdentityKey,
  input: CreateRetainSharedKeyResultInput
): Promise<RetainSharedPerformanceKeyResult> {
  await requireRetainSharedIdentityAdmin();
  return createRetainSharedKeyResult(identityKey, input);
}

export async function updateRetainSharedKeyResultAction(
  identityKey: RetainSharedPerformanceIdentityKey,
  input: UpdateRetainSharedKeyResultInput
): Promise<RetainSharedPerformanceKeyResult> {
  await requireRetainSharedIdentityAdmin();
  return updateRetainSharedKeyResult(identityKey, input);
}

export async function moveRetainSharedKeyResultAction(
  identityKey: RetainSharedPerformanceIdentityKey,
  keyResultId: string,
  destinationObjectiveId: string
): Promise<RetainSharedPerformanceKeyResult> {
  await requireRetainSharedIdentityAdmin();
  return moveRetainSharedKeyResult(identityKey, keyResultId, destinationObjectiveId);
}

export async function hideRetainSharedKeyResultAction(
  identityKey: RetainSharedPerformanceIdentityKey,
  keyResultId: string
): Promise<RetainSharedPerformanceKeyResult> {
  await requireRetainSharedIdentityAdmin();
  return setRetainSharedKeyResultHidden(identityKey, keyResultId, true);
}

export async function activateRetainSharedKeyResultAction(
  identityKey: RetainSharedPerformanceIdentityKey,
  keyResultId: string
): Promise<RetainSharedPerformanceKeyResult> {
  await requireRetainSharedIdentityAdmin();
  return setRetainSharedKeyResultHidden(identityKey, keyResultId, false);
}

export async function deleteRetainSharedKeyResultAction(
  identityKey: RetainSharedPerformanceIdentityKey,
  keyResultId: string
): Promise<void> {
  await requireRetainSharedIdentityAdmin();
  return deleteRetainSharedKeyResult(identityKey, keyResultId);
}

export async function createRetainSharedInitiativeAction(
  identityKey: RetainSharedPerformanceIdentityKey,
  input: CreateRetainSharedInitiativeInput
): Promise<RetainSharedPerformanceInitiative> {
  await requireRetainSharedIdentityAdmin();
  return createRetainSharedInitiative(identityKey, input);
}

export async function updateRetainSharedInitiativeAction(
  identityKey: RetainSharedPerformanceIdentityKey,
  input: UpdateRetainSharedInitiativeInput
): Promise<RetainSharedPerformanceInitiative> {
  await requireRetainSharedIdentityAdmin();
  return updateRetainSharedInitiative(identityKey, input);
}

export async function deleteRetainSharedInitiativeAction(
  identityKey: RetainSharedPerformanceIdentityKey,
  initiativeId: string
): Promise<void> {
  await requireRetainSharedIdentityAdmin();
  return deleteRetainSharedInitiative(identityKey, initiativeId);
}
