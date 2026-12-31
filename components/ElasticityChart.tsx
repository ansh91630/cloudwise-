"use client";

import {
  CartesianGrid,
  ComposedChart,
  Line,
  ReferenceArea,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  Bar,
  Legend,
} from "recharts";
import { formatHourRange, formatInr } from "@/lib/format";
import type { ElasticityReport } from "@/lib/types";

interface ElasticityChartProps {
  elasticity: ElasticityReport;
}

/**
 * Visualizes 24-hour elasticity:
 * - Bars: IaaS instances needed per hour
 * - Dashed line: Fixed peak provisioning
 * - Step line: IaaS serving capacity (1-hour scale-up lag)
 * - Shaded rose bands: Every IaaS SLA breach hour
 * Also summarizes waste %, monthly savings, and both IaaS & PaaS breach hours.
 */
export function ElasticityChart({ elasticity }: ElasticityChartProps) {
  const breachHoursSet = new Set(elasticity.iaasBreachHours);

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <div>
          <h2 className="text-lg font-semibold text-slate-900">
            Elasticity &amp; SLA Breach Simulator
          </h2>
          <p className="mt-0.5 text-sm text-slate-500">
            Selected IaaS tier: <strong>{elasticity.vmName}</strong> (peak{" "}
            {elasticity.peakInstances} instances/hr vs{" "}
            {elasticity.totalNeededInstanceHoursPerDay} total needed instance-hours/day)
          </p>
        </div>
      </div>

      {/* KPI cards */}
      <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5">
          <p className="text-xs font-medium text-slate-500">Fixed-Peak Waste</p>
          <p className="mt-1 text-2xl font-bold tabular-nums text-slate-900">
            {elasticity.wastePercent.toFixed(1)}%
          </p>
          <p className="mt-0.5 text-[11px] text-slate-500">
            ({elasticity.fixedPeakInstanceHoursPerDay} &minus;{" "}
            {elasticity.totalNeededInstanceHoursPerDay}) /{" "}
            {elasticity.fixedPeakInstanceHoursPerDay} instance-hrs
          </p>
        </div>

        <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3.5">
          <p className="text-xs font-medium text-emerald-700">Saved vs Peak / Month</p>
          <p className="mt-1 text-2xl font-bold tabular-nums text-emerald-900">
            {formatInr(elasticity.moneySavedPerMonth)}
          </p>
          <p className="mt-0.5 text-[11px] text-emerald-700">
            Elastic on-demand vs running peak all day
          </p>
        </div>

        <div className="rounded-xl border border-rose-200 bg-rose-50 p-3.5">
          <p className="text-xs font-medium text-rose-700">IaaS SLA Breach Hours</p>
          <p className="mt-1 text-xl font-bold tabular-nums text-rose-900">
            {formatHourRange(elasticity.iaasBreachHours)}
          </p>
          <p className="mt-0.5 text-[11px] text-rose-700">
            serving(h) = min(needed(h), needed(h&minus;1))
          </p>
        </div>

        <div className="rounded-xl border border-amber-200 bg-amber-50 p-3.5">
          <p className="text-xs font-medium text-amber-800">PaaS SLA Breach Hours</p>
          <p className="mt-1 text-xl font-bold tabular-nums text-amber-950">
            {formatHourRange(elasticity.paasBreachHours)}
          </p>
          <p className="mt-0.5 text-[11px] text-amber-800">
            +1 instance/hr max (day 2 of simulation)
          </p>
        </div>
      </div>

      {/* Recharts graph: IaaS needed vs fixed peak vs serving */}
      <div className="mt-5 h-72 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart
            data={elasticity.hourly}
            margin={{ top: 12, right: 16, left: 0, bottom: 4 }}
          >
            <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
            <XAxis
              dataKey="label"
              tick={{ fontSize: 11, fill: "#475569" }}
              label={{
                value: "Hour of Day (00–23)",
                position: "insideBottom",
                offset: -2,
                fontSize: 11,
                fill: "#64748b",
              }}
            />
            <YAxis
              allowDecimals={false}
              tick={{ fontSize: 11, fill: "#475569" }}
              label={{
                value: "Instances",
                angle: -90,
                position: "insideLeft",
                fontSize: 11,
                fill: "#64748b",
              }}
            />
            <Tooltip
              contentStyle={{
                borderRadius: "10px",
                border: "1px solid #cbd5e1",
                fontSize: "12px",
              }}
              formatter={(value, name) => [String(value), String(name)]}
              labelFormatter={(label) => {
                const h = Number(label);
                const point = elasticity.hourly[h];
                const flags: string[] = [];
                if (point?.iaasBreach) flags.push("IaaS BREACH");
                if (point?.paasBreach) flags.push("PaaS BREACH");
                return `Hour ${label}:00 (${point?.rps ?? 0} req/s)${
                  flags.length ? ` — ${flags.join(", ")}` : ""
                }`;
              }}
            />
            <Legend wrapperStyle={{ fontSize: "12px", paddingTop: "8px" }} />

            {/* Highlight every IaaS breach hour in soft red */}
            {elasticity.hourly.map((point) =>
              breachHoursSet.has(point.hour) ? (
                <ReferenceArea
                  key={`iaas-breach-${point.hour}`}
                  x1={point.label}
                  x2={point.label}
                  fill="#fecdd3"
                  fillOpacity={0.65}
                  stroke="#e11d48"
                  strokeOpacity={0.5}
                />
              ) : null
            )}

            <Bar
              dataKey="iaasNeeded"
              name="IaaS Needed"
              fill="#0284c7"
              radius={[4, 4, 0, 0]}
              barSize={20}
            />
            <Line
              type="stepAfter"
              dataKey="peakProvisioned"
              name="Fixed Peak Provisioned"
              stroke="#475569"
              strokeWidth={2}
              strokeDasharray="6 4"
              dot={false}
            />
            <Line
              type="stepAfter"
              dataKey="iaasServing"
              name="IaaS Serving (1h lag)"
              stroke="#e11d48"
              strokeWidth={2}
              dot={(dotProps) => {
                const { cx, cy, payload } = dotProps;
                if (cx == null || cy == null || !payload?.iaasBreach) {
                  return <g key={`empty-${payload?.hour}`} />;
                }
                return (
                  <circle
                    key={`breach-dot-${payload.hour}`}
                    cx={cx}
                    cy={cy}
                    r={5}
                    fill="#e11d48"
                    stroke="#ffffff"
                    strokeWidth={1.5}
                  />
                );
              }}
            />
          </ComposedChart>
        </ResponsiveContainer>
      </div>

      {/* Compact hour-by-hour breach pills */}
      <div className="mt-4">
        <p className="text-xs font-semibold uppercase tracking-wide text-slate-600">
          24-Hour SLA Breach Map (IaaS &amp; PaaS)
        </p>
        <div className="mt-2 grid grid-cols-6 gap-1.5 sm:grid-cols-12">
          {elasticity.hourly.map((point) => {
            const both = point.iaasBreach && point.paasBreach;
            const onlyIaas = point.iaasBreach && !point.paasBreach;
            const onlyPaas = !point.iaasBreach && point.paasBreach;

            const style = both
              ? "border-rose-400 bg-rose-100 text-rose-900"
              : onlyIaas
              ? "border-rose-300 bg-rose-50 text-rose-800"
              : onlyPaas
              ? "border-amber-300 bg-amber-100 text-amber-900"
              : "border-slate-200 bg-slate-50 text-slate-600";

            const tag = both
              ? "I+P"
              : onlyIaas
              ? "IaaS"
              : onlyPaas
              ? "PaaS"
              : "OK";

            return (
              <div
                key={point.hour}
                title={`Hour ${point.label}:00 | ${point.rps} req/s | IaaS ${point.iaasServing}/${point.iaasNeeded} | PaaS ${point.paasServing}/${point.paasNeeded}`}
                className={`rounded-lg border px-1.5 py-1 text-center text-[11px] ${style}`}
              >
                <div className="font-semibold tabular-nums">{point.label}</div>
                <div className="text-[10px] font-medium">{tag}</div>
              </div>
            );
          })}
        </div>
        <p className="mt-2 text-[11px] text-slate-500">
          Legend: <strong className="text-rose-800">I+P</strong> = both IaaS &amp; PaaS breach &middot;{" "}
          <strong className="text-rose-700">IaaS</strong> = IaaS breach only &middot;{" "}
          <strong className="text-amber-800">PaaS</strong> = PaaS breach only &middot; OK = capacity meets demand.
        </p>
      </div>
    </section>
  );
}
