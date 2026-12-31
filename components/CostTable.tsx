"use client";

import { ASSUMPTION_ITEMS, RATES } from "@/config/rates";
import { formatInr } from "@/lib/format";
import type { EstimateResponse } from "@/lib/types";

interface CostTableProps {
  estimate: EstimateResponse;
}

/**
 * Displays the 5 required monthly cost rows plus the bonus Mixed IaaS Plan
 * with Compute, Storage, Transfer, and Total in separate aligned columns.
 */
export function CostTable({ estimate }: CostTableProps) {
  const { costs } = estimate;

  const coreRows = [
    costs.onDemandIaas,
    costs.reservedIaas,
    costs.paas,
    costs.saas,
    costs.onPremise,
  ];

  const mixed = costs.mixedIaas;

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <div>
          <h2 className="text-lg font-semibold text-slate-900">
            Monthly Cost Breakdown
          </h2>
          <p className="mt-0.5 text-sm text-slate-500">
            {RATES.daysPerMonth}-day month ({RATES.hoursPerMonth} hours) &middot;{" "}
            target utilization {RATES.targetUtilizationPercent}% &middot; minimum{" "}
            {RATES.minInstancesPerHour} instance/hour
          </p>
        </div>
        <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-600">
          Rates v{estimate.ratesVersion}
        </span>
      </div>

      <div className="mt-4 overflow-x-auto rounded-xl border border-slate-200">
        <table className="w-full min-w-[640px] border-collapse text-left text-sm">
          <thead>
            <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-600">
              <th className="px-4 py-3">Hosting Option</th>
              <th className="px-4 py-3 text-right">Compute</th>
              <th className="px-4 py-3 text-right">Storage</th>
              <th className="px-4 py-3 text-right">Transfer</th>
              <th className="px-4 py-3 text-right">Total / Month</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200">
            {coreRows.map((row) => {
              const isCheapestCore = row.id === costs.cheapestCorePlanId;
              return (
                <tr
                  key={row.id}
                  className={isCheapestCore ? "bg-emerald-50/60" : "bg-white"}
                >
                  <td className="px-4 py-3">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-semibold text-slate-900">
                        {row.label}
                      </span>
                      {isCheapestCore && (
                        <span className="rounded-full border border-emerald-200 bg-emerald-100 px-2 py-0.5 text-[11px] font-semibold text-emerald-800">
                          Cheapest Core
                        </span>
                      )}
                    </div>
                    <p className="mt-0.5 text-xs text-slate-500">{row.detail}</p>
                  </td>
                  <td className="px-4 py-3 text-right tabular-nums text-slate-800">
                    {formatInr(row.computeCost)}
                  </td>
                  <td className="px-4 py-3 text-right tabular-nums text-slate-600">
                    {row.includesStorageAndTransfer ? (
                      formatInr(row.storageCost)
                    ) : (
                      <span className="text-xs text-slate-400">Not billed</span>
                    )}
                  </td>
                  <td className="px-4 py-3 text-right tabular-nums text-slate-600">
                    {row.includesStorageAndTransfer ? (
                      formatInr(row.transferCost)
                    ) : (
                      <span className="text-xs text-slate-400">Not billed</span>
                    )}
                  </td>
                  <td className="px-4 py-3 text-right text-base font-bold tabular-nums text-slate-900">
                    {formatInr(row.totalCost)}
                  </td>
                </tr>
              );
            })}

            {/* Bonus row: Mixed plan */}
            <tr className="border-t-2 border-indigo-200 bg-indigo-50/50">
              <td className="px-4 py-3">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-semibold text-indigo-950">
                    {mixed.label}
                  </span>
                  <span className="rounded-full border border-indigo-200 bg-indigo-100 px-2 py-0.5 text-[11px] font-semibold text-indigo-800">
                    Bonus Optimizer
                  </span>
                </div>
                <p className="mt-0.5 text-xs text-indigo-800/80">
                  {mixed.detail} ({formatInr(mixed.reservedComputeCost)} reserved +{" "}
                  {formatInr(mixed.onDemandComputeCost)} on-demand)
                </p>
              </td>
              <td className="px-4 py-3 text-right tabular-nums text-indigo-950">
                {formatInr(mixed.computeCost)}
              </td>
              <td className="px-4 py-3 text-right tabular-nums text-indigo-900">
                {formatInr(mixed.storageCost)}
              </td>
              <td className="px-4 py-3 text-right tabular-nums text-indigo-900">
                {formatInr(mixed.transferCost)}
              </td>
              <td className="px-4 py-3 text-right text-base font-bold tabular-nums text-indigo-950">
                {formatInr(mixed.totalCost)}
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      {/* Assumptions panel directly driven by config/rates.ts */}
      <details className="mt-4 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3">
        <summary className="cursor-pointer text-xs font-semibold uppercase tracking-wide text-slate-700">
          Calculation Assumptions &amp; Config Flags (from config/rates.ts)
        </summary>
        <dl className="mt-3 grid grid-cols-1 gap-2.5 text-xs sm:grid-cols-2">
          {ASSUMPTION_ITEMS.map((item) => (
            <div key={item.label} className="rounded-lg bg-white p-2.5 border border-slate-200">
              <dt className="font-semibold text-slate-800">{item.label}</dt>
              <dd className="mt-0.5 text-slate-600">{item.value}</dd>
            </div>
          ))}
        </dl>
      </details>
    </section>
  );
}
