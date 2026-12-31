import { AdvisorClient } from "@/components/AdvisorClient";

/**
 * Main CloudWise Advisor page (`/`).
 * Loads the interactive workload form connected to POST /api/estimate.
 */
export default function HomePage() {
  return (
    <div className="space-y-6">
      <section className="rounded-2xl border border-slate-200 bg-white px-6 py-5 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-xs font-semibold uppercase tracking-widest text-sky-700">
              Problem 2 &middot; CloudWise
            </p>
            <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
              Cloud Service-Model &amp; Cost Advisor
            </h1>
            <p className="mt-1.5 max-w-2xl text-sm text-slate-600">
              Compare On-Demand IaaS, Reserved IaaS, Mixed Plan, PaaS, SaaS, and
              On-Premise monthly bills, inspect elasticity waste and SLA breach
              hours, and get an explainable recommendation backed by live API routes.
            </p>
          </div>
          <div className="rounded-xl border border-sky-200 bg-sky-50 px-3.5 py-2 text-xs text-sky-900">
            <div className="font-semibold">Preloaded Benchmark</div>
            <div className="text-sky-700">On-Demand: ₹11,730 &middot; Mixed: ₹10,578</div>
          </div>
        </div>
      </section>

      <AdvisorClient />
    </div>
  );
}
