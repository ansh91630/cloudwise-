import { NextResponse } from "next/server";

/**
 * Never statically pre-render or cache this route handler.
 * On Vercel, this guarantees every GET /health executes on demand
 * and always returns the live environment values.
 */
export const dynamic = "force-dynamic";
export const revalidate = 0;

/**
 * Response shape required by the hackathon evaluator.
 */
interface HealthResponse {
  roll_no: string;
  problem: number;
  commit: string;
}

/**
 * GET /health
 * Returns the student's roll number, problem number (2), and the first
 * 7 characters of the deployed Git commit SHA supplied by Vercel.
 */
export async function GET(): Promise<NextResponse<HealthResponse>> {
  const rollNo = process.env.ROLL_NO?.trim() || "UNSET";
  const commitSha = process.env.VERCEL_GIT_COMMIT_SHA?.trim() || "local";

  const payload: HealthResponse = {
    roll_no: rollNo,
    problem: 2,
    commit: commitSha.slice(0, 7),
  };

  return NextResponse.json(payload, {
    status: 200,
    headers: {
      "Cache-Control": "no-store, no-cache, must-revalidate",
    },
  });
}
