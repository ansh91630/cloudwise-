import { RATES } from "@/config/rates";
import type { ValidationResult, WorkloadInput } from "./types";

const MAX_USERS = 1_000_000;
const MAX_RPS = 1_000_000;
const MAX_GB = 10_000_000;

/**
 * Validates and normalizes untrusted JSON input into a typed WorkloadInput.
 * Used on BOTH the client form and POST /api/estimate (and POST /api/scenarios)
 * so rules never drift out of sync.
 */
export function validateWorkloadInput(raw: unknown): ValidationResult {
  const fieldErrors: Record<string, string> = {};

  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    return {
      ok: false,
      error: "Request body must be a JSON object describing the workload.",
      fieldErrors: { body: "Expected a JSON object." },
    };
  }

  const input = raw as Record<string, unknown>;

  // Optional scenario name
  let name: string | undefined;
  if (input.name !== undefined && input.name !== null && input.name !== "") {
    if (typeof input.name !== "string") {
      fieldErrors.name = "Scenario name must be text.";
    } else {
      const trimmed = input.name.trim();
      if (trimmed.length > 80) {
        fieldErrors.name = "Scenario name must be 80 characters or fewer.";
      } else if (trimmed.length > 0) {
        name = trimmed;
      }
    }
  }

  // Users: positive whole number
  const users = Number(input.users);
  if (
    input.users === undefined ||
    input.users === "" ||
    !Number.isFinite(users) ||
    !Number.isInteger(users) ||
    users < 1 ||
    users > MAX_USERS
  ) {
    fieldErrors.users = `Enter a whole number of users between 1 and ${MAX_USERS.toLocaleString("en-IN")}.`;
  }

  // Hourly traffic: array of exactly 24 non-negative numbers
  let hourlyRps: number[] = [];
  if (!Array.isArray(input.hourlyRps)) {
    fieldErrors.hourlyRps = `hourlyRps must be an array of ${RATES.hoursPerDay} numbers.`;
  } else if (input.hourlyRps.length !== RATES.hoursPerDay) {
    fieldErrors.hourlyRps = `Provide exactly ${RATES.hoursPerDay} hourly traffic values (got ${input.hourlyRps.length}).`;
  } else {
    const parsed: number[] = [];
    for (let h = 0; h < RATES.hoursPerDay; h++) {
      const rawVal = input.hourlyRps[h];
      const val = Number(rawVal);
      if (
        rawVal === "" ||
        rawVal === null ||
        rawVal === undefined ||
        typeof rawVal === "boolean" ||
        !Number.isFinite(val) ||
        val < 0 ||
        val > MAX_RPS
      ) {
        fieldErrors[`hourlyRps.${h}`] =
          `Hour ${String(h).padStart(2, "0")} must be a number between 0 and ${MAX_RPS.toLocaleString("en-IN")}.`;
        if (!fieldErrors.hourlyRps) {
          fieldErrors.hourlyRps = `Hour ${String(h).padStart(2, "0")} has an invalid traffic value (must be 0 or higher).`;
        }
      } else {
        parsed.push(val);
      }
    }
    hourlyRps = parsed;
  }

  // Storage GB: non-negative finite number
  const storageGb = Number(input.storageGb);
  if (
    input.storageGb === undefined ||
    input.storageGb === "" ||
    typeof input.storageGb === "boolean" ||
    !Number.isFinite(storageGb) ||
    storageGb < 0 ||
    storageGb > MAX_GB
  ) {
    fieldErrors.storageGb = "Storage must be a number of 0 GB or higher.";
  }

  // Data out GB: non-negative finite number
  const dataOutGb = Number(input.dataOutGb);
  if (
    input.dataOutGb === undefined ||
    input.dataOutGb === "" ||
    typeof input.dataOutGb === "boolean" ||
    !Number.isFinite(dataOutGb) ||
    dataOutGb < 0 ||
    dataOutGb > MAX_GB
  ) {
    fieldErrors.dataOutGb = "Data out must be a number of 0 GB or higher.";
  }

  // Boolean compliance flags
  if (typeof input.needsOsControl !== "boolean") {
    fieldErrors.needsOsControl = "needsOsControl must be true or false.";
  }
  if (typeof input.dataMustStayOnCampus !== "boolean") {
    fieldErrors.dataMustStayOnCampus =
      "dataMustStayOnCampus must be true or false.";
  }
  if (typeof input.sharedWithOtherColleges !== "boolean") {
    fieldErrors.sharedWithOtherColleges =
      "sharedWithOtherColleges must be true or false.";
  }

  const errorMessages = Object.values(fieldErrors);
  if (errorMessages.length > 0) {
    return {
      ok: false,
      error: errorMessages[0],
      fieldErrors,
    };
  }

  const data: WorkloadInput = {
    ...(name ? { name } : {}),
    users,
    hourlyRps,
    storageGb,
    dataOutGb,
    needsOsControl: input.needsOsControl as boolean,
    dataMustStayOnCampus: input.dataMustStayOnCampus as boolean,
    sharedWithOtherColleges: input.sharedWithOtherColleges as boolean,
  };

  return { ok: true, data };
}

/**
 * Validates whether a string is a canonical UUID (used by /api/scenarios/[id]).
 */
export function isValidUuid(id: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
    id
  );
}
