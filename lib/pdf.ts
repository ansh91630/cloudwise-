import { jsPDF } from "jspdf";
import { formatHourRange, formatInr } from "./format";
import type { EstimateResponse } from "./types";

/**
 * Generates and downloads a clean PDF scenario report client-side using jsPDF.
 * Uses ASCII "Rs." because jsPDF's built-in Helvetica font does not embed the
 * Unicode rupee glyph (₹).
 */
function pdfInr(amount: number): string {
  return formatInr(amount).replace("₹", "Rs. ");
}

export function exportEstimatePdf(
  estimate: EstimateResponse,
  title?: string
): void {
  const doc = new jsPDF({ unit: "pt", format: "a4" });
  const margin = 44;
  const pageWidth = doc.internal.pageSize.getWidth();
  const maxTextWidth = pageWidth - margin * 2;
  let y = 52;

  const ensureSpace = (needed: number) => {
    if (y + needed > 790) {
      doc.addPage();
      y = 52;
    }
  };

  // Header
  doc.setFont("helvetica", "bold");
  doc.setFontSize(20);
  doc.setTextColor(15, 23, 42);
  doc.text("CloudWise Scenario Report", margin, y);
  y += 18;

  doc.setFont("helvetica", "normal");
  doc.setFontSize(10);
  doc.setTextColor(71, 85, 105);
  const scenarioTitle = title || estimate.workload.name || "Untitled Workload";
  doc.text(
    `Scenario: ${scenarioTitle}  |  Rates v${estimate.ratesVersion}  |  Generated: ${new Date().toLocaleString("en-IN")}`,
    margin,
    y
  );
  y += 22;

  // Recommendation box
  doc.setFillColor(240, 249, 255);
  doc.setDrawColor(186, 230, 253);
  doc.roundedRect(margin, y, maxTextWidth, 86, 6, 6, "FD");
  y += 20;

  doc.setFont("helvetica", "bold");
  doc.setFontSize(12);
  doc.setTextColor(3, 105, 161);
  doc.text(
    `Recommendation: ${estimate.recommendation.serviceModel}  /  ${estimate.recommendation.deploymentModel.toUpperCase()} cloud`,
    margin + 14,
    y
  );
  y += 16;

  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.setTextColor(30, 41, 59);
  const svcLines = doc.splitTextToSize(
    `Service: ${estimate.recommendation.serviceReason}`,
    maxTextWidth - 28
  );
  doc.text(svcLines, margin + 14, y);
  y += svcLines.length * 11 + 4;

  const depLines = doc.splitTextToSize(
    `Deployment: ${estimate.recommendation.deploymentReason}`,
    maxTextWidth - 28
  );
  doc.text(depLines, margin + 14, y);
  y += Math.max(depLines.length * 11 + 18, 34);

  // Workload summary
  doc.setFont("helvetica", "bold");
  doc.setFontSize(13);
  doc.setTextColor(15, 23, 42);
  doc.text("Workload Inputs", margin, y);
  y += 16;

  doc.setFont("helvetica", "normal");
  doc.setFontSize(9.5);
  doc.setTextColor(51, 65, 85);
  const inputsSummary = [
    `Users: ${estimate.workload.users}   |   Storage: ${estimate.workload.storageGb} GB   |   Data Out: ${estimate.workload.dataOutGb} GB`,
    `Peak Traffic: ${estimate.summary.peakRps} req/s   |   Average: ${estimate.summary.averageRps.toFixed(1)} req/s   |   Ratio: ${estimate.summary.peakToAverageRatio.toFixed(2)}x`,
    `Flags: OS Control = ${estimate.workload.needsOsControl}  |  On Campus = ${estimate.workload.dataMustStayOnCampus}  |  Shared w/ Colleges = ${estimate.workload.sharedWithOtherColleges}`,
  ];
  for (const line of inputsSummary) {
    doc.text(line, margin, y);
    y += 14;
  }
  y += 12;

  // Monthly cost table
  doc.setFont("helvetica", "bold");
  doc.setFontSize(13);
  doc.setTextColor(15, 23, 42);
  doc.text("Monthly Cost Comparison (30 days)", margin, y);
  y += 16;

  const colX = {
    model: margin,
    compute: margin + 215,
    storage: margin + 300,
    transfer: margin + 370,
    total: margin + 440,
  };

  doc.setFillColor(241, 245, 249);
  doc.rect(margin, y - 10, maxTextWidth, 18, "F");
  doc.setFont("helvetica", "bold");
  doc.setFontSize(9);
  doc.setTextColor(51, 65, 85);
  doc.text("Option", colX.model + 6, y + 2);
  doc.text("Compute", colX.compute, y + 2);
  doc.text("Storage", colX.storage, y + 2);
  doc.text("Transfer", colX.transfer, y + 2);
  doc.text("Total / mo", colX.total, y + 2);
  y += 20;

  const rows = [
    estimate.costs.onDemandIaas,
    estimate.costs.reservedIaas,
    estimate.costs.paas,
    estimate.costs.saas,
    estimate.costs.onPremise,
    estimate.costs.mixedIaas,
  ];

  doc.setFont("helvetica", "normal");
  for (const row of rows) {
    ensureSpace(22);
    doc.setFont("helvetica", row.id === "mixedIaas" ? "bold" : "normal");
    doc.setTextColor(15, 23, 42);
    doc.text(
      row.id === "mixedIaas" ? `${row.label} (Bonus)` : row.label,
      colX.model + 6,
      y
    );
    doc.text(pdfInr(row.computeCost), colX.compute, y);
    doc.text(
      row.includesStorageAndTransfer ? pdfInr(row.storageCost) : "N/A",
      colX.storage,
      y
    );
    doc.text(
      row.includesStorageAndTransfer ? pdfInr(row.transferCost) : "N/A",
      colX.transfer,
      y
    );
    doc.text(pdfInr(row.totalCost), colX.total, y);
    y += 18;
    doc.setDrawColor(226, 232, 240);
    doc.line(margin, y - 11, pageWidth - margin, y - 11);
  }
  y += 12;

  // Elasticity & SLA summary
  ensureSpace(90);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(13);
  doc.setTextColor(15, 23, 42);
  doc.text("Elasticity & SLA Simulation", margin, y);
  y += 16;

  doc.setFont("helvetica", "normal");
  doc.setFontSize(9.5);
  doc.setTextColor(51, 65, 85);
  doc.text(
    `Selected VM: ${estimate.elasticity.vmName} (peak ${estimate.elasticity.peakInstances} instances/hr)`,
    margin,
    y
  );
  y += 14;
  doc.text(
    `Waste vs fixed peak: ${estimate.elasticity.wastePercent.toFixed(1)}%   |   Monthly savings: ${pdfInr(estimate.elasticity.moneySavedPerMonth)}`,
    margin,
    y
  );
  y += 14;
  doc.text(
    `IaaS SLA breach hours: ${formatHourRange(estimate.elasticity.iaasBreachHours)}`,
    margin,
    y
  );
  y += 14;
  doc.text(
    `PaaS SLA breach hours (day 2): ${formatHourRange(estimate.elasticity.paasBreachHours)}`,
    margin,
    y
  );
  y += 22;

  // Break-even summary
  ensureSpace(70);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(13);
  doc.setTextColor(15, 23, 42);
  doc.text("On-Premise Break-Even Analysis", margin, y);
  y += 16;

  const odBreakEven = estimate.breakEven.byPlan.onDemandIaas;
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9.5);
  doc.setTextColor(51, 65, 85);
  doc.text(
    `On-premise upfront: ${pdfInr(estimate.breakEven.onPremUpfrontCost)} (${estimate.breakEven.serverCount} server(s))  +  ${pdfInr(estimate.breakEven.onPremMonthlyUpkeep)}/mo upkeep`,
    margin,
    y
  );
  y += 14;
  doc.text(
    odBreakEven.breakEvenMonth !== null
      ? `First month on-premise is cheaper than On-Demand IaaS: Month ${odBreakEven.breakEvenMonth}`
      : "On-premise is never cheaper than On-Demand IaaS.",
    margin,
    y
  );
  y += 22;

  // Hourly traffic snapshot
  ensureSpace(60);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(11);
  doc.setTextColor(15, 23, 42);
  doc.text("24-Hour Traffic Profile (req/s)", margin, y);
  y += 14;

  doc.setFont("courier", "normal");
  doc.setFontSize(8.5);
  const row1 = estimate.elasticity.hourly
    .slice(0, 12)
    .map((h) => `${h.label}:${String(h.rps).padStart(4, " ")}`)
    .join("  ");
  const row2 = estimate.elasticity.hourly
    .slice(12, 24)
    .map((h) => `${h.label}:${String(h.rps).padStart(4, " ")}`)
    .join("  ");
  doc.text(row1, margin, y);
  y += 12;
  doc.text(row2, margin, y);

  const safeSlug = scenarioTitle
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "") || "scenario";
  doc.save(`cloudwise-${safeSlug}.pdf`);
}
