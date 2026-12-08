/**
 * ==========================================================
 * Headwaters Performance Platform
 *
 * RETAIN Shared Performance Execution Service
 * ----------------------------------------------------------
 * Resolves and creates monthly Runtime executions for
 * RETAIN's permanent shared performance identities.
 *
 * This is intentionally separate from the individual-member
 * execution service. It does not create fake users, member
 * memberships, assignments, or employee performance records.
 *
 * Existing historical instances are returned without
 * configuration synchronization. A newly created month is
 * initialized once from the identity's current persistent OKRs.
 * The active month may be synchronized on subsequent loads.
 * ==========================================================
 */

import {
  getOrganization,
} from "@/services/organization.service";

import {
  loadRetainSharedPerformanceIdentity,
} from "@/services/retainsharedperformanceidentityservice";

import type {
  RetainSharedPerformanceIdentityKey,
} from "@/services/retainsharedperformanceauthorization";

import {
  loadLatestPublishedForOrganization,
  saveBuilderDocument,
  publishPerformanceSheet,
} from "@/lib/repositories/performancesheetrepository";

import {
  createRetainSharedPerformanceInstance,
  findRetainSharedPerformanceInstanceByIdentityAndMonth,
} from "@/lib/repositories/retainsharedperformanceinstancerepository";

import {
  initializeRetainSharedPerformanceInstance,
} from "@/lib/runtime/initializeretainsharedperformanceinstance";

import {
  initialBuilderDocument,
} from "@/lib/builder/builderdefaults";

import type {
  PerformanceInstance,
} from "@/lib/domain/performanceinstance";

/* ==========================================================
   Performance Month
========================================================== */

function normalizePerformanceMonth(
  performanceMonth: string
): string {
  const value = performanceMonth.trim();
  const match = /^(\d{4})-(\d{2})(?:-(\d{2}))?$/.exec(value);

  if (!match) {
    throw new Error(
      "Performance month must use YYYY-MM or YYYY-MM-DD format."
    );
  }

  const year = Number(match[1]);
  const month = Number(match[2]);

  if (month < 1 || month > 12) {
    throw new Error(
      "Performance month contains an invalid month."
    );
  }

  return `${year.toString().padStart(4, "0")}-${month
    .toString()
    .padStart(2, "0")}-01`;
}

function validatePerformanceMonth(
  performanceMonth: string
): string {
  const normalizedMonth =
    normalizePerformanceMonth(performanceMonth);

  const now = new Date();

  const currentMonth =
    `${now.getUTCFullYear()}-${(now.getUTCMonth() + 1)
      .toString()
      .padStart(2, "0")}-01`;

  if (normalizedMonth > currentMonth) {
    throw new Error(
      "Future performance months cannot be created."
    );
  }

  return normalizedMonth;
}

function getCurrentPerformanceMonth(): string {
  const now = new Date();

  return `${now.getUTCFullYear()}-${(now.getUTCMonth() + 1)
    .toString()
    .padStart(2, "0")}-01`;
}

/* ==========================================================
   Ensure Published Organization Workspace

   Reuses the organization's single published Performance
   Workspace. It does not create or modify individual Member
   OKRs or shared identity definitions.
========================================================== */

async function ensurePublishedPerformanceWorkspace(
  organizationId: string
) {
  const normalizedOrganizationId = organizationId.trim();

  if (!normalizedOrganizationId) {
    throw new Error(
      "Organization ID is required to load the Performance Workspace."
    );
  }

  const [organizationResult, performanceSheetResult] =
    await Promise.allSettled([
      getOrganization(normalizedOrganizationId),
      loadLatestPublishedForOrganization(normalizedOrganizationId),
    ]);

  if (organizationResult.status === "rejected") {
    throw organizationResult.reason;
  }

  const organization = organizationResult.value;

  if (
    !organization ||
    organization.id !== normalizedOrganizationId
  ) {
    throw new Error(
      "The requested organization could not be found."
    );
  }

  if (performanceSheetResult.status === "rejected") {
    throw performanceSheetResult.reason;
  }

  let performanceSheet = performanceSheetResult.value;

  if (!performanceSheet) {
    const initialDocument = {
      ...initialBuilderDocument,
      organization: {
        ...initialBuilderDocument.organization,
        companyName: organization.company_name,
        logoUrl: organization.logo_url ?? "",
      },
    };

    performanceSheet = await saveBuilderDocument(
      normalizedOrganizationId,
      initialDocument
    );
  }

  if (
    performanceSheet.organization_id !== normalizedOrganizationId
  ) {
    throw new Error(
      "The Performance Workspace does not belong to the requested organization."
    );
  }

  if (performanceSheet.status !== "published") {
    performanceSheet = await publishPerformanceSheet(
      normalizedOrganizationId,
      performanceSheet.id
    );
  }

  if (performanceSheet.status !== "published") {
    throw new Error(
      "The organization's Performance Workspace could not be published."
    );
  }

  return performanceSheet;
}

/* ==========================================================
   Get Or Create RETAIN Shared Performance Execution
========================================================== */

/**
 * Gets or creates one monthly Runtime Performance Instance
 * for a selected RETAIN shared identity.
 *
 * Authorization:
 * - Validates the signed-in actor's active application user.
 * - Validates active RETAIN organization membership.
 * - Resolves the active shared identity by its stable key.
 *
 * Snapshot behavior:
 * - Existing current-month instance: synchronize configuration.
 * - Existing historical instance: return without synchronization.
 * - Newly created instance: initialize once for that month.
 */
export async function getOrCreateRetainSharedPerformanceExecutionForMonth(
  identityKey: RetainSharedPerformanceIdentityKey,
  performanceMonth: string
): Promise<PerformanceInstance> {
  // Authorize before accessing the identity-scoped repository.
  const access =
    await loadRetainSharedPerformanceIdentity(identityKey);

  const organizationId =
    access.identity.organization_id;

  if (!organizationId) {
    throw new Error(
      "The RETAIN shared identity is missing its organization."
    );
  }

  const normalizedMonth =
    validatePerformanceMonth(performanceMonth);

  const existing =
    await findRetainSharedPerformanceInstanceByIdentityAndMonth(
      organizationId,
      access.identity.id,
      normalizedMonth
    );

  if (existing) {
    if (normalizedMonth === getCurrentPerformanceMonth()) {
      await initializeRetainSharedPerformanceInstance(
        identityKey,
        existing.id
      );
    }

    return existing;
  }

  const performanceSheet =
    await ensurePublishedPerformanceWorkspace(organizationId);

  const now = new Date().toISOString();

  const performanceInstance =
    await createRetainSharedPerformanceInstance({
      organizationId,
      performanceIdentityId: access.identity.id,
      performanceSheetId: performanceSheet.id,
      performanceMonth: normalizedMonth,
      overallScore: 0,
      progress: 0,
      status: "in_progress",
      startedAt: now,
    });

  await initializeRetainSharedPerformanceInstance(
    identityKey,
    performanceInstance.id
  );

  return performanceInstance;
}
