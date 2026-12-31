"use client";

import { useEffect, useState } from "react";
import { DEFAULT_WORKLOAD } from "@/lib/templates";
import type { EstimateResponse, WorkloadInput } from "@/lib/types";
import { ResultsView } from "./ResultsView";
import { WorkloadForm } from "./WorkloadForm";

/**
 * Interactive client container for the CloudWise Advisor home page (`/`).
 * Connects the WorkloadForm directly to POST /api/estimate so every number
 * rendered on screen comes from the backend serverless API route.
 */
export function AdvisorClient() {
  const [estimate, setEstimate] = useState<EstimateResponse | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);
  const [serverFieldErrors, setServerFieldErrors] = useState<
    Record<string, string>
  >({});

  async function runEstimate(workload: WorkloadInput) {
    setIsSubmitting(true);
    setServerError(null);
    setServerFieldErrors({});

    try {
      const res = await fetch("/api/estimate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(workload),
      });

      const json = (await res.json()) as EstimateResponse & {
        error?: string;
        fieldErrors?: Record<string, string>;
      };

      if (!res.ok) {
        setServerError(json.error || `Server returned HTTP ${res.status}.`);
        setServerFieldErrors(json.fieldErrors || {});
        return;
      }

      setEstimate(json);
    } catch {
      setServerError(
        "Could not reach POST /api/estimate. Make sure the Next.js server is running."
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  // Run the default benchmark scenario once on load so the dashboard is immediately alive.
  useEffect(() => {
    void runEstimate(DEFAULT_WORKLOAD);
  }, []);

  return (
    <div className="space-y-6">
      <WorkloadForm
        initialWorkload={DEFAULT_WORKLOAD}
        onSubmit={runEstimate}
        isSubmitting={isSubmitting}
        serverError={serverError}
        serverFieldErrors={serverFieldErrors}
      />

      {!estimate && isSubmitting && (
        <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500 shadow-sm">
          Calculating costs, elasticity, SLA breaches, and recommendations via{" "}
          <code className="rounded bg-slate-100 px-1 py-0.5">POST /api/estimate</code>...
        </div>
      )}

      {estimate && (
        <ResultsView
          estimate={estimate}
          title={estimate.workload.name}
          allowSave={true}
        />
      )}
    </div>
  );
}
