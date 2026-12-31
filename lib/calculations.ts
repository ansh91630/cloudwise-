import { RATES, type VmTier } from "@/config/rates";
import { formatHour, roundCurrency, roundOneDecimal } from "./format";
import { evaluateRecommendation } from "./rules";
import type {
  BreakEvenPoint,
  BreakEvenReport,
  BreakEvenSeries,
  CostBreakdown,
  ElasticityReport,
  EstimateResponse,
  HourlySimulationPoint,
  MixedPlanResult,
  WorkloadInput,
} from "./types";

/**
 * Computes instances needed for a given req/s and per-instance capacity.
 * Uses integer percentage arithmetic ceil(rps * 100 / (cap * 70)) to avoid
 * floating-point errors (for example, 210 / (100 * 0.7) turning into 3.0000000000000004).
 */
export function calculateNeededInstances(
  rps: number,
  capacityRps: number
): number {
  if (rps <= 0) {
    return RATES.minInstancesPerHour;
  }
  const scaledNeeded = Math.ceil(
    (rps * 100) / (capacityRps * RATES.targetUtilizationPercent)
  );
  return Math.max(RATES.minInstancesPerHour, scaledNeeded);
}

/**
 * Calculates the 24 hourly instance counts for a given per-instance capacity.
 */
export function calculateHourlyNeeded(
  hourlyRps: number[],
  capacityRps: number
): number[] {
  return hourlyRps.map((rps) => calculateNeededInstances(rps, capacityRps));
}

/**
 * Picks the cheapest IaaS VM tier for on-demand monthly compute.
 * Because RATES.iaasVms is ordered Small -> Medium -> Large and we use `<`,
 * Small automatically wins any tie.
 */
export function selectCheapestOnDemandVm(hourlyRps: number[]): {
  vm: VmTier;
  hourlyNeeded: number[];
  computeCost: number;
} {
  let bestVm: VmTier = RATES.iaasVms[0];
  let bestNeeded: number[] = calculateHourlyNeeded(hourlyRps, bestVm.capacityRps);
  let bestCost =
    bestNeeded.reduce((sum, n) => sum + n, 0) *
    bestVm.hourlyRateInr *
    RATES.daysPerMonth;

  for (let i = 1; i < RATES.iaasVms.length; i++) {
    const candidate = RATES.iaasVms[i];
    const candidateNeeded = calculateHourlyNeeded(hourlyRps, candidate.capacityRps);
    const candidateCost =
      candidateNeeded.reduce((sum, n) => sum + n, 0) *
      candidate.hourlyRateInr *
      RATES.daysPerMonth;

    if (candidateCost < bestCost) {
      bestVm = candidate;
      bestNeeded = candidateNeeded;
      bestCost = candidateCost;
    }
  }

  return {
    vm: bestVm,
    hourlyNeeded: bestNeeded,
    computeCost: roundCurrency(bestCost),
  };
}

/**
 * Picks the cheapest IaaS VM tier for Reserved pricing (sized for peak, 40% off, 720 hrs).
 * Small wins ties because RATES.iaasVms is ordered Small -> Medium -> Large.
 */
export function calculateReservedIaas(
  hourlyRps: number[],
  storageCost: number,
  transferCost: number
): CostBreakdown & { vm: VmTier; peakInstances: number } {
  const peakRps = Math.max(...hourlyRps);

  let bestVm: VmTier = RATES.iaasVms[0];
  let bestPeak = calculateNeededInstances(peakRps, bestVm.capacityRps);
  let bestCompute =
    (bestPeak *
      bestVm.hourlyRateInr *
      RATES.reservedPayPercent *
      RATES.hoursPerMonth) /
    100;

  for (let i = 1; i < RATES.iaasVms.length; i++) {
    const candidate = RATES.iaasVms[i];
    const candidatePeak = calculateNeededInstances(peakRps, candidate.capacityRps);
    const candidateCompute =
      (candidatePeak *
        candidate.hourlyRateInr *
        RATES.reservedPayPercent *
        RATES.hoursPerMonth) /
      100;

    if (candidateCompute < bestCompute) {
      bestVm = candidate;
      bestPeak = candidatePeak;
      bestCompute = candidateCompute;
    }
  }

  const computeCost = roundCurrency(bestCompute);
  return {
    id: "reservedIaas",
    label: "Reserved IaaS",
    detail: `${bestPeak}× ${bestVm.name} reserved (${RATES.reservedDiscountPercent}% off, ${RATES.hoursPerMonth} hrs)`,
    computeCost,
    storageCost,
    transferCost,
    totalCost: roundCurrency(computeCost + storageCost + transferCost),
    includesStorageAndTransfer: true,
    vm: bestVm,
    peakInstances: bestPeak,
  };
}

