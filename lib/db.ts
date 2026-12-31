import { neon, type NeonQueryFunction } from "@neondatabase/serverless";
import { randomUUID } from "node:crypto";
import type { EstimateResponse, SavedScenario, WorkloadInput } from "./types";

/**
 * Thrown when DATABASE_URL is missing in the current environment.
 * API routes catch this and return HTTP 503 with setup instructions.
 */
export class DatabaseNotConfiguredError extends Error {
  constructor() {
    super(
      "Neon Postgres is not configured yet. Add DATABASE_URL to .env.local (or Vercel Environment Variables) and restart/redeploy."
    );
    this.name = "DatabaseNotConfiguredError";
  }
}

export function isDatabaseConfigured(): boolean {
  return Boolean(process.env.DATABASE_URL?.trim());
}

/**
 * Returns a stateless Neon HTTP SQL client.
 * Never caches rows or connections in server memory.
 */
function getSql() {
  const url = process.env.DATABASE_URL?.trim();
  if (!url) {
    throw new DatabaseNotConfiguredError();
  }
  return neon(url);
}

interface ScenarioRow {
  id: string;
  name: string;
  workload: WorkloadInput;
  estimate: EstimateResponse;
  created_at: string | Date;
}

function mapRow(row: ScenarioRow): SavedScenario {
  return {
    id: row.id,
    name: row.name,
    workload: row.workload,
    estimate: row.estimate,
    createdAt:
      row.created_at instanceof Date
        ? row.created_at.toISOString()
        : String(row.created_at),
  };
}

/**
 * Idempotent table creation so a fresh Neon database works on first write.
 * Matches db/schema.sql exactly.
 */
async function ensureSchema(
  sql: NeonQueryFunction<false, false>
): Promise<void> {
  await sql`
    CREATE TABLE IF NOT EXISTS scenarios (
      id UUID PRIMARY KEY,
      name TEXT NOT NULL,
      workload JSONB NOT NULL,
      estimate JSONB NOT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `;
}

export async function listScenarios(): Promise<SavedScenario[]> {
  const sql = getSql();
  await ensureSchema(sql);

  const rows = (await sql`
    SELECT id, name, workload, estimate, created_at
    FROM scenarios
    ORDER BY created_at DESC
    LIMIT 100
  `) as ScenarioRow[];

  return rows.map(mapRow);
}

export async function getScenarioById(
  id: string
): Promise<SavedScenario | null> {
  const sql = getSql();
  await ensureSchema(sql);

  const rows = (await sql`
    SELECT id, name, workload, estimate, created_at
    FROM scenarios
    WHERE id = ${id}
    LIMIT 1
  `) as ScenarioRow[];

  if (rows.length === 0) return null;
  return mapRow(rows[0]);
}

export async function createScenario(
  name: string,
  workload: WorkloadInput,
  estimate: EstimateResponse
): Promise<SavedScenario> {
  const sql = getSql();
  await ensureSchema(sql);

  const id = randomUUID();
  const rows = (await sql`
    INSERT INTO scenarios (id, name, workload, estimate)
    VALUES (${id}, ${name}, ${JSON.stringify(workload)}::jsonb, ${JSON.stringify(estimate)}::jsonb)
    RETURNING id, name, workload, estimate, created_at
  `) as ScenarioRow[];

  return mapRow(rows[0]);
}

export async function deleteScenarioById(id: string): Promise<boolean> {
  const sql = getSql();
  await ensureSchema(sql);

  const rows = (await sql`
    DELETE FROM scenarios
    WHERE id = ${id}
    RETURNING id
  `) as { id: string }[];

  return rows.length > 0;
}
