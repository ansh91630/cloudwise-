"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { formatHour, formatHourRange, formatInr } from "@/lib/format";
import type { SavedScenario } from "@/lib/types";

/**
 * Interactive side-by-side comparison of any two saved scenarios from Neon.
 */
export function CompareClient() {
  const searchParams = useSearchParams();
  const initialA = searchParams.get("a") ?? "";
  const initialB = searchParams.get("b") ?? "";

  const [scenarios, setScenarios] = useState<SavedScenario[]>([]);
  const [idA, setIdA] = useState(initialA);
  const [idB, setIdB] = useState(initialB);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    async function load() {
      setLoading(true);
      setError(null);
      try {
        const res = await fetch("/api/scenarios", { cache: "no-store" });
        const json = (await res.json()) as {
          scenarios?: SavedScenario[];
          error?: string;
        };
        if (!res.ok) {
          setError(json.error || "Could not load saved scenarios.");
          return;
        }
        const list = json.scenarios ?? [];
        setScenarios(list);
        if (!initialA && list[0]) setIdA(list[0].id);
        if (!initialB && list[1]) setIdB(list[1].id);
      } catch {
        setError("Network error loading saved scenarios.");
      } finally {
        setLoading(false);
      }
    }
    void load();
  }, [initialA, initialB]);

  const scenarioA = scenarios.find((s) => s.id === idA) ?? null;
  const scenarioB = scenarios.find((s) => s.id === idB) ?? null;

  const trafficOverlay =
    scenarioA && scenarioB
      ? Array.from({ length: 24 }, (_, h) => ({
          hour: formatHour(h),
          aRps: scenarioA.workload.hourlyRps[h] ?? 0,
          bRps: scenarioB.workload.hourlyRps[h] ?? 0,
        }))
      : [];

  function formatDelta(valA: number, valB: number) {
    const diff = valB - valA;
    if (Math.abs(diff) < 0.01) return "Same";
    const sign = diff > 0 ? "+" : "−";
    return `${sign}${formatInr(Math.abs(diff))}`;
  }

  return (
    <div className="space-y-6">
      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <p className="text-xs font-semibold uppercase tracking-widest text-sky-700">
          Side-by-Side Comparison
        </p>
        <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900">
          Compare Two Saved Scenarios
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Select any two scenarios saved in Neon Postgres to compare monthly costs,
          recommendations, waste %, SLA breaches, and hourly traffic profiles.
        </p>

        {!loading && !error && scenarios.length >= 2 && (
          <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
            <label className="block">
              <span className="text-xs font-semibold uppercase tracking-wide text-sky-800">
                Scenario A
              </span>
              <select
                value={idA}
                onChange={(e) => setIdA(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-sky-600 focus:outline-none"
              >
                <option value="">Select Scenario A...</option>
                {scenarios.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} ({s.workload.users} users)
                  </option>
                ))}
              </select>
            </label>

            <label className="block">
              <span className="text-xs font-semibold uppercase tracking-wide text-indigo-800">
                Scenario B
              </span>
              <select
                value={idB}
                onChange={(e) => setIdB(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-indigo-600 focus:outline-none"
              >
                <option value="">Select Scenario B...</option>
                {scenarios.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} ({s.workload.users} users)
                  </option>
                ))}
              </select>
            </label>
          </div>
        )}
      </section>

      {loading && (
        <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500 shadow-sm">
          Loading saved scenarios from Neon Postgres...
        </div>
      )}

      {!loading && error && (
        <div className="rounded-2xl border border-amber-200 bg-amber-50 p-6 text-sm text-amber-950">
          {error}
        </div>
      )}

      {!loading && !error && scenarios.length < 2 && (
        <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm">
          <p className="text-base font-medium text-slate-800">
            Save at least 2 scenarios to compare them
          </p>
          <p className="mt-1 text-sm text-slate-500">
            Currently found {scenarios.length} scenario(s) in Neon Postgres.
          </p>
          <Link
            href="/"
            className="mt-4 inline-block rounded-lg bg-sky-700 px-4 py-2 text-sm font-medium text-white hover:bg-sky-800"
          >
            Create a Scenario
          </Link>
        </div>
      )}

      {scenarioA && scenarioB && (
        <>
          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
            <h2 className="text-lg font-semibold text-slate-900">
              Cost &amp; Strategy Comparison
            </h2>
            <div className="mt-4 overflow-x-auto rounded-xl border border-slate-200">
              <table className="w-full min-w-[640px] border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-600">
                    <th className="px-4 py-3">Metric</th>
                    <th className="px-4 py-3 text-right text-sky-900">
                      {scenarioA.name}
                    </th>
                    <th className="px-4 py-3 text-right text-indigo-900">
                      {scenarioB.name}
                    </th>
                    <th className="px-4 py-3 text-right">B &minus; A</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  <tr>
                    <td className="px-4 py-2.5 font-medium text-slate-700">Recommendation</td>
                    <td className="px-4 py-2.5 text-right font-semibold">
                      {scenarioA.estimate.recommendation.serviceModel} /{" "}
                      {scenarioA.estimate.recommendation.deploymentModel}
                    </td>
                    <td className="px-4 py-2.5 text-right font-semibold">
                      {scenarioB.estimate.recommendation.serviceModel} /{" "}
                      {scenarioB.estimate.recommendation.deploymentModel}
                    </td>
                    <td className="px-4 py-2.5 text-right text-xs text-slate-400">&mdash;</td>
                  </tr>
                  <tr>
                    <td className="px-4 py-2.5 font-medium text-slate-700">Users / Peak req/s</td>
                    <td className="px-4 py-2.5 text-right tabular-nums">
                      {scenarioA.workload.users} / {scenarioA.estimate.summary.peakRps}
                    </td>
                    <td className="px-4 py-2.5 text-right tabular-nums">
                      {scenarioB.workload.users} / {scenarioB.estimate.summary.peakRps}
                    </td>
                    <td className="px-4 py-2.5 text-right text-xs text-slate-400">&mdash;</td>
                  </tr>
                  {(
                    [
                      ["On-Demand IaaS", "onDemandIaas"],
                      ["Reserved IaaS", "reservedIaas"],
                      ["Mixed IaaS Plan (Bonus)", "mixedIaas"],
                      ["PaaS", "paas"],
                      ["SaaS", "saas"],
                      ["On-Premise", "onPremise"],
                    ] as const
                  ).map(([label, key]) => {
                    const aVal = scenarioA.estimate.costs[key].totalCost;
                    const bVal = scenarioB.estimate.costs[key].totalCost;
                    return (
                      <tr key={key}>
                        <td className="px-4 py-2.5 font-medium text-slate-700">{label}</td>
                        <td className="px-4 py-2.5 text-right tabular-nums font-semibold">
                          {formatInr(aVal)}
                        </td>
                        <td className="px-4 py-2.5 text-right tabular-nums font-semibold">
                          {formatInr(bVal)}
                        </td>
                        <td className="px-4 py-2.5 text-right tabular-nums text-xs text-slate-600">
                          {formatDelta(aVal, bVal)}
                        </td>
                      </tr>
                    );
                  })}
                  <tr>
                    <td className="px-4 py-2.5 font-medium text-slate-700">IaaS Waste %</td>
                    <td className="px-4 py-2.5 text-right tabular-nums">
                      {scenarioA.estimate.elasticity.wastePercent.toFixed(1)}%
                    </td>
                    <td className="px-4 py-2.5 text-right tabular-nums">
                      {scenarioB.estimate.elasticity.wastePercent.toFixed(1)}%
                    </td>
                    <td className="px-4 py-2.5 text-right tabular-nums text-xs text-slate-600">
                      {(
                        scenarioB.estimate.elasticity.wastePercent -
                        scenarioA.estimate.elasticity.wastePercent
                      ).toFixed(1)}
                      %
                    </td>
                  </tr>
                  <tr>
                    <td className="px-4 py-2.5 font-medium text-slate-700">IaaS Breach Hours</td>
                    <td className="px-4 py-2.5 text-right text-xs">
                      {formatHourRange(scenarioA.estimate.elasticity.iaasBreachHours)}
                    </td>
                    <td className="px-4 py-2.5 text-right text-xs">
                      {formatHourRange(scenarioB.estimate.elasticity.iaasBreachHours)}
                    </td>
                    <td className="px-4 py-2.5 text-right text-xs text-slate-400">&mdash;</td>
                  </tr>
                  <tr>
                    <td className="px-4 py-2.5 font-medium text-slate-700">PaaS Breach Hours</td>
                    <td className="px-4 py-2.5 text-right text-xs">
                      {formatHourRange(scenarioA.estimate.elasticity.paasBreachHours)}
                    </td>
                    <td className="px-4 py-2.5 text-right text-xs">
                      {formatHourRange(scenarioB.estimate.elasticity.paasBreachHours)}
                    </td>
                    <td className="px-4 py-2.5 text-right text-xs text-slate-400">&mdash;</td>
                  </tr>
                  <tr>
                    <td className="px-4 py-2.5 font-medium text-slate-700">
                      Break-Even vs On-Demand
                    </td>
                    <td className="px-4 py-2.5 text-right text-xs font-medium">
                      {scenarioA.estimate.breakEven.byPlan.onDemandIaas.breakEvenMonth !== null
                        ? `Month ${scenarioA.estimate.breakEven.byPlan.onDemandIaas.breakEvenMonth}`
                        : "Never"}
                    </td>
                    <td className="px-4 py-2.5 text-right text-xs font-medium">
                      {scenarioB.estimate.breakEven.byPlan.onDemandIaas.breakEvenMonth !== null
                        ? `Month ${scenarioB.estimate.breakEven.byPlan.onDemandIaas.breakEvenMonth}`
                        : "Never"}
                    </td>
                    <td className="px-4 py-2.5 text-right text-xs text-slate-400">&mdash;</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </section>

          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
            <h2 className="text-lg font-semibold text-slate-900">
              24-Hour Traffic Overlay (req/s)
            </h2>
            <div className="mt-4 h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart
                  data={trafficOverlay}
                  margin={{ top: 10, right: 16, left: 0, bottom: 4 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="hour" tick={{ fontSize: 11, fill: "#475569" }} />
                  <YAxis tick={{ fontSize: 11, fill: "#475569" }} />
                  <Tooltip />
                  <Legend wrapperStyle={{ fontSize: "12px" }} />
                  <Line
                    type="monotone"
                    dataKey="aRps"
                    name={scenarioA.name}
                    stroke="#0284c7"
                    strokeWidth={2.5}
                    dot={false}
                  />
                  <Line
                    type="monotone"
                    dataKey="bRps"
                    name={scenarioB.name}
                    stroke="#4f46e5"
                    strokeWidth={2.5}
                    dot={false}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </section>
        </>
      )}
    </div>
  );
}
