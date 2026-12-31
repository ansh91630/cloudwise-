"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { formatInr } from "@/lib/format";
import type { SavedScenario } from "@/lib/types";

/**
 * Lists all saved scenarios stored in Neon Postgres (`/scenarios`).
 */
export default function ScenariosPage() {
  const [scenarios, setScenarios] = useState<SavedScenario[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isDbMissing, setIsDbMissing] = useState(false);

  async function loadScenarios() {
    setLoading(true);
    setError(null);
    setIsDbMissing(false);
    try {
      const res = await fetch("/api/scenarios", { cache: "no-store" });
      const json = (await res.json()) as {
        scenarios?: SavedScenario[];
        error?: string;
        code?: string;
      };
      if (!res.ok) {
        setError(json.error || `Failed to load scenarios (HTTP ${res.status}).`);
        setIsDbMissing(json.code === "DB_NOT_CONFIGURED");
        return;
      }
      setScenarios(json.scenarios ?? []);
    } catch {
      setError("Network error reaching GET /api/scenarios.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadScenarios();
  }, []);

  async function handleDelete(id: string) {
    try {
      const res = await fetch(`/api/scenarios/${id}`, { method: "DELETE" });
      if (!res.ok) {
        const json = (await res.json()) as { error?: string };
        setError(json.error || "Failed to delete scenario.");
        return;
      }
      setScenarios((prev) => prev.filter((s) => s.id !== id));
    } catch {
      setError("Network error deleting scenario.");
    }
  }

  return (
    <div className="space-y-6">
      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-xs font-semibold uppercase tracking-widest text-sky-700">
              Neon Postgres Persistence
            </p>
            <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900">
              Saved Scenarios
            </h1>
            <p className="mt-1 text-sm text-slate-600">
              Each scenario is persisted in Neon Postgres at{" "}
              <code className="rounded bg-slate-100 px-1 py-0.5">/scenario/{"{id}"}</code>.
            </p>
          </div>
          <div className="flex gap-2">
            <Link
              href="/compare"
              className="rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Compare two
            </Link>
            <Link
              href="/"
              className="rounded-lg bg-sky-700 px-3.5 py-2 text-sm font-medium text-white hover:bg-sky-800"
            >
              + New Estimate
            </Link>
          </div>
        </div>
      </section>

      {loading && (
        <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500 shadow-sm">
          Loading saved scenarios from Neon Postgres...
        </div>
      )}

      {!loading && error && (
        <div className="rounded-2xl border border-amber-200 bg-amber-50 p-6 text-sm text-amber-950">
          <p className="font-semibold">{error}</p>
          {isDbMissing && (
            <div className="mt-3 space-y-1 text-xs text-amber-900">
              <p>Quick setup (free Neon tier, no credit card):</p>
              <ol className="list-decimal space-y-1 pl-5">
                <li>Create a free project at neon.tech and copy its connection string.</li>
                <li>
                  Add <code>DATABASE_URL=postgresql://...</code> to{" "}
                  <code>.env.local</code> (and to Vercel Environment Variables).
                </li>
                <li>Restart the dev server — CloudWise creates the <code>scenarios</code> table automatically (schema also in <code>db/schema.sql</code>).</li>
              </ol>
            </div>
          )}
          <button
            type="button"
            onClick={() => void loadScenarios()}
            className="mt-4 rounded-lg border border-amber-300 bg-white px-3 py-1.5 text-xs font-semibold text-amber-900 hover:bg-amber-100"
          >
            Retry
          </button>
        </div>
      )}

      {!loading && !error && scenarios.length === 0 && (
        <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center shadow-sm">
          <p className="text-base font-medium text-slate-800">
            No saved scenarios yet
          </p>
          <p className="mt-1 text-sm text-slate-500">
            Run an analysis on the Advisor page and click{" "}
            <strong>Save Scenario (Neon)</strong>.
          </p>
          <Link
            href="/"
            className="mt-4 inline-block rounded-lg bg-sky-700 px-4 py-2 text-sm font-medium text-white hover:bg-sky-800"
          >
            Go to Advisor
          </Link>
        </div>
      )}

      {!loading && !error && scenarios.length > 0 && (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {scenarios.map((s) => (
            <article
              key={s.id}
              className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
            >
              <div>
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <h2 className="text-base font-bold text-slate-900">
                      {s.name}
                    </h2>
                    <p className="text-xs text-slate-500">
                      {new Date(s.createdAt).toLocaleString("en-IN")} &middot;{" "}
                      {s.workload.users} users &middot; peak{" "}
                      {s.estimate.summary.peakRps} req/s
                    </p>
                  </div>
                  <span className="rounded-full border border-sky-200 bg-sky-50 px-2.5 py-0.5 text-xs font-semibold text-sky-900">
                    {s.estimate.recommendation.serviceModel} /{" "}
                    {s.estimate.recommendation.deploymentModel}
                  </span>
                </div>

                <div className="mt-4 grid grid-cols-3 gap-2 text-xs">
                  <div className="rounded-lg bg-slate-50 p-2">
                    <div className="text-slate-500">On-Demand</div>
                    <div className="mt-0.5 font-semibold tabular-nums text-slate-900">
                      {formatInr(s.estimate.costs.onDemandIaas.totalCost)}
                    </div>
                  </div>
                  <div className="rounded-lg bg-slate-50 p-2">
                    <div className="text-slate-500">PaaS</div>
                    <div className="mt-0.5 font-semibold tabular-nums text-slate-900">
                      {formatInr(s.estimate.costs.paas.totalCost)}
                    </div>
                  </div>
                  <div className="rounded-lg bg-indigo-50 p-2">
                    <div className="text-indigo-700">Mixed Plan</div>
                    <div className="mt-0.5 font-semibold tabular-nums text-indigo-950">
                      {formatInr(s.estimate.costs.mixedIaas.totalCost)}
                    </div>
                  </div>
                </div>
              </div>

              <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3">
                <div className="flex gap-2">
                  <Link
                    href={`/scenario/${s.id}`}
                    className="rounded-lg bg-sky-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-sky-800"
                  >
                    View Report
                  </Link>
                  <Link
                    href={`/compare?a=${s.id}`}
                    className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                  >
                    Compare
                  </Link>
                </div>
                <button
                  type="button"
                  onClick={() => void handleDelete(s.id)}
                  className="rounded-lg px-2.5 py-1.5 text-xs font-medium text-rose-700 hover:bg-rose-50"
                >
                  Delete
                </button>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
