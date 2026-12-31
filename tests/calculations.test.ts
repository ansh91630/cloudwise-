import { describe, expect, it } from "vitest";
import {
  buildBreakEvenSeries,
  calculateNeededInstances,
  estimateWorkload,
} from "@/lib/calculations";
import { WORKLOAD_TEMPLATES } from "@/lib/templates";
import { validateWorkloadInput } from "@/lib/validation";
import type { WorkloadInput } from "@/lib/types";

describe("CloudWise core calculations", () => {
  it("matches the exact hackathon benchmark test case", () => {
    const benchmark = WORKLOAD_TEMPLATES.find((t) => t.id === "benchmark")!;
    const result = estimateWorkload(benchmark.workload);

    // Monthly totals
    expect(result.costs.onDemandIaas.totalCost).toBe(11730);
    expect(result.costs.reservedIaas.totalCost).toBe(14274);
    expect(result.costs.paas.totalCost).toBe(11970);
    expect(result.costs.saas.totalCost).toBe(30000);
    expect(result.costs.onPremise.totalCost).toBe(19333.33);
    expect(result.costs.mixedIaas.totalCost).toBe(10578);

    // Storage & transfer separated cleanly (charged on IaaS & PaaS only)
    expect(result.costs.onDemandIaas.storageCost).toBe(200);
    expect(result.costs.onDemandIaas.transferCost).toBe(250);
    expect(result.costs.paas.storageCost).toBe(200);
    expect(result.costs.paas.transferCost).toBe(250);
    expect(result.costs.saas.storageCost).toBe(0);
    expect(result.costs.saas.transferCost).toBe(0);
    expect(result.costs.onPremise.storageCost).toBe(0);
    expect(result.costs.onPremise.transferCost).toBe(0);

    // Small wins ties on reserved
    expect(result.summary.selectedIaasVmId).toBe("small");
    expect(result.costs.mixedIaas.vmId).toBe("small");
    expect(result.costs.mixedIaas.reservedCount).toBe(1);

    // Elasticity waste & savings
    expect(result.elasticity.wastePercent).toBe(51.0);
    expect(result.elasticity.moneySavedPerMonth).toBe(11760);

    // SLA breach hours
    expect(result.elasticity.iaasBreachHours).toEqual([8]);
    expect(result.elasticity.paasBreachHours).toEqual([8, 9, 10]);

    // Break-even against on-demand IaaS
    expect(result.breakEven.byPlan.onDemandIaas.breakEvenMonth).toBe(84);
  });

  it("avoids floating-point errors in needed instance calculation", () => {
    // With float math, 210 / (100 * 0.70) can evaluate slightly above 3 -> ceil = 4 (wrong).
    expect(calculateNeededInstances(210, 100)).toBe(3);
    expect(calculateNeededInstances(70, 100)).toBe(1);
    expect(calculateNeededInstances(71, 100)).toBe(2);
    expect(calculateNeededInstances(0, 100)).toBe(1);
  });

  it("returns null break-even when on-premise upkeep exceeds cloud cost", () => {
    const never = buildBreakEvenSeries(
      "saas",
      "SaaS",
      1500,
      240000,
      3000
    );
    expect(never.breakEvenMonth).toBeNull();
  });

  it("handles zero-traffic workloads without NaN or division by zero", () => {
    const zero: WorkloadInput = {
      users: 10,
      hourlyRps: Array(24).fill(0),
      storageGb: 0,
      dataOutGb: 0,
      needsOsControl: false,
      dataMustStayOnCampus: true,
      sharedWithOtherColleges: false,
    };
    const result = estimateWorkload(zero);
    expect(result.summary.peakToAverageRatio).toBe(0);
    expect(result.elasticity.wastePercent).toBe(0);
    expect(result.recommendation.deploymentModel).toBe("private");
    expect(result.recommendation.serviceModel).toBe("IaaS");
  });

  it("applies ordered recommendation rules accurately", () => {
    const base: WorkloadInput = {
      users: 200,
      hourlyRps: Array(24).fill(100),
      storageGb: 50,
      dataOutGb: 20,
      needsOsControl: false,
      dataMustStayOnCampus: false,
      sharedWithOtherColleges: false,
    };

    // Public PaaS default
    expect(estimateWorkload(base).recommendation.deploymentModel).toBe("public");
    expect(estimateWorkload(base).recommendation.serviceModel).toBe("PaaS");

    // Community when shared with other colleges
    const shared = { ...base, sharedWithOtherColleges: true };
    expect(estimateWorkload(shared).recommendation.deploymentModel).toBe(
      "community"
    );

    // Hybrid when campus data & peak >= 3x avg
    const spikyCampus: WorkloadInput = {
      ...base,
      dataMustStayOnCampus: true,
      hourlyRps: [
        ...Array(23).fill(10),
        100, // avg = 13.75, peak = 100 (7.27x)
      ],
    };
    const spikyResult = estimateWorkload(spikyCampus);
    expect(spikyResult.recommendation.deploymentModel).toBe("hybrid");
    expect(spikyResult.recommendation.serviceModel).toBe("IaaS");
    expect(spikyResult.recommendation.deploymentReason).toContain("100");

    // SaaS wins when cheaper than PaaS & IaaS (small user count, high traffic)
    const smallTeam: WorkloadInput = {
      ...base,
      users: 5,
      hourlyRps: Array(24).fill(500),
    };
    expect(estimateWorkload(smallTeam).recommendation.serviceModel).toBe("SaaS");
  });

  it("validates workload input and returns useful messages", () => {
    const badHours = validateWorkloadInput({
      users: 100,
      hourlyRps: [10, 20],
      storageGb: 10,
      dataOutGb: 5,
      needsOsControl: false,
      dataMustStayOnCampus: false,
      sharedWithOtherColleges: false,
    });
    expect(badHours.ok).toBe(false);
    if (!badHours.ok) {
      expect(badHours.error).toContain("24");
    }

    const negStorage = validateWorkloadInput({
      users: 100,
      hourlyRps: Array(24).fill(10),
      storageGb: -5,
      dataOutGb: 5,
      needsOsControl: false,
      dataMustStayOnCampus: false,
      sharedWithOtherColleges: false,
    });
    expect(negStorage.ok).toBe(false);
    if (!negStorage.ok) {
      expect(negStorage.fieldErrors.storageGb).toBeTruthy();
    }
  });
});
