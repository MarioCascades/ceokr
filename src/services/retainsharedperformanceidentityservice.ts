/**
 * ==========================================================
 * Headwaters Performance Platform
 * RETAIN Shared Performance Identity Service
 * ----------------------------------------------------------
 * Authorized access to RETAIN's permanent shared
 * performance identities.
 *
 * This service delegates actor, application-user, RETAIN
 * membership, and identity validation to the dedicated
 * authorization service.
 *
 * It does not access the database directly and does not
 * bypass existing Member OKR or Runtime authorization.
 * ==========================================================
 */

import {
  requireRetainSharedPerformanceAccess,
  type RetainSharedPerformanceAccessContext,
  type RetainSharedPerformanceIdentityKey,
} from "@/services/retainsharedperformanceauthorization";


/* ==========================================================
   Supported Identity Keys
========================================================== */

const RETAIN_SHARED_IDENTITY_KEYS = [
  "sales",
  "client_success",
  "patient_success",
  "social_media",
] as const satisfies readonly RetainSharedPerformanceIdentityKey[];


/* ==========================================================
   Runtime Input Validation
   ----------------------------------------------------------
   TypeScript types do not validate values received at
   runtime from Server Actions, route parameters, or other
   untrusted boundaries.
========================================================== */

function isRetainSharedPerformanceIdentityKey(
  value: unknown
): value is RetainSharedPerformanceIdentityKey {
  return (
    typeof value === "string" &&
    RETAIN_SHARED_IDENTITY_KEYS.some(
      (identityKey) => identityKey === value
    )
  );
}

function requireValidIdentityKey(
  value: unknown
): RetainSharedPerformanceIdentityKey {
  if (!isRetainSharedPerformanceIdentityKey(value)) {
    throw new Error(
      "A valid RETAIN shared performance identity key is required."
    );
  }

  return value;
}


/* ==========================================================
   Load One Authorized Shared Identity
========================================================== */

export async function loadRetainSharedPerformanceIdentity(
  identityKey: unknown
): Promise<RetainSharedPerformanceAccessContext> {
  const validatedIdentityKey =
    requireValidIdentityKey(identityKey);

  return requireRetainSharedPerformanceAccess(
    validatedIdentityKey
  );
}


/* ==========================================================
   Load All Authorized Shared Identities
   ----------------------------------------------------------
   Each identity is independently authorized. An inactive
   or missing identity causes an error rather than being
   silently omitted.
========================================================== */

export async function loadAllRetainSharedPerformanceIdentities(): Promise<
  RetainSharedPerformanceAccessContext[]
> {
  return Promise.all(
    RETAIN_SHARED_IDENTITY_KEYS.map(
      (identityKey) =>
        requireRetainSharedPerformanceAccess(identityKey)
    )
  );
}
