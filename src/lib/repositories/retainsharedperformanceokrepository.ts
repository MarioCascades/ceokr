/**
 * ==========================================================
 * Headwaters Performance Platform
 * RETAIN Shared Performance OKR Repository
 * ----------------------------------------------------------
 * Persistent Objectives, Key Results, and Initiatives owned
 * by RETAIN shared performance identities.
 *
 * This repository is deliberately separate from the
 * individual Member OKR repository. Ownership is always
 * validated through organization_id + performance_identity_id.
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

import type {
  RetainSharedPerformanceInitiative,
  RetainSharedPerformanceKeyResult,
  RetainSharedPerformanceObjective,
  CreateRetainSharedObjectiveInput,
  UpdateRetainSharedObjectiveInput,
  CreateRetainSharedKeyResultInput,
  UpdateRetainSharedKeyResultInput,
  CreateRetainSharedInitiativeInput,
  UpdateRetainSharedInitiativeInput,
} from "@/lib/domain/retainsharedperformanceokr";

export type {
  RetainSharedPerformanceInitiative,
  RetainSharedPerformanceKeyResult,
  RetainSharedPerformanceObjective,
  CreateRetainSharedObjectiveInput,
  UpdateRetainSharedObjectiveInput,
  CreateRetainSharedKeyResultInput,
  UpdateRetainSharedKeyResultInput,
  CreateRetainSharedInitiativeInput,
  UpdateRetainSharedInitiativeInput,
} from "@/lib/domain/retainsharedperformanceokr";

interface ObjectiveRecord {
  id: string;
  organization_id: string;
  performance_identity_id: string;
  title: string;
  description: string | null;
  weight: number | null;
  position: number;
  is_hidden: boolean;
  created_at: string;
  updated_at: string;
}

interface KeyResultRecord {
  id: string;
  member_objective_id: string;
  title: string;
  target: unknown;
  current_value: unknown;
  weight: number | null;
  measurement_type: "percentage" | "numeric" | "financial" | null;
  scoring_method: "percent_into_period" | "percentage_of_target" | "display_only" | null;
  scoring_direction: "higher_is_better" | "lower_is_better" | null;
  status: "active" | "completed" | "cancelled";
  is_hidden: boolean;
  position: number;
  created_at: string;
  updated_at: string;
}

interface InitiativeRecord {
  id: string;
  member_key_result_id: string;
  text: string;
  position: number;
  created_at: string;
  updated_at: string;
}

function requireTitle(value: unknown, label: string): string {
  if (typeof value !== "string" || !value.trim()) {
    throw new Error(`${label} is required.`);
  }
  return value.trim();
}

function validateWeight(value: number | undefined, label: string): number | null {
  if (value === undefined) return null;
  if (!Number.isFinite(value) || value < 0 || value > 100) {
    throw new Error(`${label} weight must be between 0 and 100.`);
  }
  return value;
}

function validatePosition(value: number | undefined): number | null {
  if (value === undefined) return null;
  if (!Number.isInteger(value) || value < 0) {
    throw new Error("Position must be a non-negative whole number.");
  }
  return value;
}

function mapObjective(row: ObjectiveRecord): RetainSharedPerformanceObjective {
  return {
    id: row.id,
    organizationId: row.organization_id,
    performanceIdentityId: row.performance_identity_id,
    title: row.title,
    description: row.description ?? undefined,
    weight: row.weight ?? undefined,
    isHidden: row.is_hidden,
    position: row.position,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    keyResults: [],
  };
}

function mapKeyResult(row: KeyResultRecord): RetainSharedPerformanceKeyResult {
  return {
    id: row.id,
    memberObjectiveId: row.member_objective_id,
    title: row.title,
    target: row.target,
    currentValue: row.current_value,
    weight: row.weight ?? undefined,
    measurementType: row.measurement_type ?? undefined,
    scoringMethod: row.scoring_method ?? undefined,
    scoringDirection: row.scoring_direction ?? "higher_is_better",
    status: row.status,
    isHidden: row.is_hidden,
    position: row.position,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    initiatives: [],
  };
}

function mapInitiative(row: InitiativeRecord): RetainSharedPerformanceInitiative {
  return {
    id: row.id,
    memberKeyResultId: row.member_key_result_id,
    text: row.text,
    position: row.position,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

async function requireObjective(
  identityKey: RetainSharedPerformanceIdentityKey,
  objectiveId: string
): Promise<{ organizationId: string; identityId: string }> {
  const { identity } = await loadRetainSharedPerformanceIdentity(identityKey);
  const { data, error } = await supabaseAdmin
    .from("member_objectives")
    .select("id, organization_id, performance_identity_id")
    .eq("id", objectiveId)
    .eq("organization_id", identity.organization_id)
    .eq("performance_identity_id", identity.id)
    .maybeSingle();
  if (error) throw new Error(`Failed to validate shared Objective: ${error.message}`);
  if (!data) throw new Error("The Objective does not belong to this RETAIN shared identity.");
  return { organizationId: identity.organization_id, identityId: identity.id };
}

async function requireKeyResult(
  identityKey: RetainSharedPerformanceIdentityKey,
  keyResultId: string
): Promise<{ objectiveId: string; organizationId: string; identityId: string }> {
  const { identity } = await loadRetainSharedPerformanceIdentity(identityKey);
  const { data, error } = await supabaseAdmin
    .from("member_key_results")
    .select("id, member_objective_id")
    .eq("id", keyResultId)
    .maybeSingle();
  if (error) throw new Error(`Failed to validate shared Key Result: ${error.message}`);
  if (!data) throw new Error("Key Result not found.");
  const ownership = await requireObjective(identityKey, data.member_objective_id);
  if (ownership.organizationId !== identity.organization_id || ownership.identityId !== identity.id) {
    throw new Error("The Key Result does not belong to this RETAIN shared identity.");
  }
  return { objectiveId: data.member_objective_id, ...ownership };
}

async function requireInitiative(
  identityKey: RetainSharedPerformanceIdentityKey,
  initiativeId: string
): Promise<{ keyResultId: string }> {
  await loadRetainSharedPerformanceIdentity(identityKey);
  const { data, error } = await supabaseAdmin
    .from("member_initiatives")
    .select("id, member_key_result_id")
    .eq("id", initiativeId)
    .maybeSingle();
  if (error) throw new Error(`Failed to validate shared Initiative: ${error.message}`);
  if (!data) throw new Error("Initiative not found.");
  await requireKeyResult(identityKey, data.member_key_result_id);
  return { keyResultId: data.member_key_result_id };
}

async function nextPosition(
  table: "member_objectives" | "member_key_results" | "member_initiatives",
  foreignId: string,
  identityId?: string
): Promise<number> {
  if (table === "member_objectives") {
    const { data, error } = await supabaseAdmin
      .from("member_objectives")
      .select("position")
      .eq("organization_id", foreignId)
      .eq("performance_identity_id", identityId!)
      .order("position", { ascending: false })
      .limit(1);
    if (error) throw new Error(`Failed to determine next Objective position: ${error.message}`);
    return ((data?.[0] as { position?: number } | undefined)?.position ?? -1) + 1;
  }

  if (table === "member_key_results") {
    const { data, error } = await supabaseAdmin
      .from("member_key_results")
      .select("position")
      .eq("member_objective_id", foreignId)
      .order("position", { ascending: false })
      .limit(1);
    if (error) throw new Error(`Failed to determine next Key Result position: ${error.message}`);
    return ((data?.[0] as { position?: number } | undefined)?.position ?? -1) + 1;
  }

  const { data, error } = await supabaseAdmin
    .from("member_initiatives")
    .select("position")
    .eq("member_key_result_id", foreignId)
    .order("position", { ascending: false })
    .limit(1);
  if (error) throw new Error(`Failed to determine next Initiative position: ${error.message}`);
  return ((data?.[0] as { position?: number } | undefined)?.position ?? -1) + 1;
}

export async function loadRetainSharedPerformanceOKRs(
  identityKey: RetainSharedPerformanceIdentityKey
): Promise<RetainSharedPerformanceObjective[]> {
  const { identity } = await loadRetainSharedPerformanceIdentity(identityKey);
  const { data: objectiveData, error: objectiveError } = await supabaseAdmin
    .from("member_objectives")
    .select("*")
    .eq("organization_id", identity.organization_id)
    .eq("performance_identity_id", identity.id)
    .order("position", { ascending: true });
  if (objectiveError) throw new Error(`Failed to load RETAIN shared Objectives: ${objectiveError.message}`);
  const objectives = (objectiveData ?? []) as ObjectiveRecord[];
  if (!objectives.length) return [];

  const objectiveIds = objectives.map((row) => row.id);
  const { data: krData, error: krError } = await supabaseAdmin
    .from("member_key_results").select("*")
    .in("member_objective_id", objectiveIds).order("position", { ascending: true });
  if (krError) throw new Error(`Failed to load RETAIN shared Key Results: ${krError.message}`);
  const keyResults = (krData ?? []) as KeyResultRecord[];
  const keyResultIds = keyResults.map((row) => row.id);
  const initiatives: InitiativeRecord[] = [];
  if (keyResultIds.length) {
    const { data, error } = await supabaseAdmin.from("member_initiatives").select("*")
      .in("member_key_result_id", keyResultIds).order("position", { ascending: true });
    if (error) throw new Error(`Failed to load RETAIN shared Initiatives: ${error.message}`);
    initiatives.push(...((data ?? []) as InitiativeRecord[]));
  }
  const initiativesByKr = new Map<string, RetainSharedPerformanceInitiative[]>();
  for (const row of initiatives) {
    const items = initiativesByKr.get(row.member_key_result_id) ?? [];
    items.push(mapInitiative(row));
    initiativesByKr.set(row.member_key_result_id, items);
  }
  const krsByObjective = new Map<string, RetainSharedPerformanceKeyResult[]>();
  for (const row of keyResults) {
    const mapped = mapKeyResult(row);
    mapped.initiatives = initiativesByKr.get(row.id) ?? [];
    const items = krsByObjective.get(row.member_objective_id) ?? [];
    items.push(mapped);
    krsByObjective.set(row.member_objective_id, items);
  }
  return objectives.map((row) => {
    const mapped = mapObjective(row);
    mapped.keyResults = krsByObjective.get(row.id) ?? [];
    return mapped;
  });
}

export async function createRetainSharedObjective(
  identityKey: RetainSharedPerformanceIdentityKey,
  input: CreateRetainSharedObjectiveInput
): Promise<RetainSharedPerformanceObjective> {
  const { identity } = await loadRetainSharedPerformanceIdentity(identityKey);
  const title = requireTitle(input.title, "Objective title");
  const weight = validateWeight(input.weight, "Objective");
  const position = validatePosition(input.position) ?? await nextPosition(
    "member_objectives", identity.organization_id, identity.id
  );
  const { data, error } = await supabaseAdmin.from("member_objectives").insert({
    organization_id: identity.organization_id,
    performance_identity_id: identity.id,
    organization_membership_id: null,
    title,
    description: input.description?.trim() || null,
    weight,
    position,
    is_hidden: false,
  }).select("*").single();
  if (error) throw new Error(`Failed to create shared Objective: ${error.message}`);
  return mapObjective(data as ObjectiveRecord);
}

export async function updateRetainSharedObjective(
  identityKey: RetainSharedPerformanceIdentityKey,
  input: UpdateRetainSharedObjectiveInput
): Promise<RetainSharedPerformanceObjective> {
  await requireObjective(identityKey, input.objectiveId);
  const update: Record<string, unknown> = {
    title: requireTitle(input.title, "Objective title"),
    description: input.description?.trim() || null,
    weight: validateWeight(input.weight, "Objective"),
    updated_at: new Date().toISOString(),
  };
  const position = validatePosition(input.position);
  if (position !== null) update.position = position;
  const { data, error } = await supabaseAdmin.from("member_objectives").update(update)
    .eq("id", input.objectiveId).select("*").single();
  if (error) throw new Error(`Failed to update shared Objective: ${error.message}`);
  return mapObjective(data as ObjectiveRecord);
}

export async function setRetainSharedObjectiveHidden(
  identityKey: RetainSharedPerformanceIdentityKey,
  objectiveId: string,
  isHidden: boolean
): Promise<RetainSharedPerformanceObjective> {
  await requireObjective(identityKey, objectiveId);
  const { data, error } = await supabaseAdmin.from("member_objectives").update({
    is_hidden: isHidden, updated_at: new Date().toISOString(),
  }).eq("id", objectiveId).select("*").single();
  if (error) throw new Error(`Failed to ${isHidden ? "hide" : "activate"} shared Objective: ${error.message}`);
  return mapObjective(data as ObjectiveRecord);
}

export async function deleteRetainSharedObjective(
  identityKey: RetainSharedPerformanceIdentityKey,
  objectiveId: string
): Promise<void> {
  await requireObjective(identityKey, objectiveId);
  const { error } = await supabaseAdmin.from("member_objectives").delete().eq("id", objectiveId);
  if (error) throw new Error(`Failed to delete shared Objective: ${error.message}`);
}

export async function createRetainSharedKeyResult(
  identityKey: RetainSharedPerformanceIdentityKey,
  input: CreateRetainSharedKeyResultInput
): Promise<RetainSharedPerformanceKeyResult> {
  await requireObjective(identityKey, input.objectiveId);
  const position = validatePosition(input.position) ?? await nextPosition(
    "member_key_results", input.objectiveId
  );
  const weight = validateWeight(input.weight, "Key Result");
  const { data, error } = await supabaseAdmin.from("member_key_results").insert({
    member_objective_id: input.objectiveId,
    title: requireTitle(input.title, "Key Result title"),
    target: input.scoringMethod === "display_only" ? "0" : (input.target ?? null),
    current_value: input.currentValue ?? null,
    weight: input.scoringMethod === "display_only" ? 0 : weight,
    measurement_type: input.measurementType ?? null,
    scoring_method: input.scoringMethod ?? null,
    scoring_direction: input.scoringDirection ?? "higher_is_better",
    status: input.status ?? "active",
    is_hidden: false,
    position,
  }).select("*").single();
  if (error) throw new Error(`Failed to create shared Key Result: ${error.message}`);
  return mapKeyResult(data as KeyResultRecord);
}

export async function updateRetainSharedKeyResult(
  identityKey: RetainSharedPerformanceIdentityKey,
  input: UpdateRetainSharedKeyResultInput
): Promise<RetainSharedPerformanceKeyResult> {
  await requireKeyResult(identityKey, input.keyResultId);
  const update: Record<string, unknown> = {
    title: requireTitle(input.title, "Key Result title"),
    target: input.scoringMethod === "display_only" ? "0" : (input.target ?? null),
    weight: input.scoringMethod === "display_only" ? 0 : validateWeight(input.weight, "Key Result"),
    measurement_type: input.measurementType ?? null,
    scoring_method: input.scoringMethod ?? null,
    status: input.status ?? "active",
    updated_at: new Date().toISOString(),
  };
  if (input.currentValue !== undefined) update.current_value = input.currentValue;
  if (input.scoringDirection !== undefined) update.scoring_direction = input.scoringDirection;
  const position = validatePosition(input.position);
  if (position !== null) update.position = position;
  const { data, error } = await supabaseAdmin.from("member_key_results").update(update)
    .eq("id", input.keyResultId).select("*").single();
  if (error) throw new Error(`Failed to update shared Key Result: ${error.message}`);
  return mapKeyResult(data as KeyResultRecord);
}

export async function moveRetainSharedKeyResult(
  identityKey: RetainSharedPerformanceIdentityKey,
  keyResultId: string,
  destinationObjectiveId: string
): Promise<RetainSharedPerformanceKeyResult> {
  const source = await requireKeyResult(identityKey, keyResultId);
  await requireObjective(identityKey, destinationObjectiveId);
  if (source.objectiveId === destinationObjectiveId) {
    const { data, error } = await supabaseAdmin.from("member_key_results").select("*")
      .eq("id", keyResultId).single();
    if (error) throw new Error(`Failed to load shared Key Result: ${error.message}`);
    return mapKeyResult(data as KeyResultRecord);
  }
  const position = await nextPosition("member_key_results", destinationObjectiveId);
  const { data, error } = await supabaseAdmin.from("member_key_results").update({
    member_objective_id: destinationObjectiveId,
    position,
    updated_at: new Date().toISOString(),
  }).eq("id", keyResultId).eq("member_objective_id", source.objectiveId).select("*").single();
  if (error) throw new Error(`Failed to move shared Key Result: ${error.message}`);
  return mapKeyResult(data as KeyResultRecord);
}

export async function setRetainSharedKeyResultHidden(
  identityKey: RetainSharedPerformanceIdentityKey,
  keyResultId: string,
  isHidden: boolean
): Promise<RetainSharedPerformanceKeyResult> {
  await requireKeyResult(identityKey, keyResultId);
  const { data, error } = await supabaseAdmin.from("member_key_results").update({
    is_hidden: isHidden, updated_at: new Date().toISOString(),
  }).eq("id", keyResultId).select("*").single();
  if (error) throw new Error(`Failed to ${isHidden ? "hide" : "activate"} shared Key Result: ${error.message}`);
  return mapKeyResult(data as KeyResultRecord);
}

export async function deleteRetainSharedKeyResult(
  identityKey: RetainSharedPerformanceIdentityKey,
  keyResultId: string
): Promise<void> {
  await requireKeyResult(identityKey, keyResultId);
  const { error } = await supabaseAdmin.from("member_key_results").delete().eq("id", keyResultId);
  if (error) throw new Error(`Failed to delete shared Key Result: ${error.message}`);
}

export async function createRetainSharedInitiative(
  identityKey: RetainSharedPerformanceIdentityKey,
  input: CreateRetainSharedInitiativeInput
): Promise<RetainSharedPerformanceInitiative> {
  await requireKeyResult(identityKey, input.keyResultId);
  const position = validatePosition(input.position) ?? await nextPosition(
    "member_initiatives", input.keyResultId
  );
  const { data, error } = await supabaseAdmin.from("member_initiatives").insert({
    member_key_result_id: input.keyResultId,
    text: requireTitle(input.text, "Initiative"),
    position,
  }).select("*").single();
  if (error) throw new Error(`Failed to create shared Initiative: ${error.message}`);
  return mapInitiative(data as InitiativeRecord);
}

export async function updateRetainSharedInitiative(
  identityKey: RetainSharedPerformanceIdentityKey,
  input: UpdateRetainSharedInitiativeInput
): Promise<RetainSharedPerformanceInitiative> {
  const ownership = await requireInitiative(identityKey, input.initiativeId);
  const update: Record<string, unknown> = {
    text: requireTitle(input.text, "Initiative"),
    updated_at: new Date().toISOString(),
  };
  const position = validatePosition(input.position);
  if (position !== null) update.position = position;
  const { data, error } = await supabaseAdmin.from("member_initiatives").update(update)
    .eq("id", input.initiativeId).eq("member_key_result_id", ownership.keyResultId).select("*").single();
  if (error) throw new Error(`Failed to update shared Initiative: ${error.message}`);
  return mapInitiative(data as InitiativeRecord);
}

export async function deleteRetainSharedInitiative(
  identityKey: RetainSharedPerformanceIdentityKey,
  initiativeId: string
): Promise<void> {
  await requireInitiative(identityKey, initiativeId);
  const { error } = await supabaseAdmin.from("member_initiatives").delete().eq("id", initiativeId);
  if (error) throw new Error(`Failed to delete shared Initiative: ${error.message}`);
}
