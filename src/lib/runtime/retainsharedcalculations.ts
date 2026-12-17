/**
 * ==========================================================
 * Headwaters Performance Platform
 * RETAIN Shared Runtime Calculations
 * ----------------------------------------------------------
 * Pure calculation helpers for RETAIN's permanent shared
 * performance identities only.
 *
 * This module is intentionally independent of the generic
 * Member Runtime scoring and calculation paths.
 * It does not read or write Supabase data.
 * ==========================================================
 */

export const RETAIN_SHARED_IDENTITY_IDS = {
  patientSuccess: "1a6aa4c0-1f4d-415b-a7a3-8fe7356f473a",
  clientSuccess: "c635c468-f108-4a2b-8b51-1753c555b07f",
} as const;

export const RETAIN_SHARED_KEY_RESULT_IDS = {
  clientSuccess: {
    totalPractices: "93452ba7-20fe-48c2-8acf-31d97b91233d",
    activePractices: "74cc20a4-6402-4796-80b6-bf95c542e35f",
    mtdRevenue: "ce2691ff-8943-48c3-81f3-202916c7e46e",
    revenuePerClient: "b9a0f6ff-e197-4458-ae25-4291a3b2b4db",
  },
  patientSuccess: {
    supportTickets: "95b7d4ed-d844-457d-a597-4bef7bef5b38",
    supportTicketsResolved: "cb2b996f-ec7d-470e-b58c-9ab62ecd7934",
    patientsWithSupportNeed: "23b63ef1-bf56-4fce-9733-03a116f3bfef",
    activePatientTotals: "aae6d793-99b4-4e7a-ad17-5973a7c36b55",
    mtdArchOrders: "901c2427-3471-4896-96bd-a7e0ff0b31e6",
    averageArchesPerDay: "11f7e834-c5e7-435c-b455-39d515c69a92",
  },
} as const;

export type RetainCalculationValue = string | number;
export type RetainCalculationValueMap = Record<string, RetainCalculationValue>;
export type RetainCalculationScoreMap = Record<string, number>;

export interface RetainSharedCalculationInput {
  identityId: string;
  /** Selected Runtime month in YYYY-MM or YYYY-MM-DD format. */
  performanceMonth: string;
  /** Actual current-month values keyed by persistent source KR ID. */
  currentValues: RetainCalculationValueMap;
  /** Current-month configured/snapshot targets keyed by source KR ID. */
  currentTargets: RetainCalculationValueMap;
  /** Previous-month actual values keyed by persistent source KR ID. */
  previousValues: RetainCalculationValueMap;
  /** Previous-month scores keyed by persistent source KR ID. */
  previousScores: RetainCalculationScoreMap;
}

export interface RetainSharedCalculationResult {
  /** Calculated target overrides, keyed by persistent source KR ID. */
  targetOverrides: RetainCalculationValueMap;
  /** Calculated current-value overrides, keyed by persistent source KR ID. */
  currentValueOverrides: RetainCalculationValueMap;
  /** Calculated Last Month display overrides, keyed by persistent source KR ID. */
  previousValueOverrides: RetainCalculationValueMap;
}

function toFiniteNumber(value: RetainCalculationValue | undefined): number | undefined {
  if (value === undefined || value === null) return undefined;

  const normalized = String(value)
    .replace(/[$,%\s,]/g, "")
    .trim();

  if (!normalized) return undefined;

  const parsed = Number(normalized);
  return Number.isFinite(parsed) ? parsed : undefined;
}

function divide(numerator: number | undefined, denominator: number | undefined): number | undefined {
  if (
    numerator === undefined ||
    denominator === undefined ||
    denominator === 0
  ) {
    return undefined;
  }

  const result = numerator / denominator;
  return Number.isFinite(result) ? result : undefined;
}

