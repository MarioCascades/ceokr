"use server";

import { revalidatePath } from "next/cache";
import {
  createKRTcTrackerRecord,
  deleteKRTcTrackerRecord,
  listKRTcTrackerRecords,
  updateKRTcTrackerRecord,
} from "@/services/krtctrackerservice";
import type {
  CreateKRTcTrackerRecordInput,
  KRTcTrackerKey,
  UpdateKRTcTrackerRecordInput,
} from "@/lib/types/domain/krtctracker";

function revalidateTracker(organizationId: string, trackerKey: KRTcTrackerKey): void {
  const tab = trackerKey === "natasha" ? "KRTcNatasha" : "KRTcMegan";
  revalidatePath(`/runtime?organizationId=${encodeURIComponent(organizationId)}&runtimeTab=${tab}`);
  revalidatePath("/runtime");
}

export async function listKRTcTrackerRecordsAction(input: {
  organizationId: string;
  trackerKey: KRTcTrackerKey;
  reportingYear: number;
  reportingQuarter: 1 | 2 | 3 | 4;
}) {
  return listKRTcTrackerRecords(input);
}

export async function createKRTcTrackerRecordAction(input: CreateKRTcTrackerRecordInput) {
  const record = await createKRTcTrackerRecord(input);
  revalidateTracker(input.organizationId, input.trackerKey);
  return record;
}

export async function updateKRTcTrackerRecordAction(input: {
  organizationId: string;
  trackerKey: KRTcTrackerKey;
  recordId: string;
  changes: UpdateKRTcTrackerRecordInput;
}) {
  const record = await updateKRTcTrackerRecord(input);
  revalidateTracker(input.organizationId, input.trackerKey);
  return record;
}

export async function deleteKRTcTrackerRecordAction(input: {
  organizationId: string;
  trackerKey: KRTcTrackerKey;
  recordId: string;
}) {
  await deleteKRTcTrackerRecord(input);
  revalidateTracker(input.organizationId, input.trackerKey);
  return { success: true };
}
