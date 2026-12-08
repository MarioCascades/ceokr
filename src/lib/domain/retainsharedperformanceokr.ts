/**
 * RETAIN shared performance OKR domain types.
 * These are separate from employee Member OKR ownership types.
 */
export interface RetainSharedPerformanceInitiative {
  id: string;
  memberKeyResultId: string;
  text: string;
  position: number;
  createdAt: string;
  updatedAt: string;
}

export interface RetainSharedPerformanceKeyResult {
  id: string;
  memberObjectiveId: string;
  title: string;
  target: unknown;
  currentValue: unknown;
  weight?: number;
  measurementType?: "percentage" | "numeric" | "financial";
  scoringMethod?: "percent_into_period" | "percentage_of_target" | "display_only";
  scoringDirection?: "higher_is_better" | "lower_is_better";
  status: "active" | "completed" | "cancelled";
  isHidden: boolean;
  position: number;
  createdAt: string;
  updatedAt: string;
  initiatives: RetainSharedPerformanceInitiative[];
}

export interface RetainSharedPerformanceObjective {
  id: string;
  organizationId: string;
  performanceIdentityId: string;
  title: string;
  description?: string;
  weight?: number;
  isHidden: boolean;
  position: number;
  createdAt: string;
  updatedAt: string;
  keyResults: RetainSharedPerformanceKeyResult[];
}

export interface CreateRetainSharedObjectiveInput {
  title: string;
  description?: string;
  weight?: number;
  position?: number;
}

export interface UpdateRetainSharedObjectiveInput {
  objectiveId: string;
  title: string;
  description?: string;
  weight?: number;
  position?: number;
}

export interface CreateRetainSharedKeyResultInput {
  objectiveId: string;
  title: string;
  target?: unknown;
  currentValue?: unknown;
  weight?: number;
  measurementType?: "percentage" | "numeric" | "financial";
  scoringMethod?: "percent_into_period" | "percentage_of_target" | "display_only";
  scoringDirection?: "higher_is_better" | "lower_is_better";
  status?: "active" | "completed" | "cancelled";
  position?: number;
}

export interface UpdateRetainSharedKeyResultInput {
  keyResultId: string;
  title: string;
  target?: unknown;
  currentValue?: unknown;
  weight?: number;
  measurementType?: "percentage" | "numeric" | "financial";
  scoringMethod?: "percent_into_period" | "percentage_of_target" | "display_only";
  scoringDirection?: "higher_is_better" | "lower_is_better";
  status?: "active" | "completed" | "cancelled";
  position?: number;
}

export interface CreateRetainSharedInitiativeInput {
  keyResultId: string;
  text: string;
  position?: number;
}

export interface UpdateRetainSharedInitiativeInput {
  initiativeId: string;
  text: string;
  position?: number;
}

