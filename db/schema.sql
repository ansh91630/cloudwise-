-- CloudWise database schema for Neon Postgres (Serverless).
-- You can run this manually in the Neon SQL Editor, or let lib/db.ts
-- run the same CREATE TABLE IF NOT EXISTS statement automatically.

CREATE TABLE IF NOT EXISTS scenarios (
  id UUID PRIMARY KEY,
  name TEXT NOT NULL,
  workload JSONB NOT NULL,
  estimate JSONB NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_scenarios_created_at
  ON scenarios (created_at DESC);
