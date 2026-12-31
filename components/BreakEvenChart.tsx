"use client";

import { useState } from "react";
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ReferenceDot,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { formatInr } from "@/lib/format";
import type { BreakEvenReport, BreakEvenSeries } from "@/lib/types";

interface BreakEvenChartProps {
  breakEven: BreakEvenReport;
}

const PLAN_OPTIONS: ReadonlyArray<{
  id: BreakEvenSeries["planId"];
  label: string;
}> = [
  { id: "onDemandIaas", label: "On-Demand IaaS" },
  { id: "reservedIaas", label: "Reserved IaaS" },
  { id: "mixedIaas", label: "Mixed Plan" },
  { id: "paas", label: "PaaS" },
  { id: "saas", label: "SaaS" },
];

/**
 * Bonus Break-Even Chart:
 * Cumulative on-premise spend (full upfront purchase at month 0 + monthly upkeep)
 * vs cumulative cloud spend, marking the exact first month on-premise is cheaper
 * or stating that it never is.
 */
export function BreakEvenChart({ breakEven }: BreakEvenChartProps) {
  const [selectedPlan, setSelectedPlan] =
    useState<BreakEvenSeries["planId"]>("onDemandIaas");

  const series = breakEven.byPlan[selectedPlan];
  const breakEvenPoint =
    series.breakEvenMonth !== null
      ? series.points.find((p) => p.month === series.breakEvenMonth)
      : undefined;

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <span className="inline-block rounded-full border border-indigo-200 bg-indigo-50 px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wide text-indigo-800">
            Bonus Analysis
          </span>
          <h2 className="mt-1 text-lg font-semibold text-slate-900">
            On-Premise Break-Even Chart
          </h2>
          <p className="mt-0.5 text-sm text-slate-500">
            Upfront hardware {formatInr(breakEven.onPremUpfrontCost)} ({breakEven.serverCount}{" "}
            server{breakEven.serverCount === 1 ? "" : "s"}) +{" "}
            {formatInr(breakEven.onPremMonthlyUpkeep)}/mo upkeep vs{" "}
            {series.planLabel} ({formatInr(series.monthlyCloudCost)}/mo).
          </p>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {PLAN_OPTIONS.map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => setSelectedPlan(opt.id)}
              className={`rounded-lg px-2.5 py-1.5 text-xs font-medium transition ${
                selectedPlan === opt.id
                  ? "bg-slate-900 text-white"
                  : "border border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {/* Verdict badge */}
      <div
        className={`mt-4 rounded-xl border px-4 py-3 text-sm ${
          series.breakEvenMonth !== null
            ? "border-sky-200 bg-sky-50 text-sky-950"
            : "border-emerald-200 bg-emerald-50 text-emerald-950"
        }`}
      >
        {series.breakEvenMonth !== null ? (
          <>
            On-premise first becomes cheaper than <strong>{series.planLabel}</strong> at{" "}
            <strong>Month {series.breakEvenMonth}</strong> (
            {(series.breakEvenMonth / 12).toFixed(1)} years). Before that, cloud saves
            cash upfront.
          </>
        ) : (
          <>
            On-premise <strong>never breaks even</strong> against{" "}
            <strong>{series.planLabel}</strong> because monthly upkeep (
            {formatInr(series.onPremMonthlyUpkeep)}) already equals or exceeds the
            monthly cloud bill ({formatInr(series.monthlyCloudCost)}).
          </>
        )}
      </div>

      {/* Cumulative chart */}
      <div className="mt-5 h-72 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart
            data={series.points}
            margin={{ top: 12, right: 18, left: 8, bottom: 8 }}
          >
            <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
            <XAxis
              dataKey="month"
              tick={{ fontSize: 11, fill: "#475569" }}
              label={{
                value: "Month",
                position: "insideBottom",
                offset: -4,
                fontSize: 11,
                fill: "#64748b",
              }}
            />
            <YAxis
              tick={{ fontSize: 11, fill: "#475569" }}
              tickFormatter={(v) => `₹${(Number(v) / 100000).toFixed(1)}L`}
            />
            <Tooltip
              contentStyle={{
                borderRadius: "10px",
                border: "1px solid #cbd5e1",
                fontSize: "12px",
              }}
              labelFormatter={(m) => `Month ${m}`}
              formatter={(value, name) => [
                formatInr(Number(value)),
                String(name),
              ]}
            />
            <Legend wrapperStyle={{ fontSize: "12px", paddingTop: "8px" }} />
            <Line
              type="monotone"
              dataKey="onPremiseCumulative"
              name="On-Premise (Upfront + Upkeep)"
              stroke="#b45309"
              strokeWidth={2.5}
              dot={false}
            />
            <Line
              type="monotone"
              dataKey="cloudCumulative"
              name={`${series.planLabel} (Cumulative)`}
              stroke="#0284c7"
              strokeWidth={2.5}
              dot={false}
            />
            {breakEvenPoint && (
              <ReferenceDot
                x={breakEvenPoint.month}
                y={breakEvenPoint.onPremiseCumulative}
                r={6}
                fill="#0f172a"
                stroke="#ffffff"
                strokeWidth={2}
                label={{
                  value: `M${breakEvenPoint.month}`,
                  position: "top",
                  fontSize: 11,
                  fontWeight: 700,
                  fill: "#0f172a",
                }}
              />
            )}
          </LineChart>
        </ResponsiveContainer>
      </div>
    </section>
  );
}
