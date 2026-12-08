/**
 * ==========================================================
 * Headwaters Performance Platform
 * RETAIN Shared Performance Identity Repository
 * ----------------------------------------------------------
 * Loads persistent Objectives, Key Results, and Initiatives
 * owned by one of RETAIN's shared performance identities.
 *
 * IMPORTANT:
 * - This is a separate path from individual Member OKRs.
 * - Individual Member OKR repository behavior is unchanged.
 * - Authorization is completed before the service-role
 *   client is used.
 * - This file is server-only and must never be imported
 *   into a Client Component.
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


/* ==========================================================
   Repository Result Types
   ----------------------------------------------------------
   These types intentionally do not reuse MemberObjective.
   A shared identity is not an employee and has no
   organization_membership_id. Keeping a separate result
   shape avoids weakening or misrepresenting the existing
   individual Member OKR domain model.
========================================================== */

export interface RetainSharedPerformanceInitiative {
  id: string;
  memberKeyResultId: string;
  text: string;
  position: number;
  createdAt: string;
  updatedAt: string;
}

export interface RetainSharedPerformanceKeyResult {
  id: string;
  memberObjectiveId: string;
  title: string;
  target: unknown;
  currentValue: unknown;
  weight?: number;
  measurementType?: "percentage" | "numeric" | "financial";
  scoringMethod?:
    | "percent_into_period"
    | "percentage_of_target"
    | "display_only";
  scoringDirection?: "higher_is_better" | "lower_is_better";
  status: "active" | "completed" | "cancelled";
  isHidden: boolean;
  position: number;
  createdAt: string;
  updatedAt: string;
  initiatives: RetainSharedPerformanceInitiative[];
}

export interface RetainSharedPerformanceObjective {
  id: string;
  organizationId: string;
  performanceIdentityId: string;
  title: string;
  description?: string;
  weight?: number;
  isHidden: boolean;
  position: number;
  createdAt: string;
  updatedAt: string;
  keyResults: RetainSharedPerformanceKeyResult[];
}


/* ==========================================================
   Database Record Types
========================================================== */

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
  measurement_type:
    | "percentage"
    | "numeric"
    | "financial"
    | null;
  scoring_method:
    | "percent_into_period"
    | "percentage_of_target"
    | "display_only"
    | null;
  scoring_direction:
    | "higher_is_better"
    | "lower_is_better"
    | null;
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


/* ==========================================================
   Load Shared Identity OKRs
   ----------------------------------------------------------
   The identity key is validated and the signed-in actor's
   RETAIN membership is verified by the service before any
   privileged database query occurs.
========================================================== */

