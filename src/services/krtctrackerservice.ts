/** K&R-only TC tracker authorization and business rules. */
import "server-only";
import { requirePermission } from "@/lib/auth/authorization";
import { getAuthorizationContext } from "@/lib/auth/authorizationcontext";
import {
  createKRTcTrackerRecord as insertRecord,
  deleteKRTcTrackerRecord as removeRecord,
  listKRTcTrackerRecords as selectRecords,
  updateKRTcTrackerRecord as saveRecord,
} from "@/lib/repositories/krtctrackerrepository";
import { getKRTcQuarterForMonth } from "@/lib/types/domain/krtctracker";
import type {
  CreateKRTcTrackerRecordInput,
  KRTcTrackerKey,
  UpdateKRTcTrackerRecordInput,
} from "@/lib/types/domain/krtctracker";

export const KR_ORGANIZATION_ID = "717ac467-67e6-40e6-b6e8-16da9c3270c6";
const VIEW_PERMISSION = "custom_tables.view";
const EDIT_PERMISSION = "custom_tables.rows.edit";

function requireKR(organizationId: string): void {
  if (organizationId !== KR_ORGANIZATION_ID) {
    throw new Error("K&R TC Trackers are available only to Kirkland & Redmond Orthodontics.");
  }
}

function validatePeriod(year: number, quarter: number, month?: number): void {
  if (!Number.isInteger(year) || year < 2000 || year > 2200) throw new Error("A valid reporting year is required.");
  if (![1, 2, 3, 4].includes(quarter)) throw new Error("A valid reporting quarter is required.");
  if (month !== undefined && getKRTcQuarterForMonth(month) !== quarter) {
    throw new Error("The reporting month does not belong to the selected quarter.");
  }
}

async function requireView(organizationId: string): Promise<void> {
  requireKR(organizationId);
  await requirePermission(organizationId, VIEW_PERMISSION);
}

async function requireEdit(organizationId: string) {
  requireKR(organizationId);
  await requirePermission(organizationId, EDIT_PERMISSION);
  const context = await getAuthorizationContext(organizationId);
  if (!context) throw new Error("You must be signed in to edit K&R TC Tracker records.");
  return context;
}

export async function listKRTcTrackerRecords(input: {
  organizationId: string;
  trackerKey: KRTcTrackerKey;
  reportingYear: number;
  reportingQuarter: 1 | 2 | 3 | 4;
}) {
  await requireView(input.organizationId);
  validatePeriod(input.reportingYear, input.reportingQuarter);
  return selectRecords(input);
}

export async function createKRTcTrackerRecord(input: CreateKRTcTrackerRecordInput) {
  const context = await requireEdit(input.organizationId);
  validatePeriod(input.reportingYear, input.reportingQuarter, input.reportingMonth);
  return insertRecord(input, context.userId);
}

export async function updateKRTcTrackerRecord(input: {
  organizationId: string;
  trackerKey: KRTcTrackerKey;
  recordId: string;
  changes: UpdateKRTcTrackerRecordInput;
}) {
  const context = await requireEdit(input.organizationId);
  const year = input.changes.reportingYear;
  const quarter = input.changes.reportingQuarter;
  const month = input.changes.reportingMonth;
  if (year !== undefined && quarter !== undefined) validatePeriod(year, quarter, month);
  else if (month !== undefined && quarter !== undefined && getKRTcQuarterForMonth(month) !== quarter) {
    throw new Error("The reporting month does not belong to the selected quarter.");
  }
  return saveRecord({ ...input, actorUserId: context.userId });
}

export async function deleteKRTcTrackerRecord(input: {
  organizationId: string;
  trackerKey: KRTcTrackerKey;
  recordId: string;
}) {
  await requireEdit(input.organizationId);
  return removeRecord(input);
}
