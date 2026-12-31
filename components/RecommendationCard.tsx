import Link from "next/link";
import type { RecommendationResult } from "@/lib/types";

interface RecommendationCardProps {
  recommendation: RecommendationResult;
}

const DEPLOYMENT_BADGE_STYLES: Record<string, string> = {
  public: "bg-sky-100 text-sky-800 border-sky-200",
  private: "bg-slate-200 text-slate-900 border-slate-300",
  hybrid: "bg-amber-100 text-amber-900 border-amber-200",
  community: "bg-emerald-100 text-emerald-900 border-emerald-200",
};

/**
 * Displays exactly one recommended service model and one deployment model,
 * quoting the user's exact inputs and linking to /how-we-decide.
 */
export function RecommendationCard({ recommendation }: RecommendationCardProps) {
  const deploymentBadge =
    DEPLOYMENT_BADGE_STYLES[recommendation.deploymentModel] ??
    "bg-slate-100 text-slate-800 border-slate-200";

  return (
    <section className="rounded-2xl border border-sky-200 bg-gradient-to-br from-sky-50 via-white to-white p-5 shadow-sm sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-widest text-sky-700">
            Recommendation Engine
          </p>
          <h2 className="mt-1 text-lg font-semibold text-slate-900">
            Recommended Cloud Strategy
          </h2>
        </div>

        <Link
          href="/how-we-decide"
          className="rounded-lg border border-sky-200 bg-white px-3 py-1.5 text-xs font-medium text-sky-800 transition hover:bg-sky-50"
        >
          How we decide &rarr;
        </Link>
      </div>

      <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2">
        {/* Service Model */}
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
            Service Model
          </p>
          <div className="mt-2 flex items-center gap-2">
            <span className="inline-flex rounded-full border border-sky-200 bg-sky-100 px-3 py-1 text-base font-bold text-sky-900">
              {recommendation.serviceModel}
            </span>
            <span className="text-[11px] font-mono text-slate-400">
              {recommendation.serviceRuleId}
            </span>
          </div>
          <p className="mt-3 text-sm leading-relaxed text-slate-700">
            {recommendation.serviceReason}
          </p>
        </div>

        {/* Deployment Model */}
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
            Deployment Model
          </p>
          <div className="mt-2 flex items-center gap-2">
            <span
              className={`inline-flex rounded-full border px-3 py-1 text-base font-bold capitalize ${deploymentBadge}`}
            >
              {recommendation.deploymentModel} Cloud
            </span>
            <span className="text-[11px] font-mono text-slate-400">
              {recommendation.deploymentRuleId}
            </span>
          </div>
          <p className="mt-3 text-sm leading-relaxed text-slate-700">
            {recommendation.deploymentReason}
          </p>
        </div>
      </div>
    </section>
  );
}
