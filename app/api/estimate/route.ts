import { NextResponse } from "next/server";
import { estimateWorkload } from "@/lib/calculations";
import { validateWorkloadInput } from "@/lib/validation";

export const dynamic = "force-dynamic";

/**
 * POST /api/estimate
 * Accepts a workload JSON body, validates every field, and returns the full
 * cost breakdown, elasticity simulation, recommendation, and break-even data.
 * Returns HTTP 400 with clear messages on malformed or invalid input.
 */
export async function POST(request: Request) {
  let body: unknown;

  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      {
        error: "Invalid JSON body. Please send valid JSON representing the workload.",
        fieldErrors: { body: "Malformed JSON." },
      },
      { status: 400 }
    );
  }

  const validation = validateWorkloadInput(body);
  if (!validation.ok) {
    return NextResponse.json(
      {
        error: validation.error,
        fieldErrors: validation.fieldErrors,
      },
      { status: 400 }
    );
  }

  const estimate = estimateWorkload(validation.data);
  return NextResponse.json(estimate, {
    status: 200,
    headers: {
      "Cache-Control": "no-store",
    },
  });
}
