"use client";

import { useState, type FormEvent } from "react";
import { formatHour } from "@/lib/format";
import { WORKLOAD_TEMPLATES } from "@/lib/templates";
import type { WorkloadInput } from "@/lib/types";
import { validateWorkloadInput } from "@/lib/validation";

interface WorkloadFormProps {
  initialWorkload: WorkloadInput;
  onSubmit: (workload: WorkloadInput) => Promise<void> | void;
  isSubmitting: boolean;
  serverError?: string | null;
  serverFieldErrors?: Record<string, string>;
}

/**
 * Editable workload form with templates, 24 hourly req/s inputs,
 * compliance flags, inline validation, and an optional plain-English AI box.
 */
export function WorkloadForm({
  initialWorkload,
  onSubmit,
  isSubmitting,
  serverError,
  serverFieldErrors,
}: WorkloadFormProps) {
  const [name, setName] = useState<string>(initialWorkload.name ?? "");
  const [users, setUsers] = useState<string>(String(initialWorkload.users));
  const [storageGb, setStorageGb] = useState<string>(
    String(initialWorkload.storageGb)
  );
  const [dataOutGb, setDataOutGb] = useState<string>(
    String(initialWorkload.dataOutGb)
  );
  const [hourlyRps, setHourlyRps] = useState<string[]>(
    initialWorkload.hourlyRps.map((v) => String(v))
  );
  const [needsOsControl, setNeedsOsControl] = useState<boolean>(
    initialWorkload.needsOsControl
  );
  const [dataMustStayOnCampus, setDataMustStayOnCampus] = useState<boolean>(
    initialWorkload.dataMustStayOnCampus
  );
  const [sharedWithOtherColleges, setSharedWithOtherColleges] = useState<boolean>(
    initialWorkload.sharedWithOtherColleges
  );

  const [localError, setLocalError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  // Optional AI plain-English quick fill state
  const [showAiHelper, setShowAiHelper] = useState(false);
  const [aiText, setAiText] = useState("");
  const [aiLoading, setAiLoading] = useState(false);
  const [aiMessage, setAiMessage] = useState<string | null>(null);

  const mergedFieldErrors = { ...serverFieldErrors, ...fieldErrors };
  const displayedError = localError || serverError || null;

  // Quick live preview stats above the 24-hour grid
  const numericHours = hourlyRps.map((v) => {
    const n = Number(v);
    return Number.isFinite(n) && n >= 0 ? n : 0;
  });
  const livePeak = Math.max(...numericHours);
  const liveAvg = numericHours.reduce((sum, n) => sum + n, 0) / 24;
  const liveRatio = liveAvg > 0 ? livePeak / liveAvg : 0;

  function applyWorkload(w: WorkloadInput) {
    setName(w.name ?? "");
    setUsers(String(w.users));
    setStorageGb(String(w.storageGb));
    setDataOutGb(String(w.dataOutGb));
    setHourlyRps(w.hourlyRps.map((v) => String(v)));
    setNeedsOsControl(w.needsOsControl);
    setDataMustStayOnCampus(w.dataMustStayOnCampus);
    setSharedWithOtherColleges(w.sharedWithOtherColleges);
    setLocalError(null);
    setFieldErrors({});
  }

  function handleHourChange(index: number, value: string) {
    setHourlyRps((prev) => {
      const next = [...prev];
      next[index] = value;
      return next;
    });
    setFieldErrors((prev) => {
      const next = { ...prev };
      delete next[`hourlyRps.${index}`];
      delete next.hourlyRps;
      return next;
    });
  }

  function fillAllHoursFromFirst() {
    const first = hourlyRps[0] ?? "0";
    setHourlyRps(Array(24).fill(first));
    setFieldErrors((prev) => {
      const next = { ...prev };
      delete next.hourlyRps;
      for (let h = 0; h < 24; h++) delete next[`hourlyRps.${h}`];
      return next;
    });
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setLocalError(null);
    setFieldErrors({});

    const rawCandidate = {
      name: name.trim(),
      users: users.trim() === "" ? "" : Number(users),
      storageGb: storageGb.trim() === "" ? "" : Number(storageGb),
      dataOutGb: dataOutGb.trim() === "" ? "" : Number(dataOutGb),
      hourlyRps: hourlyRps.map((v) => (v.trim() === "" ? "" : Number(v))),
      needsOsControl,
      dataMustStayOnCampus,
      sharedWithOtherColleges,
    };

    const result = validateWorkloadInput(rawCandidate);
    if (!result.ok) {
      setLocalError(result.error);
      setFieldErrors(result.fieldErrors);
      return;
    }

    await onSubmit(result.data);
  }

  async function handleAiParse() {
    setAiMessage(null);
    if (aiText.trim().length < 5) {
      setAiMessage("Enter a short workload description (at least 5 characters).");
      return;
    }
    setAiLoading(true);
    try {
      const res = await fetch("/api/parse-workload", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ description: aiText.trim() }),
      });
      const json = (await res.json()) as {
        workload?: WorkloadInput;
        error?: string;
      };
      if (!res.ok || !json.workload) {
        setAiMessage(
          json.error || "Could not parse description. You can fill fields manually."
        );
        return;
      }
      applyWorkload(json.workload);
      setAiMessage("Form filled from description! Review the values and click Analyze Workload.");
    } catch {
      setAiMessage("Network error calling AI helper. Manual entry still works.");
    } finally {
      setAiLoading(false);
    }
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6"
      noValidate
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-slate-900">
            1. Describe Your Workload
          </h2>
          <p className="mt-0.5 text-sm text-slate-500">
            Load a template or customize users, storage, 24-hour traffic, and compliance flags.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowAiHelper((prev) => !prev)}
          className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-100"
        >
          {showAiHelper ? "Hide" : "Optional:"} Describe in plain English
        </button>
      </div>

      {/* Template quick-loaders */}
      <div className="mt-4 flex flex-wrap items-center gap-2">
        <span className="text-xs font-medium uppercase tracking-wide text-slate-500">
          Templates:
        </span>
        {WORKLOAD_TEMPLATES.map((tpl) => (
          <button
            key={tpl.id}
            type="button"
            onClick={() => applyWorkload(tpl.workload)}
            title={tpl.description}
            className="rounded-full border border-sky-200 bg-sky-50 px-3 py-1 text-xs font-medium text-sky-800 transition hover:bg-sky-100"
          >
            {tpl.name}
          </button>
        ))}
      </div>

      {/* Optional AI helper box (bonus) */}
      {showAiHelper && (
        <div className="mt-4 rounded-xl border border-indigo-200 bg-indigo-50/60 p-4">
          <label
            htmlFor="ai-workload-text"
            className="block text-xs font-semibold text-indigo-900"
          >
            Plain-English Quick Fill (optional server-side Groq/Gemini free API)
          </label>
          <p className="mt-0.5 text-xs text-indigo-700">
            Example: &ldquo;A college attendance portal for 500 students, peak 300 req/s from 9am to 4pm, 100 GB storage, data must stay on campus.&rdquo;
          </p>
          <div className="mt-2 flex flex-col gap-2 sm:flex-row">
            <input
              id="ai-workload-text"
              type="text"
              value={aiText}
              onChange={(e) => setAiText(e.target.value)}
              placeholder="Describe users, traffic hours, storage, and campus requirements..."
              className="w-full rounded-lg border border-indigo-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-100"
            />
            <button
              type="button"
              onClick={handleAiParse}
              disabled={aiLoading}
              className="shrink-0 rounded-lg bg-indigo-700 px-4 py-2 text-xs font-semibold text-white transition hover:bg-indigo-800 disabled:opacity-60"
            >
              {aiLoading ? "Filling..." : "Auto-fill form"}
            </button>
          </div>
          {aiMessage && (
            <p className="mt-2 text-xs text-indigo-900">{aiMessage}</p>
          )}
        </div>
      )}

      {/* Top row: name + numeric metrics */}
      <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div>
          <label
            htmlFor="workload-name"
            className="block text-xs font-semibold uppercase tracking-wide text-slate-600"
          >
            Scenario Name
          </label>
          <input
            id="workload-name"
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. Exam Portal"
            className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-sky-600 focus:outline-none focus:ring-2 focus:ring-sky-100"
          />
          {mergedFieldErrors.name && (
            <p className="mt-1 text-xs text-rose-600">{mergedFieldErrors.name}</p>
          )}
        </div>

        <div>
          <label
            htmlFor="workload-users"
            className="block text-xs font-semibold uppercase tracking-wide text-slate-600"
          >
            Users
          </label>
          <input
            id="workload-users"
            type="number"
            min={1}
            step={1}
            value={users}
            onChange={(e) => {
              setUsers(e.target.value);
              setFieldErrors((prev) => ({ ...prev, users: "" }));
            }}
            className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm tabular-nums text-slate-900 focus:border-sky-600 focus:outline-none focus:ring-2 focus:ring-sky-100"
          />
          {mergedFieldErrors.users && (
            <p className="mt-1 text-xs text-rose-600">{mergedFieldErrors.users}</p>
          )}
        </div>

        <div>
          <label
            htmlFor="workload-storage"
            className="block text-xs font-semibold uppercase tracking-wide text-slate-600"
          >
            Storage (GB)
          </label>
          <input
            id="workload-storage"
            type="number"
            min={0}
            step="any"
            value={storageGb}
            onChange={(e) => {
              setStorageGb(e.target.value);
              setFieldErrors((prev) => ({ ...prev, storageGb: "" }));
            }}
            className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm tabular-nums text-slate-900 focus:border-sky-600 focus:outline-none focus:ring-2 focus:ring-sky-100"
          />
          {mergedFieldErrors.storageGb && (
            <p className="mt-1 text-xs text-rose-600">
              {mergedFieldErrors.storageGb}
            </p>
          )}
        </div>

        <div>
          <label
            htmlFor="workload-dataout"
            className="block text-xs font-semibold uppercase tracking-wide text-slate-600"
          >
            Data Out / mo (GB)
          </label>
          <input
            id="workload-dataout"
            type="number"
            min={0}
            step="any"
            value={dataOutGb}
            onChange={(e) => {
              setDataOutGb(e.target.value);
              setFieldErrors((prev) => ({ ...prev, dataOutGb: "" }));
            }}
            className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm tabular-nums text-slate-900 focus:border-sky-600 focus:outline-none focus:ring-2 focus:ring-sky-100"
          />
          {mergedFieldErrors.dataOutGb && (
            <p className="mt-1 text-xs text-rose-600">
              {mergedFieldErrors.dataOutGb}
            </p>
          )}
        </div>
      </div>

      {/* 24 hourly req/s grid */}
      <div className="mt-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-600">
              24-Hour Traffic Profile (requests / second)
            </h3>
            <p className="text-xs text-slate-500">
              Peak <span className="font-semibold text-slate-800">{livePeak}</span> req/s
              &middot; Avg <span className="font-semibold text-slate-800">{liveAvg.toFixed(1)}</span> req/s
              &middot; Ratio{" "}
              <span className="font-semibold text-slate-800">
                {liveRatio.toFixed(2)}&times;
              </span>
            </p>
          </div>
          <button
            type="button"
            onClick={fillAllHoursFromFirst}
            className="rounded-md border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-600 hover:bg-slate-50"
          >
            Copy hour 00 to all
          </button>
        </div>

        <div className="mt-3 grid grid-cols-4 gap-2 sm:grid-cols-6 md:grid-cols-8 lg:grid-cols-12">
          {hourlyRps.map((val, h) => {
            const hasErr = Boolean(mergedFieldErrors[`hourlyRps.${h}`]);
            const isPeak = Number(val) === livePeak && livePeak > 0;
            return (
              <label key={h} className="block">
                <span
                  className={`block text-[11px] font-medium ${
                    isPeak ? "text-sky-700" : "text-slate-500"
                  }`}
                >
                  {formatHour(h)}:00
                </span>
                <input
                  type="number"
                  min={0}
                  step="any"
                  aria-label={`Traffic at hour ${formatHour(h)}`}
                  value={val}
                  onChange={(e) => handleHourChange(h, e.target.value)}
                  className={`mt-0.5 w-full rounded-md border px-2 py-1.5 text-xs tabular-nums focus:outline-none focus:ring-2 ${
                    hasErr
                      ? "border-rose-400 bg-rose-50 text-rose-900 focus:ring-rose-200"
                      : isPeak
                      ? "border-sky-300 bg-sky-50/70 text-slate-900 focus:border-sky-600 focus:ring-sky-100"
                      : "border-slate-300 bg-white text-slate-900 focus:border-sky-600 focus:ring-sky-100"
                  }`}
                />
              </label>
            );
          })}
        </div>
        {mergedFieldErrors.hourlyRps && (
          <p className="mt-1.5 text-xs text-rose-600">
            {mergedFieldErrors.hourlyRps}
          </p>
        )}
      </div>

      {/* Compliance flags */}
      <div className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-3">
        <label className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-slate-200 bg-slate-50/70 p-3 transition hover:border-sky-300">
          <input
            type="checkbox"
            checked={needsOsControl}
            onChange={(e) => setNeedsOsControl(e.target.checked)}
            className="mt-0.5 h-4 w-4 rounded border-slate-300 text-sky-700 focus:ring-sky-600"
          />
          <span>
            <span className="block text-sm font-medium text-slate-900">
              Needs OS control
            </span>
            <span className="block text-xs text-slate-500">
              Custom kernel, packages, or root access
            </span>
          </span>
        </label>

        <label className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-slate-200 bg-slate-50/70 p-3 transition hover:border-sky-300">
          <input
            type="checkbox"
            checked={dataMustStayOnCampus}
            onChange={(e) => setDataMustStayOnCampus(e.target.checked)}
            className="mt-0.5 h-4 w-4 rounded border-slate-300 text-sky-700 focus:ring-sky-600"
          />
          <span>
            <span className="block text-sm font-medium text-slate-900">
              Data must stay on campus
            </span>
            <span className="block text-xs text-slate-500">
              Residency or institutional policy constraint
            </span>
          </span>
        </label>

        <label className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-slate-200 bg-slate-50/70 p-3 transition hover:border-sky-300">
          <input
            type="checkbox"
            checked={sharedWithOtherColleges}
            onChange={(e) => setSharedWithOtherColleges(e.target.checked)}
            className="mt-0.5 h-4 w-4 rounded border-slate-300 text-sky-700 focus:ring-sky-600"
          />
          <span>
            <span className="block text-sm font-medium text-slate-900">
              Shared with other colleges
            </span>
            <span className="block text-xs text-slate-500">
              Consortium or multi-campus deployment
            </span>
          </span>
        </label>
      </div>

      {/* Validation / API error banner */}
      {displayedError && (
        <div
          role="alert"
          className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800"
        >
          {displayedError}
        </div>
      )}

      {/* Submit */}
      <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
        <p className="text-xs text-slate-500">
          Submits JSON to <code className="rounded bg-slate-100 px-1 py-0.5">POST /api/estimate</code> and computes all costs server-side.
        </p>
        <button
          type="submit"
          disabled={isSubmitting}
          className="rounded-xl bg-sky-700 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-sky-800 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {isSubmitting ? "Calculating..." : "Analyze Workload"}
        </button>
      </div>
    </form>
  );
}
