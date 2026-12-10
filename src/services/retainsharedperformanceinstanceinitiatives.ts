/**
 * ==========================================================
 * Headwaters Performance Platform
 * RETAIN Shared Runtime Initiative Actions
 * ----------------------------------------------------------
 * Dedicated persistence for initiatives attached to a
 * RETAIN shared-identity monthly Runtime snapshot.
 *
 * This service never calls the individual-member initiative
 * service. Every write authenticates the actor, validates the
 * active RETAIN identity, verifies the exact shared
 * Performance Instance, and checks the full ownership chain:
 * Performance Instance -> Runtime Key Result -> Initiative.
 * ==========================================================
 */

import "server-only";

import { supabaseAdmin } from "@/lib/supabase/admin";

import {
  requireRetainSharedPerformanceAccess,
  type RetainSharedPerformanceIdentityKey,
} from "@/services/retainsharedperformanceauthorization";

import type {
  PerformanceInstanceInitiative,
} from "@/lib/domain/performanceinstanceinitiative";

const MAX_INITIATIVES_PER_KEY_RESULT = 3;

interface InitiativeRecord {
  id: string;
  performance_instance_key_result_id: string;
  source_initiative_id: string | null;
  text: string;
  position: number;
  created_at: string;
  updated_at: string;
}

function mapInitiative(record: InitiativeRecord): PerformanceInstanceInitiative {
  return {
    id: record.id,
    performanceInstanceKeyResultId: record.performance_instance_key_result_id,
    sourceInitiativeId: record.source_initiative_id ?? undefined,
    text: record.text,
    position: record.position,
    createdAt: record.created_at,
    updatedAt: record.updated_at,
  };
}

async function requireSharedRuntimeKeyResult(
  identityKey: RetainSharedPerformanceIdentityKey,
  organizationId: string,
  performanceInstanceId: string,
  performanceInstanceKeyResultId: string
): Promise<void> {
  if (!organizationId?.trim() || !performanceInstanceId?.trim() || !performanceInstanceKeyResultId?.trim()) {
    throw new Error("Organization, Performance Instance, and Key Result IDs are required.");
  }

  const access = await requireRetainSharedPerformanceAccess(identityKey);
  const identity = access.identity;

  if (organizationId !== identity.organization_id) {
    throw new Error("The requested organization is not the RETAIN organization.");
  }

  const instanceResult = await supabaseAdmin
    .from("performance_instances")
    .select("id, organization_id, performance_identity_id, member_id, assignment_id")
    .eq("id", performanceInstanceId)
    .eq("organization_id", identity.organization_id)
    .eq("performance_identity_id", identity.id)
    .is("member_id", null)
    .is("assignment_id", null)
    .maybeSingle();

  if (instanceResult.error) {
    throw new Error(`Failed to validate RETAIN shared Performance Instance: ${instanceResult.error.message}`);
  }
  if (!instanceResult.data) {
    throw new Error("The Performance Instance does not belong to the selected RETAIN shared identity.");
  }

  const keyResultResult = await supabaseAdmin
    .from("performance_instance_key_results")
    .select("id, performance_instance_id")
    .eq("id", performanceInstanceKeyResultId)
    .eq("performance_instance_id", performanceInstanceId)
    .maybeSingle();

  if (keyResultResult.error) {
    throw new Error(`Failed to validate RETAIN Runtime Key Result: ${keyResultResult.error.message}`);
  }
  if (!keyResultResult.data) {
    throw new Error("Key Result does not belong to the selected RETAIN Performance Instance.");
  }
}

export interface CreateRetainSharedPerformanceInstanceInitiativeInput {
  organizationId: string;
  performanceInstanceId: string;
  performanceInstanceKeyResultId: string;
  text: string;
}

export async function createRetainSharedPerformanceInstanceInitiative(
  identityKey: RetainSharedPerformanceIdentityKey,
  input: CreateRetainSharedPerformanceInstanceInitiativeInput
): Promise<PerformanceInstanceInitiative> {
  const text = input.text.trim();
  if (!text) throw new Error("Initiative text is required.");

  await requireSharedRuntimeKeyResult(
    identityKey,
    input.organizationId,
    input.performanceInstanceId,
    input.performanceInstanceKeyResultId
  );

  const existingResult = await supabaseAdmin
    .from("performance_instance_initiatives")
    .select("id, position")
    .eq("performance_instance_key_result_id", input.performanceInstanceKeyResultId)
    .order("position", { ascending: true });

  if (existingResult.error) {
    throw new Error(`Failed to load RETAIN Runtime Initiatives: ${existingResult.error.message}`);
  }

  const existing = existingResult.data ?? [];
  if (existing.length >= MAX_INITIATIVES_PER_KEY_RESULT) {
    throw new Error("A Key Result can have a maximum of 3 Initiatives.");
  }

  const createResult = await supabaseAdmin
    .from("performance_instance_initiatives")
    .insert({
      performance_instance_key_result_id: input.performanceInstanceKeyResultId,
      source_initiative_id: null,
      text,
      position: existing.length + 1,
    })
    .select("*")
    .single();

  if (createResult.error || !createResult.data) {
    throw new Error(`Failed to create RETAIN Runtime Initiative: ${createResult.error?.message ?? "No record returned."}`);
  }

  return mapInitiative(createResult.data as InitiativeRecord);
}

export interface UpdateRetainSharedPerformanceInstanceInitiativeInput {
  organizationId: string;
  performanceInstanceId: string;
  performanceInstanceKeyResultId: string;
  initiativeId: string;
  text: string;
}

export async function updateRetainSharedPerformanceInstanceInitiative(
  identityKey: RetainSharedPerformanceIdentityKey,
  input: UpdateRetainSharedPerformanceInstanceInitiativeInput
): Promise<PerformanceInstanceInitiative> {
  const text = input.text.trim();
  if (!text) throw new Error("Initiative text is required.");

  await requireSharedRuntimeKeyResult(
    identityKey,
    input.organizationId,
    input.performanceInstanceId,
    input.performanceInstanceKeyResultId
  );

  const updateResult = await supabaseAdmin
    .from("performance_instance_initiatives")
    .update({ text })
    .eq("id", input.initiativeId)
    .eq("performance_instance_key_result_id", input.performanceInstanceKeyResultId)
    .select("*")
    .maybeSingle();

  if (updateResult.error) {
    throw new Error(`Failed to update RETAIN Runtime Initiative: ${updateResult.error.message}`);
  }
  if (!updateResult.data) {
    throw new Error("Initiative does not belong to the selected RETAIN Runtime Key Result.");
  }

  return mapInitiative(updateResult.data as InitiativeRecord);
}

export async function deleteRetainSharedPerformanceInstanceInitiative(
  identityKey: RetainSharedPerformanceIdentityKey,
  organizationId: string,
  performanceInstanceId: string,
  performanceInstanceKeyResultId: string,
  initiativeId: string
): Promise<void> {
  await requireSharedRuntimeKeyResult(
    identityKey,
    organizationId,
    performanceInstanceId,
    performanceInstanceKeyResultId
  );

  const deleteResult = await supabaseAdmin
    .from("performance_instance_initiatives")
    .delete()
    .eq("id", initiativeId)
    .eq("performance_instance_key_result_id", performanceInstanceKeyResultId)
    .select("id")
    .maybeSingle();

  if (deleteResult.error) {
    throw new Error(`Failed to delete RETAIN Runtime Initiative: ${deleteResult.error.message}`);
  }
  if (!deleteResult.data) {
    throw new Error("Initiative does not belong to the selected RETAIN Runtime Key Result.");
  }
}
