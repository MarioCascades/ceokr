/**
 * ==========================================================
 * Headwaters | Kirkland & Redmond Orthodontics
 * TC Tracker domain types
 * ==========================================================
 * These types are intentionally K&R-specific. Natasha and
 * Megan have distinct tracker schemas, while sharing the
 * same quarter/month persistence contract.
 */

export type KRTcTrackerKey = "natasha" | "megan";

export type KRTcQuarter = 1 | 2 | 3 | 4;

export type KRTcTrackerRowData = Record<string, unknown>;

export interface KRTcTrackerRecord {
  id: string;
  organizationId: string;
  trackerKey: KRTcTrackerKey;
  reportingYear: number;
  reportingQuarter: KRTcQuarter;
  reportingMonth: number;
  visitDate: string | null;
  patientName: string | null;
  doctor: string | null;
  txInvestment: number | null;
  rowData: KRTcTrackerRowData;
  position: number;
  sourceImportKey: string | null;
  createdBy: string | null;
  updatedBy: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ListKRTcTrackerRecordsInput {
  organizationId: string;
  trackerKey: KRTcTrackerKey;
  reportingYear: number;
  reportingQuarter: KRTcQuarter;
}

export interface CreateKRTcTrackerRecordInput {
  organizationId: string;
  trackerKey: KRTcTrackerKey;
  visitDate?: string | null;
  reportingYear: number;
  reportingQuarter: KRTcQuarter;
  reportingMonth: number;
  patientName?: string | null;
  doctor?: string | null;
  txInvestment?: number | null;
  rowData: KRTcTrackerRowData;
  position?: number;
}

export interface UpdateKRTcTrackerRecordInput {
  visitDate?: string | null;
  reportingYear?: number;
  reportingQuarter?: KRTcQuarter;
  reportingMonth?: number;
  patientName?: string | null;
  doctor?: string | null;
  txInvestment?: number | null;
  rowData?: KRTcTrackerRowData;
  position?: number;
}

export interface KRTcTrackerPeriodSummary {
  reportingYear: number;
  reportingQuarter: KRTcQuarter;
  reportingMonth: number;
  recordCount: number;
  txInvestmentTotal: number;
}

export function getKRTcQuarterForMonth(month: number): KRTcQuarter {
  if (!Number.isInteger(month) || month < 1 || month > 12) {
    throw new Error("Reporting month must be between 1 and 12.");
  }

  return (Math.floor((month - 1) / 3) + 1) as KRTcQuarter;
}
