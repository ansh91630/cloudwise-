import Link from "next/link";
import { ASSUMPTION_ITEMS, RATES } from "@/config/rates";
import { DEPLOYMENT_MODEL_RULES, SERVICE_MODEL_RULES } from "@/lib/rules";

/**
 * Transparency page (`/how-we-decide`).
 * Reads the exact same ordered rule arrays (`lib/rules.ts`) and rate config
 * (`config/rates.ts`) that the recommendation engine and cost API execute.
 */
export default function HowWeDecidePage() {
  return (
    <div className="space-y-6">
      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-xs font-semibold uppercase tracking-widest text-sky-700">
              Single Source of Truth
            </p>
            <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900">
              How CloudWise Decides
            </h1>
            <p className="mt-1.5 max-w-2xl text-sm text-slate-600">
              This page renders directly from{" "}
              <code className="rounded bg-slate-100 px-1 py-0.5">lib/rules.ts</code>{" "}
              and{" "}
              <code className="rounded bg-slate-100 px-1 py-0.5">config/rates.ts</code>
              — the exact data arrays evaluated by{" "}
              <code className="rounded bg-slate-100 px-1 py-0.5">POST /api/estimate</code>.
              Rules are checked top-to-bottom; the <strong>first match wins</strong>.
            </p>
          </div>
          <Link
            href="/"
            className="rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            &larr; Back to Advisor
          </Link>
        </div>
      </section>

      {/* Service model rules */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <h2 className="text-lg font-semibold text-slate-900">
          Service Model Rules (IaaS / PaaS / SaaS)
        </h2>
        <p className="mt-0.5 text-sm text-slate-500">
          Evaluated in order from 1 to {SERVICE_MODEL_RULES.length}.
        </p>

        <div className="mt-4 overflow-x-auto rounded-xl border border-slate-200">
          <table className="w-full min-w-[600px] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-600">
                <th className="px-4 py-3">#</th>
                <th className="px-4 py-3">Rule</th>
                <th className="px-4 py-3">Condition</th>
                <th className="px-4 py-3">Outcome</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {SERVICE_MODEL_RULES.map((rule, idx) => (
                <tr key={rule.id}>
                  <td className="px-4 py-3 font-mono text-xs text-slate-500">
                    {idx + 1}
                  </td>
                  <td className="px-4 py-3">
                    <div className="font-semibold text-slate-900">{rule.title}</div>
                    <div className="font-mono text-[11px] text-slate-400">
                      {rule.id}
                    </div>
                  </td>
                  <td className="px-4 py-3 font-mono text-xs text-slate-700">
                    {rule.conditionText}
                  </td>
                  <td className="px-4 py-3">
                    <span className="inline-flex rounded-full border border-sky-200 bg-sky-50 px-2.5 py-0.5 text-xs font-bold text-sky-900">
                      {rule.outcome}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Deployment model rules */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <h2 className="text-lg font-semibold text-slate-900">
          Deployment Model Rules (public / private / hybrid / community)
        </h2>
        <p className="mt-0.5 text-sm text-slate-500">
          Evaluated in order from 1 to {DEPLOYMENT_MODEL_RULES.length}.
        </p>

        <div className="mt-4 overflow-x-auto rounded-xl border border-slate-200">
          <table className="w-full min-w-[600px] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-600">
                <th className="px-4 py-3">#</th>
                <th className="px-4 py-3">Rule</th>
                <th className="px-4 py-3">Condition</th>
                <th className="px-4 py-3">Outcome</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {DEPLOYMENT_MODEL_RULES.map((rule, idx) => (
                <tr key={rule.id}>
                  <td className="px-4 py-3 font-mono text-xs text-slate-500">
                    {idx + 1}
                  </td>
                  <td className="px-4 py-3">
                    <div className="font-semibold text-slate-900">{rule.title}</div>
                    <div className="font-mono text-[11px] text-slate-400">
                      {rule.id}
                    </div>
                  </td>
                  <td className="px-4 py-3 font-mono text-xs text-slate-700">
                    {rule.conditionText}
                  </td>
                  <td className="px-4 py-3">
                    <span className="inline-flex rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-xs font-bold capitalize text-emerald-900">
                      {rule.outcome}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Active pricing parameters */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <h2 className="text-lg font-semibold text-slate-900">
          Active Pricing Parameters (from config/rates.ts &mdash; v{RATES.version})
        </h2>
        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 text-sm">
          {RATES.iaasVms.map((vm) => (
            <div key={vm.id} className="rounded-xl border border-slate-200 bg-slate-50 p-3.5">
              <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                IaaS VM &middot; {vm.name}
              </div>
              <div className="mt-1 text-lg font-bold text-slate-900">
                ₹{vm.hourlyRateInr}/hour
              </div>
              <div className="text-xs text-slate-600">{vm.capacityRps} req/s capacity</div>
            </div>
          ))}
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5">
            <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              PaaS Instance
            </div>
            <div className="mt-1 text-lg font-bold text-slate-900">
              ₹{RATES.paas.hourlyRateInr}/hour
            </div>
            <div className="text-xs text-slate-600">
              {RATES.paas.capacityRps} req/s &middot; +{RATES.paas.maxScaleUpPerHour}/hr scale-up
            </div>
          </div>
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5">
            <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              SaaS Per User
            </div>
            <div className="mt-1 text-lg font-bold text-slate-900">
              ₹{RATES.saas.perUserPerMonthInr}/user/month
            </div>
            <div className="text-xs text-slate-600">Unlimited traffic capacity</div>
          </div>
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5">
            <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              On-Premise Server
            </div>
            <div className="mt-1 text-lg font-bold text-slate-900">
              ₹{RATES.onPremise.serverUpfrontCostInr.toLocaleString("en-IN")} / {RATES.onPremise.amortizationMonths} mo
            </div>
            <div className="text-xs text-slate-600">
              + ₹{RATES.onPremise.monthlyUpkeepPerServerInr.toLocaleString("en-IN")}/mo &middot; {RATES.onPremise.capacityRps} req/s
            </div>
          </div>
        </div>

        <h3 className="mt-6 text-sm font-semibold text-slate-900">
          Calculation Assumptions
        </h3>
        <dl className="mt-2 grid grid-cols-1 gap-2.5 text-xs sm:grid-cols-2">
          {ASSUMPTION_ITEMS.map((item) => (
            <div key={item.label} className="rounded-lg border border-slate-200 bg-slate-50 p-3">
              <dt className="font-semibold text-slate-800">{item.label}</dt>
              <dd className="mt-0.5 text-slate-600">{item.value}</dd>
            </div>
          ))}
        </dl>
      </section>
    </div>
  );
}
