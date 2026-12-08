/**
 * ==========================================================
 * Headwaters
 *
 * RETAIN Shared Performance Instance Repository
 * ----------------------------------------------------------
 * Server-side persistence for monthly Runtime executions
 * owned by RETAIN shared performance identities.
 *
 * Authorization is performed by the service layer before
 * repository access. This repository uses the service-role
 * client only on the server and scopes every operation by
 * organization + performance identity.
 *
 * Individual member and legacy assignment records are not
 * handled by this repository.
 * ==========================================================
 */

import "server-only";

import { supabaseAdmin } from "@/lib/supabase/admin";

import type {
  PerformanceInstance,
} from "@/lib/domain/performanceinstance";

/* ==========================================================
   Database Record
========================================================== */

interface PerformanceInstanceRecord {
  id: string;
  organization_id: string;
  assignment_id: string | null;
  performance_sheet_id: string;
  member_id: string | null;
  performance_identity_id: string | null;
  performance_month: string;
  overall_score: number;
  progress: number;
  status: PerformanceInstance["status"];
  employee_comments: string | null;
  manager_comments: string | null;
  created_at: string;
  updated_at: string;
  started_at: string | null;
  submitted_at: string | null;
  approved_at: string | null;
  completed_at: string | null;
}

/* ==========================================================
   Mapper
========================================================== */

function mapRecordToPerformanceInstance(
  record: PerformanceInstanceRecord
): PerformanceInstance {
  return {
    id: record.id,
    organizationId: record.organization_id,
    assignmentId: record.assignment_id ?? undefined,
    performanceSheetId: record.performance_sheet_id,
    memberId: record.member_id ?? undefined,
    performanceIdentityId:
      record.performance_identity_id ?? undefined,
    performanceMonth: record.performance_month,
    overallScore: record.overall_score,
    progress: record.progress,
    status: record.status,
    employeeComments: record.employee_comments ?? undefined,
    managerComments: record.manager_comments ?? undefined,
    createdAt: record.created_at,
    updatedAt: record.updated_at,
    startedAt: record.started_at ?? undefined,
    submittedAt: record.submitted_at ?? undefined,
    approvedAt: record.approved_at ?? undefined,
    completedAt: record.completed_at ?? undefined,
  };
}

/* ==========================================================
   Shared Identity Input
========================================================== */

export interface CreateRetainSharedPerformanceInstanceInput {
  organizationId: string;
  performanceIdentityId: string;
  performanceSheetId: string;
  performanceMonth: string;
  overallScore?: number;
  progress?: number;
  status?: PerformanceInstance["status"];
  employeeComments?: string;
  managerComments?: string;
  startedAt?: string;
  submittedAt?: string;
  approvedAt?: string;
  completedAt?: string;
}

/* ==========================================================
   Find By Shared Identity And Month
========================================================== */

export async function findRetainSharedPerformanceInstanceByIdentityAndMonth(
  organizationId: string,
  performanceIdentityId: string,
  performanceMonth: string
): Promise<PerformanceInstance | null> {
  const { data, error } = await supabaseAdmin
    .from("performance_instances")
    .select("*")
    .eq("organization_id", organizationId)
    .eq("performance_identity_id", performanceIdentityId)
    .eq("performance_month", performanceMonth)
    .maybeSingle();

  if (error) {
    throw new Error(
      `Failed to load RETAIN shared monthly performance instance: ${error.message}`
    );
  }

  if (!data) {
    return null;
  }

  const instance =
    mapRecordToPerformanceInstance(data as PerformanceInstanceRecord);

  if (instance.memberId || instance.assignmentId) {
    throw new Error(
      "Shared performance instance has an invalid individual or assignment owner."
    );
  }

  return instance;
}

/* ==========================================================
   Find Shared Identity History
========================================================== */

export async function findRetainSharedPerformanceInstancesByIdentity(
  organizationId: string,
  performanceIdentityId: string
): Promise<PerformanceInstance[]> {
  const { data, error } = await supabaseAdmin
    .from("performance_instances")
    .select("*")
    .eq("organization_id", organizationId)
    .eq("performance_identity_id", performanceIdentityId)
    .order("performance_month", { ascending: false });

  if (error) {
    throw new Error(
      `Failed to load RETAIN shared performance history: ${error.message}`
    );
  }

  return (data as PerformanceInstanceRecord[]).map((record) => {
    const instance = mapRecordToPerformanceInstance(record);

    if (instance.memberId || instance.assignmentId) {
      throw new Error(
        "Shared performance instance has an invalid individual or assignment owner."
      );
    }

    return instance;
  });
}

/* ==========================================================
   Create Shared Identity Instance
========================================================== */

export async function createRetainSharedPerformanceInstance(
  input: CreateRetainSharedPerformanceInstanceInput
): Promise<PerformanceInstance> {
  if (!input.organizationId.trim()) {
    throw new Error("Organization ID is required.");
  }

  if (!input.performanceIdentityId.trim()) {
    throw new Error("Performance identity ID is required.");
  }

  if (!input.performanceSheetId.trim()) {
    throw new Error("Published Performance Sheet ID is required.");
  }

  if (!/^\d{4}-\d{2}-01$/.test(input.performanceMonth)) {
    throw new Error(
      "Performance month must be stored as the first day of the month (YYYY-MM-01)."
    );
  }

  const { data, error } = await supabaseAdmin
    .from("performance_instances")
    .insert({
      organization_id: input.organizationId,
      assignment_id: null,
      performance_sheet_id: input.performanceSheetId,
      member_id: null,
      performance_identity_id: input.performanceIdentityId,
      performance_month: input.performanceMonth,
      overall_score: input.overallScore ?? 100,
      progress: input.progress ?? 0,
      status: input.status ?? "not_started",
      employee_comments: input.employeeComments ?? null,
      manager_comments: input.managerComments ?? null,
      started_at: input.startedAt ?? null,
      submitted_at: input.submittedAt ?? null,
      approved_at: input.approvedAt ?? null,
      completed_at: input.completedAt ?? null,
    })
    .select("*")
    .single();

  if (error) {
    throw new Error(
      `Failed to create RETAIN shared performance instance: ${error.message}`
    );
  }

  return mapRecordToPerformanceInstance(
    data as PerformanceInstanceRecord
  );
}