/**
 * Bonus: Mixed IaaS plan.
 * Tries every VM tier and every reserved instance count from 0 to peak,
 * covering any extra hourly demand with on-demand instances, and picks the cheapest.
 */
export function calculateMixedIaasPlan(
  hourlyRps: number[],
  storageCost: number,
  transferCost: number
): MixedPlanResult {
  let best: MixedPlanResult | null = null;

  for (const vm of RATES.iaasVms) {
    const hourlyNeeded = calculateHourlyNeeded(hourlyRps, vm.capacityRps);
    const peakInstances = Math.max(...hourlyNeeded);

    for (let reservedCount = 0; reservedCount <= peakInstances; reservedCount++) {
      const reservedComputeCost = roundCurrency(
        (reservedCount *
          vm.hourlyRateInr *
          RATES.reservedPayPercent *
          RATES.hoursPerMonth) /
          100
      );

      const onDemandInstanceHoursPerDay = hourlyNeeded.reduce(
        (sum, needed) => sum + Math.max(0, needed - reservedCount),
        0
      );
      const onDemandComputeCost = roundCurrency(
        onDemandInstanceHoursPerDay * vm.hourlyRateInr * RATES.daysPerMonth
      );

      const computeCost = roundCurrency(reservedComputeCost + onDemandComputeCost);
      const totalCost = roundCurrency(computeCost + storageCost + transferCost);

      if (best === null || totalCost < best.totalCost) {
        best = {
          id: "mixedIaas",
          label: "Mixed IaaS Plan",
          detail: `${reservedCount} reserved + up to ${peakInstances - reservedCount} on-demand ${vm.name}`,
          computeCost,
          storageCost,
          transferCost,
          totalCost,
          includesStorageAndTransfer: true,
          vmId: vm.id,
          vmName: vm.name,
          reservedCount,
          peakInstances,
          reservedComputeCost,
          onDemandComputeCost,
        };
      }
    }
  }

  return best!;
}

/**
 * Simulates PaaS capacity with max +1 instance/hour scale-up.
 * Runs 2 full days (48 hours) starting from minimum capacity and reports day 2
 * so wrap-around effects settle cleanly.
 */
export function simulatePaasServing(paasNeeded: number[]): number[] {
  let prevServing: number = RATES.minInstancesPerHour;
  const day2Serving: number[] = [];

  for (let step = 0; step < RATES.hoursPerDay * 2; step++) {
    const hour = step % RATES.hoursPerDay;
    const serving = Math.min(
      paasNeeded[hour],
      prevServing + RATES.paas.maxScaleUpPerHour
    );
    if (step >= RATES.hoursPerDay) {
      day2Serving.push(serving);
    }
    prevServing = serving;
  }

  return day2Serving;
}

/**
 * Computes elasticity metrics, waste %, savings vs fixed peak provisioning,
 * and every SLA breach hour for both IaaS and PaaS.
 */
