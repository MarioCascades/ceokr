"use server";

import { supabaseAdmin } from "@/lib/supabase/admin";
import type { RetainSharedPerformanceIdentityKey } from "@/services/retainsharedperformanceauthorization";
import {
  requireRetainSharedIdentityAdmin,
  RETAIN_SHARED_IDENTITY_ORGANIZATION_ID,
} from "@/services/retainsharedidentityadminauthorization";

const VALID_KEYS = [
  "sales",
  "client_success",
  "patient_success",
  "social_media",
] as const satisfies readonly RetainSharedPerformanceIdentityKey[];

export interface RetainSharedIdentityAdminRecord {
  id: string;
  organization_id: string;
  identity_key: RetainSharedPerformanceIdentityKey;
  display_name: string;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

function validateIdentityKey(value: unknown): RetainSharedPerformanceIdentityKey {
  if (
    typeof value !== "string" ||
    !VALID_KEYS.some((key) => key === value)
  ) {
    throw new Error("A valid RETAIN shared identity key is required.");
  }

  return value as RetainSharedPerformanceIdentityKey;
}

export async function listRetainSharedIdentitiesAction(): Promise<
  RetainSharedIdentityAdminRecord[]
> {
  await requireRetainSharedIdentityAdmin();

  const { data, error } = await supabaseAdmin
    .from("performance_identities")
    .select(
      "id, organization_id, identity_key, display_name, is_active, created_at, updated_at"
    )
    .eq("organization_id", RETAIN_SHARED_IDENTITY_ORGANIZATION_ID)
    .order("identity_key", { ascending: true });

  if (error) {
    throw new Error(`Failed to load RETAIN shared identities: ${error.message}`);
  }

  const records = (data ?? []) as RetainSharedIdentityAdminRecord[];

  if (records.length !== VALID_KEYS.length) {
    throw new Error(
      `Expected ${VALID_KEYS.length} RETAIN shared identities; found ${records.length}.`
    );
  }

  return records;
}

export async function updateRetainSharedIdentityNameAction(
  identityKey: RetainSharedPerformanceIdentityKey,
  displayName: string
): Promise<RetainSharedIdentityAdminRecord> {
  await requireRetainSharedIdentityAdmin();

  const key = validateIdentityKey(identityKey);
  const normalizedName = displayName.trim();

  if (!normalizedName) {
    throw new Error("Identity name cannot be empty.");
  }

  if (normalizedName.length > 80) {
    throw new Error("Identity name cannot exceed 80 characters.");
  }

  const { data, error } = await supabaseAdmin
    .from("performance_identities")
    .update({
      display_name: normalizedName,
      updated_at: new Date().toISOString(),
    })
    .eq("organization_id", RETAIN_SHARED_IDENTITY_ORGANIZATION_ID)
    .eq("identity_key", key)
    .select(
      "id, organization_id, identity_key, display_name, is_active, created_at, updated_at"
    )
    .single();

  if (error || !data) {
    throw new Error(
      `Failed to update RETAIN shared identity name: ${error?.message ?? "No identity was returned."}`
    );
  }

  return data as RetainSharedIdentityAdminRecord;
}

export async function setRetainSharedIdentityActiveAction(
  identityKey: RetainSharedPerformanceIdentityKey,
  isActive: boolean
): Promise<RetainSharedIdentityAdminRecord> {
  await requireRetainSharedIdentityAdmin();

  const key = validateIdentityKey(identityKey);

  if (typeof isActive !== "boolean") {
    throw new Error("A valid active status is required.");
  }

  const { data, error } = await supabaseAdmin
    .from("performance_identities")
    .update({
      is_active: isActive,
      updated_at: new Date().toISOString(),
    })
    .eq("organization_id", RETAIN_SHARED_IDENTITY_ORGANIZATION_ID)
    .eq("identity_key", key)
    .select(
      "id, organization_id, identity_key, display_name, is_active, created_at, updated_at"
    )
    .single();

  if (error || !data) {
    throw new Error(
      `Failed to update RETAIN shared identity status: ${error?.message ?? "No identity was returned."}`
    );
  }

  return data as RetainSharedIdentityAdminRecord;
}
