/** Server-side persistence for K&R TC tracker records. */
import "server-only";
import { supabaseAdmin } from "@/lib/supabase/admin";
import type {
  CreateKRTcTrackerRecordInput,
  KRTcTrackerRecord,
  KRTcTrackerRowData,
  UpdateKRTcTrackerRecordInput,
} from "@/lib/types/domain/krtctracker";

interface KRTcTrackerRecordDb {
  id: string;
  organization_id: string;
  tracker_key: "natasha" | "megan";
  reporting_year: number;
  reporting_quarter: 1 | 2 | 3 | 4;
  reporting_month: number;
  visit_date: string | null;
  patient_name: string | null;
  doctor: string | null;
  tx_investment: number | null;
  row_data: KRTcTrackerRowData;
  position: number;
  source_import_key: string | null;
  created_by: string | null;
  updated_by: string | null;
  created_at: string;
  updated_at: string;
}

function mapRecord(row: KRTcTrackerRecordDb): KRTcTrackerRecord {
  return {
    id: row.id,
    organizationId: row.organization_id,
    trackerKey: row.tracker_key,
    reportingYear: row.reporting_year,
    reportingQuarter: row.reporting_quarter,
    reportingMonth: row.reporting_month,
    visitDate: row.visit_date,
    patientName: row.patient_name,
    doctor: row.doctor,
    txInvestment: row.tx_investment,
    rowData: row.row_data ?? {},
    position: row.position,
    sourceImportKey: row.source_import_key,
    createdBy: row.created_by,
    updatedBy: row.updated_by,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function throwIfError(error: { message: string } | null): void {
  if (error) throw new Error(`K&R TC Tracker database error: ${error.message}`);
}

export async function listKRTcTrackerRecords(input: {
  organizationId: string;
  trackerKey: "natasha" | "megan";
  reportingYear: number;
  reportingQuarter: 1 | 2 | 3 | 4;
}): Promise<KRTcTrackerRecord[]> {
  const { data, error } = await supabaseAdmin
    .from("kr_tc_tracker_records")
    .select("*")
    .eq("organization_id", input.organizationId)
    .eq("tracker_key", input.trackerKey)
    .eq("reporting_year", input.reportingYear)
    .eq("reporting_quarter", input.reportingQuarter)
    .order("reporting_month", { ascending: true })
    .order("position", { ascending: true })
    .order("created_at", { ascending: true });
  throwIfError(error);
  return (data ?? []).map((row) => mapRecord(row as KRTcTrackerRecordDb));
}

export async function createKRTcTrackerRecord(
  input: CreateKRTcTrackerRecordInput,
  actorUserId: string
): Promise<KRTcTrackerRecord> {
  const { data, error } = await supabaseAdmin
    .from("kr_tc_tracker_records")
    .insert({
      organization_id: input.organizationId,
      tracker_key: input.trackerKey,
      reporting_year: input.reportingYear,
      reporting_quarter: input.reportingQuarter,
      reporting_month: input.reportingMonth,
      visit_date: input.visitDate ?? null,
      patient_name: input.patientName ?? null,
      doctor: input.doctor ?? null,
      tx_investment: input.txInvestment ?? null,
      row_data: input.rowData,
      position: input.position ?? 0,
      created_by: actorUserId,
      updated_by: actorUserId,
    })
    .select("*")
    .single();
  throwIfError(error);
  return mapRecord(data as KRTcTrackerRecordDb);
}

export async function updateKRTcTrackerRecord(input: {
  organizationId: string;
  trackerKey: "natasha" | "megan";
  recordId: string;
  changes: UpdateKRTcTrackerRecordInput;
  actorUserId: string;
}): Promise<KRTcTrackerRecord> {
  const changes: Record<string, unknown> = { updated_by: input.actorUserId };
  if (input.changes.reportingYear !== undefined) changes.reporting_year = input.changes.reportingYear;
  if (input.changes.reportingQuarter !== undefined) changes.reporting_quarter = input.changes.reportingQuarter;
  if (input.changes.reportingMonth !== undefined) changes.reporting_month = input.changes.reportingMonth;
  if (input.changes.visitDate !== undefined) changes.visit_date = input.changes.visitDate;
  if (input.changes.patientName !== undefined) changes.patient_name = input.changes.patientName;
  if (input.changes.doctor !== undefined) changes.doctor = input.changes.doctor;
  if (input.changes.txInvestment !== undefined) changes.tx_investment = input.changes.txInvestment;
  if (input.changes.rowData !== undefined) changes.row_data = input.changes.rowData;
  if (input.changes.position !== undefined) changes.position = input.changes.position;

  const { data, error } = await supabaseAdmin
    .from("kr_tc_tracker_records")
    .update(changes)
    .eq("organization_id", input.organizationId)
    .eq("tracker_key", input.trackerKey)
    .eq("id", input.recordId)
    .select("*")
    .single();
  throwIfError(error);
  return mapRecord(data as KRTcTrackerRecordDb);
}

export async function deleteKRTcTrackerRecord(input: {
  organizationId: string;
  trackerKey: "natasha" | "megan";
  recordId: string;
}): Promise<void> {
  const { error } = await supabaseAdmin
    .from("kr_tc_tracker_records")
    .delete()
    .eq("organization_id", input.organizationId)
    .eq("tracker_key", input.trackerKey)
    .eq("id", input.recordId);
  throwIfError(error);
}
