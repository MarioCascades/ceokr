/**
 * ==========================================================
 * Headwaters Performance Platform
 * RETAIN Shared Identity Administration Authorization
 * ----------------------------------------------------------
 * Restricts the RETAIN shared identity administration area
 * to active RETAIN Organization Admins and Platform
 * Super Admins. This is separate from employee Runtime
 * authorization, which remains membership-based.
 * ==========================================================
 */

import "server-only";

import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getAuthorizationContext } from "@/lib/auth/authorizationcontext";

export const RETAIN_SHARED_IDENTITY_ORGANIZATION_ID =
  "9e8ff22d-8d6e-4c2d-9b88-b4bd56fe29ac";

export async function requireRetainSharedIdentityAdmin(): Promise<void> {
  const context = await getAuthorizationContext(
    RETAIN_SHARED_IDENTITY_ORGANIZATION_ID
  );

  if (!context) {
    throw new Error(
      "RETAIN Organization Admin or Platform Super Admin access is required."
    );
  }

  if (context.isPlatformSuperAdmin) {
    return;
  }

  if (!context.membershipId) {
    throw new Error(
      "RETAIN Organization Admin or Platform Super Admin access is required."
    );
  }

  const supabaseServer = await createSupabaseServerClient();

  const { data: membershipRoles, error: membershipRolesError } =
    await supabaseServer
      .from("membership_roles")
      .select("role_id")
      .eq("organization_membership_id", context.membershipId)
      .eq("organization_id", RETAIN_SHARED_IDENTITY_ORGANIZATION_ID);

  if (membershipRolesError) {
    throw new Error(
      `Failed to validate RETAIN administrative roles: ${membershipRolesError.message}`
    );
  }

  const roleIds = (membershipRoles ?? []).map((item) => item.role_id);

  if (roleIds.length === 0) {
    throw new Error(
      "RETAIN Organization Admin or Platform Super Admin access is required."
    );
  }

  const { data: adminRole, error: adminRoleError } =
    await supabaseServer
      .from("roles")
      .select("id")
      .in("id", roleIds)
      .eq("organization_id", RETAIN_SHARED_IDENTITY_ORGANIZATION_ID)
      .eq("is_active", true)
      .ilike("name", "Organization Admin")
      .maybeSingle();

  if (adminRoleError) {
    throw new Error(
      `Failed to validate the RETAIN Organization Admin role: ${adminRoleError.message}`
    );
  }

  if (!adminRole) {
    throw new Error(
      "RETAIN Organization Admin or Platform Super Admin access is required."
    );
  }
}
