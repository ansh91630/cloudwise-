"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { exportEstimatePdf } from "@/lib/pdf";
import type { EstimateResponse, SavedScenario } from "@/lib/types";
import { BreakEvenChart } from "./BreakEvenChart";
import { CostTable } from "./CostTable";
import { ElasticityChart } from "./ElasticityChart";
import { RecommendationCard } from "./RecommendationCard";

interface ResultsViewProps {
  estimate: EstimateResponse;
  title?: string;
  /** When false (e.g. viewing an already saved scenario), hides the Save button. */
  allowSave?: boolean;
  /** Optional saved scenario ID shown in links when already persisted. */
  savedScenarioId?: string;
}

/**
 * Full CloudWise results dashboard used on both `/` (after POST /api/estimate)
 * and `/scenario/[id]` (when viewing a scenario loaded from Neon Postgres).
 */
export function ResultsView({
  estimate,
  title,
  allowSave = true,
  savedScenarioId,
}: ResultsViewProps) {
  const [scenarioName, setScenarioName] = useState<string>(
    title || estimate.workload.name || ""
  );
  const [saving, setSaving] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState<SavedScenario | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);

  // Keep the save-name input synced whenever the user analyzes a new workload/template.
  useEffect(() => {
    setScenarioName(title || estimate.workload.name || "");
    setSaveSuccess(null);
    setSaveError(null);
  }, [title, estimate.workload.name, estimate.summary.peakRps, estimate.workload.users]);

  async function handleSave() {
    setSaving(true);
    setSaveError(null);
    setSaveSuccess(null);

    try {
      const payload = {
        ...estimate.workload,
        name:
          scenarioName.trim() ||
          estimate.workload.name ||
          `Workload (${estimate.workload.users} users)`,
      };
      const res = await fetch("/api/scenarios", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = (await res.json()) as SavedScenario & { error?: string };
      if (!res.ok) {
        setSaveError(json.error || "Could not save scenario.");
        return;
      }
      setSaveSuccess(json);
    } catch {
      setSaveError("Network error while saving scenario.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      {/* Action bar: Save to Neon + Export PDF */}
      <div className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-1 flex-wrap items-center gap-2">
          {allowSave ? (
            <>
              <input
                type="text"
                value={scenarioName}
                onChange={(e) => setScenarioName(e.target.value)}
                placeholder="Scenario name to save in Neon..."
                className="w-full max-w-xs rounded-lg border border-slate-300 px-3 py-1.5 text-sm text-slate-900 focus:border-sky-600 focus:outline-none focus:ring-2 focus:ring-sky-100"
              />
              <button
                type="button"
                onClick={handleSave}
                disabled={saving}
                className="rounded-lg bg-slate-900 px-4 py-1.5 text-sm font-medium text-white transition hover:bg-slate-800 disabled:opacity-60"
              >
                {saving ? "Saving..." : "Save Scenario (Neon)"}
              </button>
            </>
          ) : (
            <div className="flex flex-wrap items-center gap-2 text-sm text-slate-600">
              <span>Viewing saved scenario</span>
              {savedScenarioId && (
                <Link
                  href={`/compare?a=${savedScenarioId}`}
                  className="rounded-lg border border-sky-200 bg-sky-50 px-2.5 py-1 text-xs font-semibold text-sky-800 hover:bg-sky-100"
                >
                  Compare with another &rarr;
                </Link>
              )}
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={() => exportEstimatePdf(estimate, title || scenarioName)}
          className="shrink-0 rounded-lg border border-slate-300 bg-white px-4 py-1.5 text-sm font-medium text-slate-800 transition hover:bg-slate-50"
        >
          Export PDF Report
        </button>
      </div>

      {saveSuccess && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900">
          Saved <strong>{saveSuccess.name}</strong> to Neon Postgres!{" "}
          <Link
            href={`/scenario/${saveSuccess.id}`}
            className="font-semibold underline"
          >
            Open /scenario/{saveSuccess.id.slice(0, 8)}&hellip;
          </Link>{" "}
          or{" "}
          <Link href="/compare" className="font-semibold underline">
            compare scenarios
          </Link>
          .
        </div>
      )}

      {saveError && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-950">
          {saveError}
        </div>
      )}

      <RecommendationCard recommendation={estimate.recommendation} />
      <CostTable estimate={estimate} />
      <ElasticityChart elasticity={estimate.elasticity} />
      <BreakEvenChart breakEven={estimate.breakEven} />
    </div>
  );
}