export function calculateElasticity(
  hourlyRps: number[],
  selectedVm: VmTier,
  iaasNeeded: number[],
  paasNeeded: number[]
): ElasticityReport {
  const peakInstances = Math.max(...iaasNeeded);
  const totalNeededInstanceHoursPerDay = iaasNeeded.reduce((sum, n) => sum + n, 0);
  const fixedPeakInstanceHoursPerDay = peakInstances * RATES.hoursPerDay;

  const wastedInstanceHoursPerDay =
    fixedPeakInstanceHoursPerDay - totalNeededInstanceHoursPerDay;
  const wastePercent =
    fixedPeakInstanceHoursPerDay > 0
      ? roundOneDecimal(
          (wastedInstanceHoursPerDay / fixedPeakInstanceHoursPerDay) * 100
        )
      : 0;
  const moneySavedPerMonth = roundCurrency(
    wastedInstanceHoursPerDay * selectedVm.hourlyRateInr * RATES.daysPerMonth
  );

  const paasServing = simulatePaasServing(paasNeeded);
  const iaasBreachHours: number[] = [];
  const paasBreachHours: number[] = [];
  const hourly: HourlySimulationPoint[] = [];

  for (let h = 0; h < RATES.hoursPerDay; h++) {
    // IaaS: hour 0 follows hour 23
    const prevIaasNeeded = iaasNeeded[(h + RATES.hoursPerDay - 1) % RATES.hoursPerDay];
    const iaasServing = Math.min(iaasNeeded[h], prevIaasNeeded);
    const iaasBreach = iaasServing < iaasNeeded[h];
    const paasBreach = paasServing[h] < paasNeeded[h];

    if (iaasBreach) iaasBreachHours.push(h);
    if (paasBreach) paasBreachHours.push(h);

    hourly.push({
      hour: h,
      label: formatHour(h),
      rps: hourlyRps[h],
      iaasNeeded: iaasNeeded[h],
      iaasServing,
      iaasBreach,
      peakProvisioned: peakInstances,
      paasNeeded: paasNeeded[h],
      paasServing: paasServing[h],
      paasBreach,
    });
  }

  return {
    vmId: selectedVm.id,
    vmName: selectedVm.name,
    peakInstances,
    totalNeededInstanceHoursPerDay,
    fixedPeakInstanceHoursPerDay,
    wastePercent,
    moneySavedPerMonth,
    iaasBreachHours,
    paasBreachHours,
    hourly,
  };
}

/**
 * Computes exact break-even month and cumulative series for on-premise
 * (full upfront server purchase at month 0 + monthly upkeep) vs one cloud plan.
 */
export function buildBreakEvenSeries(
  planId: BreakEvenSeries["planId"],
  planLabel: string,
  monthlyCloudCost: number,
  onPremUpfrontCost: number,
  onPremMonthlyUpkeep: number
): BreakEvenSeries {
  // On-premise is cheaper when: upfront + m * upkeep < m * cloudCost
  const monthlySavingsAfterPurchase = monthlyCloudCost - onPremMonthlyUpkeep;
  const breakEvenMonth =
    monthlySavingsAfterPurchase > 0
      ? Math.floor(onPremUpfrontCost / monthlySavingsAfterPurchase) + 1
      : null;

  // Choose a readable chart horizon showing the crossing point when feasible.
  const maxMonth =
    breakEvenMonth !== null
      ? Math.min(Math.max(breakEvenMonth + 12, 36), 180)
      : 36;

  // Step by 1 month for <= 60 months, or every 2-3 months for very long horizons.
  const step = maxMonth <= 60 ? 1 : maxMonth <= 120 ? 3 : 6;
  const points: BreakEvenPoint[] = [];

  for (let month = 0; month <= maxMonth; month += step) {
    points.push({
      month,
      onPremiseCumulative: roundCurrency(
        onPremUpfrontCost + month * onPremMonthlyUpkeep
      ),
      cloudCumulative: roundCurrency(month * monthlyCloudCost),
    });
  }

  // Ensure the exact break-even month and final month appear as chart points.
  if (
    breakEvenMonth !== null &&
    breakEvenMonth <= maxMonth &&
    !points.some((p) => p.month === breakEvenMonth)
  ) {
    points.push({
      month: breakEvenMonth,
      onPremiseCumulative: roundCurrency(
        onPremUpfrontCost + breakEvenMonth * onPremMonthlyUpkeep
      ),
      cloudCumulative: roundCurrency(breakEvenMonth * monthlyCloudCost),
    });
    points.sort((a, b) => a.month - b.month);
  }

  if (points[points.length - 1]?.month !== maxMonth) {
    points.push({
      month: maxMonth,
      onPremiseCumulative: roundCurrency(
        onPremUpfrontCost + maxMonth * onPremMonthlyUpkeep
      ),
      cloudCumulative: roundCurrency(maxMonth * monthlyCloudCost),
    });
  }

  return {
    planId,
    planLabel,
    monthlyCloudCost,
    onPremUpfrontCost,
    onPremMonthlyUpkeep,
    breakEvenMonth,
    points,
  };
}

