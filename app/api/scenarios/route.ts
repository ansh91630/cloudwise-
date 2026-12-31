import { NextResponse } from "next/server";
import { estimateWorkload } from "@/lib/calculations";
import {
  createScenario,
  DatabaseNotConfiguredError,
  listScenarios,
} from "@/lib/db";
import { validateWorkloadInput } from "@/lib/validation";

export const dynamic = "force-dynamic";

/**
 * GET /api/scenarios
 * Lists saved scenarios stored in Neon Postgres, newest first.
 */
export async function GET() {
  try {
    const scenarios = await listScenarios();
    return NextResponse.json(
      { scenarios },
      { status: 200, headers: { "Cache-Control": "no-store" } }
    );
  } catch (err) {
    if (err instanceof DatabaseNotConfiguredError) {
      return NextResponse.json(
        { error: err.message, code: "DB_NOT_CONFIGURED" },
        { status: 503 }
      );
    }
    console.error("GET /api/scenarios failed:", err);
    return NextResponse.json(
      { error: "Failed to load saved scenarios from Neon Postgres." },
      { status: 500 }
    );
  }
}

/**
 * POST /api/scenarios
 * Validates the workload JSON, recomputes the estimate server-side
 * (never trusting client totals), and inserts the scenario into Neon Postgres.
 */
export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Invalid JSON body." },
      { status: 400 }
    );
  }

  const validation = validateWorkloadInput(body);
  if (!validation.ok) {
    return NextResponse.json(
      { error: validation.error, fieldErrors: validation.fieldErrors },
      { status: 400 }
    );
  }

  const scenarioName =
    validation.data.name ||
    `Scenario (${validation.data.users} users, ${new Date().toLocaleDateString("en-IN")})`;

  const workloadWithName = { ...validation.data, name: scenarioName };
  const estimate = estimateWorkload(workloadWithName);

  try {
    const saved = await createScenario(scenarioName, workloadWithName, estimate);
    return NextResponse.json(saved, { status: 201 });
  } catch (err) {
    if (err instanceof DatabaseNotConfiguredError) {
      return NextResponse.json(
        { error: err.message, code: "DB_NOT_CONFIGURED" },
        { status: 503 }
      );
    }
    console.error("POST /api/scenarios failed:", err);
    return NextResponse.json(
      { error: "Failed to save scenario to Neon Postgres." },
      { status: 500 }
    );
  }
}
