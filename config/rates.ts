/**
 * SINGLE SOURCE OF TRUTH for all CloudWise rates, capacities, and flags.
 *
 * Viva tip: To change pricing, utilization, or any calculation assumption live,
 * edit only this file — every calculation, API response, and UI view reads from here.
 */

export type VmSizeId = "small" | "medium" | "large";

export interface VmTier {
  id: VmSizeId;
  name: string;
  hourlyRateInr: number;
  capacityRps: number;
}

export const RATES = {
  /** Version label returned by /api/estimate so saved/shared estimates are traceable. */
  version: "2026.1",

  /** Target CPU/traffic utilization as a whole integer percentage (avoids float errors). */
  targetUtilizationPercent: 70,

  /** At least this many instances run during every hour, even at 0 req/s. */
  minInstancesPerHour: 1,

  /** Provisioning lag for elastic scale-up in hours (SLA impact only; billing uses needed). */
  scaleUpDelayHours: 1,

  /** Calendar constants used to convert 1 day of traffic into a monthly bill. */
  hoursPerDay: 24,
  daysPerMonth: 30,
  hoursPerMonth: 720, // 24 * 30

  /**
   * IaaS VM tiers ordered Small -> Medium -> Large.
   * Picking with strictly `<` guarantees Small wins ties automatically.
   */
  iaasVms: [
    { id: "small", name: "Small", hourlyRateInr: 4, capacityRps: 100 },
    { id: "medium", name: "Medium", hourlyRateInr: 8, capacityRps: 200 },
    { id: "large", name: "Large", hourlyRateInr: 16, capacityRps: 400 },
  ] as const satisfies readonly VmTier[],

  /** Reserved IaaS pricing: 40% off => pay 60% of the hourly rate for all 720 hours. */
  reservedDiscountPercent: 40,
  reservedPayPercent: 60,

  /** PaaS pricing and scaling limit (scales up at most 1 instance per hour). */
  paas: {
    name: "PaaS App Instance",
    hourlyRateInr: 6,
    capacityRps: 150,
    maxScaleUpPerHour: 1,
  },

  /** SaaS pricing: flat per-user monthly fee with unlimited traffic capacity. */
  saas: {
    perUserPerMonthInr: 150,
  },

  /** On-premise server hardware amortized over 36 months + fixed monthly upkeep. */
  onPremise: {
    serverUpfrontCostInr: 240000,
    amortizationMonths: 36,
    monthlyUpkeepPerServerInr: 3000,
    capacityRps: 400,
  },

  /** Storage and egress rates (applied to IaaS and PaaS only). */
  storagePerGbMonthInr: 2,
  dataOutPerGbInr: 5,
} as const;

/**
 * Calculation assumption flags displayed in the UI and /how-we-decide page.
 */
export const ASSUMPTIONS = {
  trafficUnit: "requests per second (req/s)",
  repeatDailyTrafficForMonth: true,
  vmSelectionRule: "Cheapest of Small/Medium/Large; Small wins ties",
  billingUsesNeededNotServing: true,
  iaasScaleUpModel: "serving(h) = min(needed(h), needed(h-1)); hour 0 follows hour 23",
  paasScaleUpModel:
    "serving(h) = min(needed(h), serving(h-1) + 1); run 2 days, report day 2",
  slaBreachDefinition: "Any hour where serving < needed",
  reservedAndOnPremSizedForPeak: true,
  storageAndTransferOnIaasAndPaasOnly: true,
  currency: "INR (₹)",
} as const;

/**
 * Plain-English list rendered in the UI Assumptions panel so every flag is visible.
 */
export const ASSUMPTION_ITEMS: ReadonlyArray<{ label: string; value: string }> = [
  {
    label: "Traffic pattern",
    value: `${ASSUMPTIONS.trafficUnit}; the same 24-hour day repeats ${RATES.daysPerMonth} times (${RATES.hoursPerMonth} hrs/month).`,
  },
  {
    label: "Target utilisation & minimum",
    value: `${RATES.targetUtilizationPercent}% using integer ceiling ceil(rps×100 / (cap×${RATES.targetUtilizationPercent})); minimum ${RATES.minInstancesPerHour} instance every hour.`,
  },
  {
    label: "IaaS VM selection",
    value: ASSUMPTIONS.vmSelectionRule,
  },
  {
    label: "Billing vs SLA delay",
    value:
      "Billing uses instances needed each hour; the 1-hour scale-up delay affects SLA breach detection only.",
  },
  {
    label: "IaaS & PaaS scale-up",
    value: `IaaS: ${ASSUMPTIONS.iaasScaleUpModel}. PaaS: ${ASSUMPTIONS.paasScaleUpModel}.`,
  },
  {
    label: "SLA breach hour",
    value: ASSUMPTIONS.slaBreachDefinition,
  },
  {
    label: "Reserved & On-Premise sizing",
    value: `Sized for the peak hourly load (${RATES.reservedDiscountPercent}% reserved discount across all ${RATES.hoursPerMonth} hrs; on-prem amortized over ${RATES.onPremise.amortizationMonths} months).`,
  },
  {
    label: "Storage & data transfer",
    value: `₹${RATES.storagePerGbMonthInr}/GB-month and ₹${RATES.dataOutPerGbInr}/GB out are billed on IaaS (all plans) and PaaS, not on SaaS or On-Premise.`,
  },
];
