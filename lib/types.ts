import type { VmSizeId } from "@/config/rates";

/**
 * Core input payload representing one cloud workload scenario.
 * Always has exactly 24 hourly req/s values (index 0 = 00:00, index 23 = 23:00).
 */
export interface WorkloadInput {
  name?: string;
  users: number;
  hourlyRps: number[];
  storageGb: number;
  dataOutGb: number;
  needsOsControl: boolean;
  dataMustStayOnCampus: boolean;
  sharedWithOtherColleges: boolean;
}

export type ServiceModel = "IaaS" | "PaaS" | "SaaS";
export type DeploymentModel = "public" | "private" | "hybrid" | "community";

/**
 * Single row in the monthly cost comparison table.
 */
export interface CostBreakdown {
  id:
    | "onDemandIaas"
    | "reservedIaas"
    | "paas"
    | "saas"
    | "onPremise"
    | "mixedIaas";
  label: string;
  detail: string;
  computeCost: number;
  storageCost: number;
  transferCost: number;
  totalCost: number;
  /** True for SaaS & On-Premise where storage/transfer are excluded by assumption. */
  includesStorageAndTransfer: boolean;
}

export interface MixedPlanResult extends CostBreakdown {
  vmId: VmSizeId;
  vmName: string;
  reservedCount: number;
  peakInstances: number;
  reservedComputeCost: number;
  onDemandComputeCost: number;
}

export interface HourlySimulationPoint {
  hour: number;
  label: string; // "00" .. "23"
  rps: number;
  iaasNeeded: number;
  iaasServing: number;
  iaasBreach: boolean;
  peakProvisioned: number;
  paasNeeded: number;
  paasServing: number;
  paasBreach: boolean;
}

export interface ElasticityReport {
  vmId: VmSizeId;
  vmName: string;
  peakInstances: number;
  totalNeededInstanceHoursPerDay: number;
  fixedPeakInstanceHoursPerDay: number;
  /** Percentage of fixed-peak capacity wasted over 24 hours (e.g. 51.0). */
  wastePercent: number;
  /** Monthly INR saved by elastic on-demand vs fixed peak provisioning. */
  moneySavedPerMonth: number;
  /** Hours (0..23) where IaaS serving < needed. */
  iaasBreachHours: number[];
  /** Hours (0..23) where PaaS serving < needed on day 2. */
  paasBreachHours: number[];
  hourly: HourlySimulationPoint[];
}

export interface RecommendationResult {
  serviceModel: ServiceModel;
  serviceRuleId: string;
  serviceReason: string;
  deploymentModel: DeploymentModel;
  deploymentRuleId: string;
  deploymentReason: string;
}

export interface BreakEvenPoint {
  month: number;
  onPremiseCumulative: number;
  cloudCumulative: number;
}

export interface BreakEvenSeries {
  planId: "onDemandIaas" | "reservedIaas" | "mixedIaas" | "paas" | "saas";
  planLabel: string;
  monthlyCloudCost: number;
  onPremUpfrontCost: number;
  onPremMonthlyUpkeep: number;
  /** First integer month where cumulative on-prem < cumulative cloud, or null if never. */
  breakEvenMonth: number | null;
  points: BreakEvenPoint[];
}

export interface BreakEvenReport {
  serverCount: number;
  onPremUpfrontCost: number;
  onPremMonthlyUpkeep: number;
  byPlan: Record<BreakEvenSeries["planId"], BreakEvenSeries>;
}

export interface WorkloadSummary {
  users: number;
  peakRps: number;
  averageRps: number;
  peakToAverageRatio: number;
  totalDailyRequestsEstimate: number;
  selectedIaasVmId: VmSizeId;
  selectedIaasVmName: string;
  selectedIaasPeakInstances: number;
  paasPeakInstances: number;
  onPremServers: number;
}

export interface EstimateResponse {
  ratesVersion: string;
  workload: WorkloadInput;
  summary: WorkloadSummary;
  costs: {
    onDemandIaas: CostBreakdown;
    reservedIaas: CostBreakdown;
    paas: CostBreakdown;
    saas: CostBreakdown;
    onPremise: CostBreakdown;
    mixedIaas: MixedPlanResult;
    /** Cheapest among the 5 core options (excluding mixed plan). */
    cheapestCorePlanId:
      | "onDemandIaas"
      | "reservedIaas"
      | "paas"
      | "saas"
      | "onPremise";
  };
  elasticity: ElasticityReport;
  recommendation: RecommendationResult;
  breakEven: BreakEvenReport;
}

/**
 * Row stored in / returned from Neon Postgres for saved scenarios.
 */
export interface SavedScenario {
  id: string;
  name: string;
  workload: WorkloadInput;
  estimate: EstimateResponse;
  createdAt: string;
}

/**
 * Validation result for workload payloads.
 */
export type ValidationResult =
  | { ok: true; data: WorkloadInput }
  | { ok: false; error: string; fieldErrors: Record<string, string> };
