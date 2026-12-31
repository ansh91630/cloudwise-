import { formatInr } from "./format";
import type {
  DeploymentModel,
  RecommendationResult,
  ServiceModel,
  WorkloadInput,
} from "./types";

/**
 * Facts handed to every recommendation rule so reasons can quote exact inputs
 * and calculated costs.
 */
export interface RuleContext {
  workload: WorkloadInput;
  peakRps: number;
  averageRps: number;
  peakToAverageRatio: number;
  onDemandIaasTotal: number;
  paasTotal: number;
  saasTotal: number;
}

export interface ServiceRule {
  id: string;
  title: string;
  conditionText: string;
  outcome: ServiceModel;
  matches: (ctx: RuleContext) => boolean;
  explain: (ctx: RuleContext) => string;
}

export interface DeploymentRule {
  id: string;
  title: string;
  conditionText: string;
  outcome: DeploymentModel;
  matches: (ctx: RuleContext) => boolean;
  explain: (ctx: RuleContext) => string;
}

/**
 * ORDERED SERVICE-MODEL RULES (first matching rule wins).
 *
 * Both the recommendation engine AND the /how-we-decide page read this exact
 * array — so documentation can never drift from code.
 *
 * Viva tip: Reorder rules or change thresholds here and both engine + docs update.
 */
export const SERVICE_MODEL_RULES: readonly ServiceRule[] = [
  {
    id: "service-os-control",
    title: "Needs OS-level control",
    conditionText: "needsOsControl == true",
    outcome: "IaaS",
    matches: (ctx) => ctx.workload.needsOsControl,
    explain: (ctx) =>
      `You enabled OS control ("needsOsControl = true"), so only IaaS gives full VM and operating-system access for ${ctx.workload.users} users (peak ${ctx.peakRps} req/s).`,
  },
  {
    id: "service-campus-data",
    title: "Data must stay on campus",
    conditionText: "dataMustStayOnCampus == true",
    outcome: "IaaS",
    matches: (ctx) => ctx.workload.dataMustStayOnCampus,
    explain: (ctx) =>
      `You marked that data must stay on campus ("dataMustStayOnCampus = true") with ${ctx.workload.storageGb} GB storage, which requires self-managed infrastructure/VMs (IaaS) rather than multi-tenant managed SaaS or PaaS.`,
  },
  {
    id: "service-saas-cheaper",
    title: "SaaS is cheaper than managed PaaS and IaaS",
    conditionText:
      "saasTotal <= paasTotal && saasTotal <= onDemandIaasTotal",
    outcome: "SaaS",
    matches: (ctx) =>
      ctx.saasTotal <= ctx.paasTotal && ctx.saasTotal <= ctx.onDemandIaasTotal,
    explain: (ctx) =>
      `With ${ctx.workload.users} users and no OS-control or campus-only requirement, SaaS (${formatInr(ctx.saasTotal)}/mo) is cheaper than both PaaS (${formatInr(ctx.paasTotal)}/mo) and on-demand IaaS (${formatInr(ctx.onDemandIaasTotal)}/mo), with unlimited capacity.`,
  },
  {
    id: "service-default-paas",
    title: "Default managed platform",
    conditionText: "Otherwise (fallback)",
    outcome: "PaaS",
    matches: () => true,
    explain: (ctx) =>
      `With no OS-control or campus-only constraint and ${ctx.workload.users} users (peak ${ctx.peakRps} req/s, ${ctx.workload.storageGb} GB storage, ${ctx.workload.dataOutGb} GB data out), PaaS (${formatInr(ctx.paasTotal)}/mo) avoids VM ops and beats SaaS (${formatInr(ctx.saasTotal)}/mo).`,
  },
];

/**
 * ORDERED DEPLOYMENT-MODEL RULES (first matching rule wins).
 * Matches the exact starting point proposed in the prompt:
 *   campus data + peak >= 3x avg -> hybrid
 *   campus data otherwise        -> private
 *   shared with other colleges   -> community
 *   else                         -> public
 */
export const DEPLOYMENT_MODEL_RULES: readonly DeploymentRule[] = [
  {
    id: "deploy-campus-spiky",
    title: "Campus data with bursty traffic (peak >= 3x avg)",
    conditionText:
      "dataMustStayOnCampus == true && peakRps > 0 && peakRps >= 3 * averageRps",
    outcome: "hybrid",
    matches: (ctx) =>
      ctx.workload.dataMustStayOnCampus &&
      ctx.peakRps > 0 &&
      ctx.peakRps >= 3 * ctx.averageRps,
    explain: (ctx) =>
      `Data must stay on campus and traffic is bursty: peak ${ctx.peakRps} req/s is ${ctx.peakToAverageRatio.toFixed(2)}× the average ${ctx.averageRps.toFixed(1)} req/s (>= 3×), so keep sensitive data on-campus and burst stateless load to public cloud (hybrid).`,
  },
  {
    id: "deploy-campus-steady",
    title: "Campus data with steady traffic",
    conditionText: "dataMustStayOnCampus == true",
    outcome: "private",
    matches: (ctx) => ctx.workload.dataMustStayOnCampus,
    explain: (ctx) =>
      `Data must stay on campus and traffic is relatively steady (peak ${ctx.peakRps} req/s vs average ${ctx.averageRps.toFixed(1)} req/s, ratio ${ctx.peakToAverageRatio.toFixed(2)}× < 3×), fitting a dedicated private cloud.`,
  },
  {
    id: "deploy-shared-colleges",
    title: "Shared with other colleges",
    conditionText: "sharedWithOtherColleges == true",
    outcome: "community",
    matches: (ctx) => ctx.workload.sharedWithOtherColleges,
    explain: (ctx) =>
      `You marked the workload as shared with other colleges ("sharedWithOtherColleges = true") without campus-only isolation, so a shared community cloud fits best.`,
  },
  {
    id: "deploy-default-public",
    title: "Default public cloud",
    conditionText: "Otherwise (fallback)",
    outcome: "public",
    matches: () => true,
    explain: (ctx) =>
      `Data does not need to stay on campus ("dataMustStayOnCampus = false") and is not shared exclusively with other colleges ("sharedWithOtherColleges = false"), so public cloud gives the best elasticity for peak ${ctx.peakRps} req/s.`,
  },
];

/**
 * Runs both ordered rule arrays against the workload context and returns
 * exactly one service model and one deployment model with explanations.
 */
export function evaluateRecommendation(ctx: RuleContext): RecommendationResult {
  const serviceRule =
    SERVICE_MODEL_RULES.find((rule) => rule.matches(ctx)) ??
    SERVICE_MODEL_RULES[SERVICE_MODEL_RULES.length - 1];

  const deploymentRule =
    DEPLOYMENT_MODEL_RULES.find((rule) => rule.matches(ctx)) ??
    DEPLOYMENT_MODEL_RULES[DEPLOYMENT_MODEL_RULES.length - 1];

  return {
    serviceModel: serviceRule.outcome,
    serviceRuleId: serviceRule.id,
    serviceReason: serviceRule.explain(ctx),
    deploymentModel: deploymentRule.outcome,
    deploymentRuleId: deploymentRule.id,
    deploymentReason: deploymentRule.explain(ctx),
  };
}
