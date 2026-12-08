/**
 * ==========================================================
 * Headwaters Performance Platform
 * RETAIN Shared Performance Authorization
 * ----------------------------------------------------------
 * Server-side authorization for RETAIN's four shared
 * performance identities.
 *
 * Access model:
 * - The actor must have a valid Supabase Auth session.
 * - The actor must map to an active application User.
 * - The application User must have a RETAIN membership.
 * - The requested shared identity must belong to RETAIN
 *   and be active.
 *
 * The service-role client is used only after the actor and
 * RETAIN membership have been validated with the authenticated
 * cookie-bound server client.
 *
 * This module must remain server-side infrastructure.
 * Never import it into a Client Component.
 * ==========================================================
 */

import "server-only";

import { createSupabaseServerClient } from "@/lib/supabase/server";
import { supabaseAdmin } from "@/lib/supabase/admin";


/* ==========================================================
   RETAIN Identity Definitions
========================================================== */

export const RETAIN_ORGANIZATION_ID =
  "9e8ff22d-8d6e-4c2d-9b88-b4bd56fe29ac";

export type RetainSharedPerformanceIdentityKey =
  | "sales"
  | "client_success"
  | "patient_success"
  | "social_media";


/* ==========================================================
   Authorized Context
========================================================== */

export interface RetainSharedPerformanceIdentity {
  id: string;
  organization_id: string;
  identity_key: RetainSharedPerformanceIdentityKey;
  display_name: string;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface RetainSharedPerformanceAccessContext {
  authUserId: string;
  applicationUserId: string;
  organizationMembershipId: string;
  identity: RetainSharedPerformanceIdentity;
}


/* ==========================================================
   Require RETAIN Shared Performance Access
   ----------------------------------------------------------
   This function deliberately does not check
   is_performance_participant.

   RETAIN employees can access shared performance identities
   through their active application account and RETAIN
   organization membership, regardless of whether they have
   an individual performance sheet.

   All four shared identities currently have the same
   employee access model: read and edit.
========================================================== */

export async function requireRetainSharedPerformanceAccess(
  identityKey: RetainSharedPerformanceIdentityKey
): Promise<RetainSharedPerformanceAccessContext> {

  /* ========================================================
     1. Authenticate the Actor
  ======================================================== */

  const supabaseServer =
    await createSupabaseServerClient();

  const {
    data: {
      user: authUser,
    },
    error: authError,
  } = await supabaseServer.auth.getUser();

  if (authError) {
    throw new Error(
      `Failed to authenticate RETAIN shared performance access: ${authError.message}`
    );
  }

  if (!authUser) {
    throw new Error(
      "Sign in is required to access RETAIN shared performance."
    );
  }


  /* ========================================================
     2. Resolve the Application User
  ======================================================== */

  const {
    data: applicationUser,
    error: applicationUserError,
  } = await supabaseServer
    .from("users")
    .select("id, is_active")
    .eq(
      "auth_user_id",
      authUser.id
    )
    .maybeSingle();

  if (applicationUserError) {
    throw new Error(
      `Failed to resolve the application user: ${applicationUserError.message}`
    );
  }

  if (
    !applicationUser ||
    applicationUser.is_active !== true
  ) {
    throw new Error(
      "An active Headwaters user account is required to access RETAIN shared performance."
    );
  }


  /* ========================================================
     3. Validate RETAIN Organization Membership
  ======================================================== */

  const {
    data: membership,
    error: membershipError,
  } = await supabaseServer
    .from("organization_memberships")
    .select("id")
    .eq(
      "user_id",
      applicationUser.id
    )
    .eq(
      "organization_id",
      RETAIN_ORGANIZATION_ID
    )
    .maybeSingle();

  if (membershipError) {
    throw new Error(
      `Failed to validate RETAIN organization membership: ${membershipError.message}`
    );
  }

  if (!membership) {
    throw new Error(
      "Active RETAIN organization membership is required to access shared performance."
    );
  }


  /* ========================================================
     4. Validate the Shared Identity
     --------------------------------------------------------
     Privileged access begins only after the authenticated
     actor and RETAIN membership have been validated above.
  ======================================================== */

  const {
    data: identity,
    error: identityError,
  } = await supabaseAdmin
    .from("performance_identities")
    .select(
      "id, organization_id, identity_key, display_name, is_active, created_at, updated_at"
    )
    .eq(
      "organization_id",
      RETAIN_ORGANIZATION_ID
    )
    .eq(
      "identity_key",
      identityKey
    )
    .eq(
      "is_active",
      true
    )
    .maybeSingle();

  if (identityError) {
    throw new Error(
      `Failed to validate the RETAIN shared performance identity: ${identityError.message}`
    );
  }

  if (!identity) {
    throw new Error(
      "The requested RETAIN shared performance identity does not exist or is inactive."
    );
  }


  /* ========================================================
     5. Return the Authorized Context
  ======================================================== */

  return {
    authUserId: authUser.id,
    applicationUserId: applicationUser.id,
    organizationMembershipId: membership.id,
    identity: identity as RetainSharedPerformanceIdentity,
  };
}