/**
 * Main entry point used by POST /api/estimate, saved scenarios, and tests.
 * Given a validated WorkloadInput, returns the entire cost, elasticity,
 * recommendation, and break-even analysis.
 */
export function estimateWorkload(workload: WorkloadInput): EstimateResponse {
  const { hourlyRps, storageGb, dataOutGb, users } = workload;

  const peakRps = Math.max(...hourlyRps);
  const sumRps = hourlyRps.reduce((sum, r) => sum + r, 0);
  const averageRps = sumRps / RATES.hoursPerDay;
  const peakToAverageRatio = averageRps > 0 ? peakRps / averageRps : 0;

  // Storage & egress (billed on IaaS & PaaS only)
  const storageCost = roundCurrency(storageGb * RATES.storagePerGbMonthInr);
  const transferCost = roundCurrency(dataOutGb * RATES.dataOutPerGbInr);

  // 1. On-demand IaaS (pick cheapest VM; Small wins ties)
  const onDemandSelection = selectCheapestOnDemandVm(hourlyRps);
  const onDemandIaas: CostBreakdown = {
    id: "onDemandIaas",
    label: "On-Demand IaaS",
    detail: `${onDemandSelection.vm.name} VM (₹${onDemandSelection.vm.hourlyRateInr}/h, ${onDemandSelection.vm.capacityRps} req/s)`,
    computeCost: onDemandSelection.computeCost,
    storageCost,
    transferCost,
    totalCost: roundCurrency(
      onDemandSelection.computeCost + storageCost + transferCost
    ),
    includesStorageAndTransfer: true,
  };

  // 2. Reserved IaaS (sized for peak, 40% off, 720 hrs)
  const reservedWithMeta = calculateReservedIaas(
    hourlyRps,
    storageCost,
    transferCost
  );
  const reservedIaas: CostBreakdown = {
    id: reservedWithMeta.id,
    label: reservedWithMeta.label,
    detail: reservedWithMeta.detail,
    computeCost: reservedWithMeta.computeCost,
    storageCost: reservedWithMeta.storageCost,
    transferCost: reservedWithMeta.transferCost,
    totalCost: reservedWithMeta.totalCost,
    includesStorageAndTransfer: true,
  };

  // 3. Mixed IaaS plan (bonus)
  const mixedIaas = calculateMixedIaasPlan(hourlyRps, storageCost, transferCost);

  // 4. PaaS (₹6/h, 150 req/s)
  const paasNeeded = calculateHourlyNeeded(hourlyRps, RATES.paas.capacityRps);
  const paasPeakInstances = Math.max(...paasNeeded);
  const paasComputeCost = roundCurrency(
    paasNeeded.reduce((sum, n) => sum + n, 0) *
      RATES.paas.hourlyRateInr *
      RATES.daysPerMonth
  );
  const paas: CostBreakdown = {
    id: "paas",
    label: "PaaS",
    detail: `₹${RATES.paas.hourlyRateInr}/h per instance (${RATES.paas.capacityRps} req/s, peak ${paasPeakInstances})`,
    computeCost: paasComputeCost,
    storageCost,
    transferCost,
    totalCost: roundCurrency(paasComputeCost + storageCost + transferCost),
    includesStorageAndTransfer: true,
  };

  // 5. SaaS (₹150/user/month, unlimited capacity, no storage/transfer)
  const saasComputeCost = roundCurrency(users * RATES.saas.perUserPerMonthInr);
  const saas: CostBreakdown = {
    id: "saas",
    label: "SaaS",
    detail: `₹${RATES.saas.perUserPerMonthInr}/user/mo × ${users} users (unlimited capacity)`,
    computeCost: saasComputeCost,
    storageCost: 0,
    transferCost: 0,
    totalCost: saasComputeCost,
    includesStorageAndTransfer: false,
  };

  // 6. On-premise (sized for peak, amortized over 36 mo + monthly upkeep, no storage/transfer)
  const onPremServers = calculateNeededInstances(
    peakRps,
    RATES.onPremise.capacityRps
  );
  const onPremUpfrontCost = onPremServers * RATES.onPremise.serverUpfrontCostInr;
  const onPremMonthlyUpkeep =
    onPremServers * RATES.onPremise.monthlyUpkeepPerServerInr;
  const onPremMonthlyAmortized =
    onPremUpfrontCost / RATES.onPremise.amortizationMonths;
  const onPremComputeCost = roundCurrency(
    onPremMonthlyAmortized + onPremMonthlyUpkeep
  );
  const onPremise: CostBreakdown = {
    id: "onPremise",
    label: "On-Premise",
    detail: `${onPremServers} server(s) amortized over ${RATES.onPremise.amortizationMonths} mo + upkeep`,
    computeCost: onPremComputeCost,
    storageCost: 0,
    transferCost: 0,
    totalCost: onPremComputeCost,
    includesStorageAndTransfer: false,
  };

  // Find cheapest core option (among the 5 required rows)
  const corePlans = [onDemandIaas, reservedIaas, paas, saas, onPremise] as const;
  let cheapestCore = corePlans[0];
  for (let i = 1; i < corePlans.length; i++) {
    if (corePlans[i].totalCost < cheapestCore.totalCost) {
      cheapestCore = corePlans[i];
    }
  }

  // Elasticity & SLA simulation
  const elasticity = calculateElasticity(
    hourlyRps,
    onDemandSelection.vm,
    onDemandSelection.hourlyNeeded,
    paasNeeded
  );

  // Recommendation from shared ordered rules
  const recommendation = evaluateRecommendation({
    workload,
    peakRps,
    averageRps,
    peakToAverageRatio,
    onDemandIaasTotal: onDemandIaas.totalCost,
    paasTotal: paas.totalCost,
    saasTotal: saas.totalCost,
  });

  // Break-even comparison against every cloud plan
  const breakEven: BreakEvenReport = {
    serverCount: onPremServers,
    onPremUpfrontCost,
    onPremMonthlyUpkeep,
    byPlan: {
      onDemandIaas: buildBreakEvenSeries(
        "onDemandIaas",
        "On-Demand IaaS",
        onDemandIaas.totalCost,
        onPremUpfrontCost,
        onPremMonthlyUpkeep
      ),
      reservedIaas: buildBreakEvenSeries(
        "reservedIaas",
        "Reserved IaaS",
        reservedIaas.totalCost,
        onPremUpfrontCost,
        onPremMonthlyUpkeep
      ),
      mixedIaas: buildBreakEvenSeries(
        "mixedIaas",
        "Mixed IaaS Plan",
        mixedIaas.totalCost,
        onPremUpfrontCost,
        onPremMonthlyUpkeep
      ),
      paas: buildBreakEvenSeries(
        "paas",
        "PaaS",
        paas.totalCost,
        onPremUpfrontCost,
        onPremMonthlyUpkeep
      ),
      saas: buildBreakEvenSeries(
        "saas",
        "SaaS",
        saas.totalCost,
        onPremUpfrontCost,
        onPremMonthlyUpkeep
      ),
    },
  };

  return {
    ratesVersion: RATES.version,
    workload,
    summary: {
      users,
      peakRps,
      averageRps: roundCurrency(averageRps),
      peakToAverageRatio: roundCurrency(peakToAverageRatio),
      totalDailyRequestsEstimate: Math.round(sumRps * 3600),
      selectedIaasVmId: onDemandSelection.vm.id,
      selectedIaasVmName: onDemandSelection.vm.name,
      selectedIaasPeakInstances: elasticity.peakInstances,
      paasPeakInstances,
      onPremServers,
    },
    costs: {
      onDemandIaas,
      reservedIaas,
      paas,
      saas,
      onPremise,
      mixedIaas,
      cheapestCorePlanId: cheapestCore.id as
        | "onDemandIaas"
        | "reservedIaas"
        | "paas"
        | "saas"
        | "onPremise",
    },
    elasticity,
    recommendation,
    breakEven,
  };
}