function getDaysInPerformanceMonth(performanceMonth: string): number {
  const match = /^(\d{4})-(\d{2})(?:-(\d{2}))?$/.exec(performanceMonth.trim());
  if (!match) {
    throw new Error("Performance month must use YYYY-MM or YYYY-MM-DD format.");
  }

  const year = Number(match[1]);
  const month = Number(match[2]);
  if (month < 1 || month > 12) {
    throw new Error("Performance month contains an invalid month.");
  }

  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

/**
 * Calculates RETAIN's documented shared-identity formulas.
 *
 * Undefined inputs or zero denominators produce no override. The caller
 * should retain the existing monthly value in those cases; this function
 * deliberately does not invent a fallback value.
 */
export function calculateRetainSharedKeyResults(
  input: RetainSharedCalculationInput
): RetainSharedCalculationResult {
  const result: RetainSharedCalculationResult = {
    targetOverrides: {},
    currentValueOverrides: {},
    previousValueOverrides: {},
  };

  if (input.identityId === RETAIN_SHARED_IDENTITY_IDS.clientSuccess) {
    const ids = RETAIN_SHARED_KEY_RESULT_IDS.clientSuccess;

    // 1. Active Practices Target = current-month Total Practices actual * 90%,
    // rounded to the nearest whole number.
    const totalPractices = toFiniteNumber(input.currentValues[ids.totalPractices]);
    if (totalPractices !== undefined) {
      result.targetOverrides[ids.activePractices] = Math.round(totalPractices * 0.9);
    }

    // 2. Revenue / Client Last Month = previous MTD Revenue / previous Total Practices.
    const previousRevenuePerClient = divide(
      toFiniteNumber(input.previousValues[ids.mtdRevenue]),
      toFiniteNumber(input.previousValues[ids.totalPractices])
    );
    if (previousRevenuePerClient !== undefined) {
      result.previousValueOverrides[ids.revenuePerClient] = previousRevenuePerClient;
      // 3. Revenue / Client Target = that same previous-month actual ratio.
      result.targetOverrides[ids.revenuePerClient] = previousRevenuePerClient;
    }

    // 4. Revenue / Client Current Value = current-month MTD Revenue actual /
    // current-month Total Practices actual.
    const currentRevenuePerClient = divide(
      toFiniteNumber(input.currentValues[ids.mtdRevenue]),
      totalPractices
    );
    if (currentRevenuePerClient !== undefined) {
      result.currentValueOverrides[ids.revenuePerClient] = currentRevenuePerClient;
    }
  }

  if (input.identityId === RETAIN_SHARED_IDENTITY_IDS.patientSuccess) {
    const ids = RETAIN_SHARED_KEY_RESULT_IDS.patientSuccess;

    // 5. Support Tickets Target = 7,134 * the current-month support-need
    // percentage target. Stored percentage targets are expressed in points
    // (for example, 3 means 3%), so convert percentage points to a fraction.
    const supportNeedTarget = toFiniteNumber(
      input.currentTargets[ids.patientsWithSupportNeed]
    );
    if (supportNeedTarget !== undefined) {
      result.targetOverrides[ids.supportTickets] = Math.round(
        7134 * (supportNeedTarget / 100)
      );
    }

    // 6. Support Tickets Resolved Target = current Support Tickets actual * 90%.
    const supportTicketsActual = toFiniteNumber(
      input.currentValues[ids.supportTickets]
    );
    if (supportTicketsActual !== undefined) {
      result.targetOverrides[ids.supportTicketsResolved] = supportTicketsActual * 0.9;
    }

    // 7. % Patients with Support Need Current Value = Support Tickets /
    // Active Patient Totals, represented as percentage points for display.
    const activePatientTotals = toFiniteNumber(
      input.currentValues[ids.activePatientTotals]
    );
    const supportNeedCurrentValue = divide(
      supportTicketsActual,
      activePatientTotals
    );
    if (supportNeedCurrentValue !== undefined) {
      result.currentValueOverrides[ids.patientsWithSupportNeed] =
        supportNeedCurrentValue * 100;
    }

    // 8. Average Arches / Day Target = MTD Arch Orders target /
    // calendar days in the selected performance month.
    const mtdArchOrdersTarget = toFiniteNumber(
      input.currentTargets[ids.mtdArchOrders]
    );
    if (mtdArchOrdersTarget !== undefined) {
      result.targetOverrides[ids.averageArchesPerDay] = Math.round(
        mtdArchOrdersTarget / getDaysInPerformanceMonth(input.performanceMonth)
      );
    }
  }

  return result;
}
