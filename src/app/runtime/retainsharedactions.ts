"use server";

import {
  saveRetainSharedPerformanceSheet,
} from "@/lib/runtime/saveretainsharedperformancesheet";

import {
  createRetainSharedPerformanceInstanceInitiative,
  updateRetainSharedPerformanceInstanceInitiative,
  deleteRetainSharedPerformanceInstanceInitiative,
  type CreateRetainSharedPerformanceInstanceInitiativeInput,
  type UpdateRetainSharedPerformanceInstanceInitiativeInput,
} from "@/services/retainsharedperformanceinstanceinitiatives";

import type {
  SaveRuntimePerformanceSheetInput,
} from "@/lib/runtime/saveperformance";

import type {
  RetainSharedPerformanceIdentityKey,
} from "@/services/retainsharedperformanceauthorization";

export interface SaveRetainSharedPerformanceSheetActionInput
  extends SaveRuntimePerformanceSheetInput {}

export async function saveRetainSharedPerformanceSheetAction(
  identityKey: RetainSharedPerformanceIdentityKey,
  input: SaveRetainSharedPerformanceSheetActionInput
) {
  return saveRetainSharedPerformanceSheet(identityKey, input);
}

export async function createRetainSharedPerformanceInstanceInitiativeAction(
  identityKey: RetainSharedPerformanceIdentityKey,
  input: CreateRetainSharedPerformanceInstanceInitiativeInput
) {
  return createRetainSharedPerformanceInstanceInitiative(identityKey, input);
}

export async function updateRetainSharedPerformanceInstanceInitiativeAction(
  identityKey: RetainSharedPerformanceIdentityKey,
  input: UpdateRetainSharedPerformanceInstanceInitiativeInput
) {
  return updateRetainSharedPerformanceInstanceInitiative(identityKey, input);
}

export async function deleteRetainSharedPerformanceInstanceInitiativeAction(
  identityKey: RetainSharedPerformanceIdentityKey,
  organizationId: string,
  performanceInstanceId: string,
  performanceInstanceKeyResultId: string,
  initiativeId: string
) {
  return deleteRetainSharedPerformanceInstanceInitiative(
    identityKey,
    organizationId,
    performanceInstanceId,
    performanceInstanceKeyResultId,
    initiativeId
  );
}
