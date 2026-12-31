"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ResultsView } from "@/components/ResultsView";
import type { SavedScenario } from "@/lib/types";

/**
 * Dynamic detail page for a single saved scenario (`/scenario/[id]`).
 * Loads the persisted record from GET /api/scenarios/[id] in Neon Postgres.
 */
export default function ScenarioDetailPage() {
  const params = useParams<{ id: string }>();
  const id = params?.id;

  const [scenario, setScenario] = useState<SavedScenario | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!id) return;
    let active = true;

    async function load() {
      setLoading(true);
      setError(null);
      try {
        const res = await fetch(`/api/scenarios/${id}`, { cache: "no-store" });
        const json = (await res.json()) as SavedScenario & { error?: string };
        if (!active) return;
        if (!res.ok) {
          setError(json.error || `Scenario could not be loaded (HTTP ${res.status}).`);
          return;
        }
        setScenario(json);
      } catch {
        if (active) setError("Network error loading scenario.");
      } finally {
        if (active) setLoading(false);
      }
    }

    void load();
    return () => {
      active = false;
    };
  }, [id]);

  if (loading) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500 shadow-sm">
        Loading scenario from Neon Postgres...
      </div>
    );
  }

  if (error || !scenario) {
    return (
      <div className="rounded-2xl border border-rose-200 bg-rose-50 p-6 text-sm text-rose-900">
        <p className="font-semibold">{error || "Scenario not found."}</p>
        <Link
          href="/scenarios"
          className="mt-3 inline-block rounded-lg border border-rose-300 bg-white px-3 py-1.5 text-xs font-semibold text-rose-900 hover:bg-rose-100"
        >
          &larr; Back to Saved Scenarios
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="font-mono text-xs text-slate-500">
              /scenario/{scenario.id}
            </p>
            <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900">
              {scenario.name}
            </h1>
            <p className="mt-1 text-sm text-slate-600">
              Saved {new Date(scenario.createdAt).toLocaleString("en-IN")} &middot;{" "}
              {scenario.workload.users} users &middot; {scenario.workload.storageGb} GB
              storage &middot; {scenario.workload.dataOutGb} GB out
            </p>
          </div>
          <Link
            href="/scenarios"
            className="rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            &larr; All Scenarios
          </Link>
        </div>
      </section>

      <ResultsView
        estimate={scenario.estimate}
        title={scenario.name}
        allowSave={false}
        savedScenarioId={scenario.id}
      />
    </div>
  );
}