export async function loadRetainSharedPerformanceOKRs(
  identityKey: RetainSharedPerformanceIdentityKey
): Promise<RetainSharedPerformanceObjective[]> {
  const access =
    await loadRetainSharedPerformanceIdentity(identityKey);

  const identity =
    access.identity;


  /* ========================================================
     1. Load Identity-Owned Objectives
  ======================================================== */

  const {
    data: objectiveData,
    error: objectiveError,
  } = await supabaseAdmin
    .from("member_objectives")
    // Use the literal wildcard so Supabase's type parser does not
    // interpret a dynamically joined column string as GenericStringError.
    // The database migration adds organization_id and
    // performance_identity_id; filter() keeps those new column names
    // usable even if the generated TypeScript Database type is stale.
    .select("*")
    .filter("organization_id", "eq", identity.organization_id)
    .filter("performance_identity_id", "eq", identity.id)
    .order("position", { ascending: true });

  if (objectiveError) {
    throw new Error(
      `Failed to load RETAIN shared Objectives: ${objectiveError.message}`
    );
  }

  const objectives =
    (objectiveData ?? []) as ObjectiveRecord[];

  if (objectives.length === 0) {
    return [];
  }


  /* ========================================================
     2. Load Key Results for Those Objectives
  ======================================================== */

  const objectiveIds =
    objectives.map((objective) => objective.id);

  const {
    data: keyResultData,
    error: keyResultError,
  } = await supabaseAdmin
    .from("member_key_results")
    .select("*")
    .in("member_objective_id", objectiveIds)
    .order("position", { ascending: true });

  if (keyResultError) {
    throw new Error(
      `Failed to load RETAIN shared Key Results: ${keyResultError.message}`
    );
  }

  const keyResults =
    (keyResultData ?? []) as KeyResultRecord[];

  if (keyResults.length === 0) {
    return objectives.map((objective) => ({
      id: objective.id,
      organizationId: objective.organization_id,
      performanceIdentityId: objective.performance_identity_id,
      title: objective.title,
      description: objective.description ?? undefined,
      weight: objective.weight ?? undefined,
      isHidden: objective.is_hidden,
      position: objective.position,
      createdAt: objective.created_at,
      updatedAt: objective.updated_at,
      keyResults: [],
    }));
  }


  /* ========================================================
     3. Load Initiatives for Those Key Results
  ======================================================== */

  const keyResultIds =
    keyResults.map((keyResult) => keyResult.id);

  const {
    data: initiativeData,
    error: initiativeError,
  } = await supabaseAdmin
    .from("member_initiatives")
    .select("*")
    .in("member_key_result_id", keyResultIds)
    .order("position", { ascending: true });

  if (initiativeError) {
    throw new Error(
      `Failed to load RETAIN shared Initiatives: ${initiativeError.message}`
    );
  }

  const initiatives =
    (initiativeData ?? []) as InitiativeRecord[];


  /* ========================================================
     4. Group Initiatives by Key Result
  ======================================================== */

  const initiativesByKeyResult =
    new Map<string, RetainSharedPerformanceInitiative[]>();

  for (const initiative of initiatives) {
    const mapped: RetainSharedPerformanceInitiative = {
      id: initiative.id,
      memberKeyResultId: initiative.member_key_result_id,
      text: initiative.text,
      position: initiative.position,
      createdAt: initiative.created_at,
      updatedAt: initiative.updated_at,
    };

    const existing =
      initiativesByKeyResult.get(initiative.member_key_result_id) ?? [];

    existing.push(mapped);

    initiativesByKeyResult.set(
      initiative.member_key_result_id,
      existing
    );
  }


  /* ========================================================
     5. Group Key Results by Objective
  ======================================================== */

  const keyResultsByObjective =
    new Map<string, RetainSharedPerformanceKeyResult[]>();

  for (const keyResult of keyResults) {
    const mapped: RetainSharedPerformanceKeyResult = {
      id: keyResult.id,
      memberObjectiveId: keyResult.member_objective_id,
      title: keyResult.title,
      target: keyResult.target,
      currentValue: keyResult.current_value,
      weight: keyResult.weight ?? undefined,
      measurementType: keyResult.measurement_type ?? undefined,
      scoringMethod: keyResult.scoring_method ?? undefined,
      scoringDirection:
        keyResult.scoring_direction ?? "higher_is_better",
      status: keyResult.status,
      isHidden: keyResult.is_hidden,
      position: keyResult.position,
      createdAt: keyResult.created_at,
      updatedAt: keyResult.updated_at,
      initiatives:
        initiativesByKeyResult.get(keyResult.id) ?? [],
    };

    const existing =
      keyResultsByObjective.get(keyResult.member_objective_id) ?? [];

    existing.push(mapped);

    keyResultsByObjective.set(
      keyResult.member_objective_id,
      existing
    );
  }


  /* ========================================================
     6. Return the Shared Identity's Objective Tree
  ======================================================== */

  return objectives.map((objective) => ({
    id: objective.id,
    organizationId: objective.organization_id,
    performanceIdentityId: objective.performance_identity_id,
    title: objective.title,
    description: objective.description ?? undefined,
    weight: objective.weight ?? undefined,
    isHidden: objective.is_hidden,
    position: objective.position,
    createdAt: objective.created_at,
    updatedAt: objective.updated_at,
    keyResults:
      keyResultsByObjective.get(objective.id) ?? [],
  }));
}
