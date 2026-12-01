import { runSchema, type RunInput } from "./contracts";
import { validateReplay } from "./replay";
import { neon } from "@neondatabase/serverless";
import { config, ApiError } from "./server";
export function database() {
  const url = config("DATABASE_URL");
  if (!url)
    throw new ApiError(
      503,
      "Configure PostgreSQL and apply db/postgres.sql to save evidence and enable checkout.",
    );
  return neon(url);
}
export async function saveRun(merchant: string, run: RunInput) {
  await authoritativeReplay(merchant, run);
  const sql = database();
  await sql`INSERT INTO offer_runs (merchant_id,id,version,snapshot) VALUES (${merchant},${run.id},${run.version},${JSON.stringify(run)}::jsonb) ON CONFLICT DO NOTHING`;
  const rows =
    await sql`SELECT snapshot FROM offer_runs WHERE merchant_id=${merchant} AND id=${run.id} AND version=${run.version}`;
  // PostgreSQL jsonb equality ignores key order but preserves nested values.
  const same =
    await sql`SELECT 1 FROM offer_runs WHERE merchant_id=${merchant} AND id=${run.id} AND version=${run.version} AND snapshot=${JSON.stringify(run)}::jsonb`;
  if (!rows.length || !same.length)
    throw new ApiError(
      409,
      "This version already exists with different terms. Create a new run.",
    );
}

export async function authoritativeReplay(merchant: string, run: RunInput) {
  if (!run.replay) return undefined;
  const sql = database();
  const rows =
    await sql`SELECT snapshot FROM offer_runs WHERE merchant_id=${merchant} AND id=${run.id} AND version=${run.parentVersion}`;
  if (!rows.length)
    throw new ApiError(
      409,
      "Save the original version before replaying it on the server.",
    );
  try {
    return validateReplay(run, runSchema.parse(rows[0].snapshot));
  } catch (error) {
    throw new ApiError(
      400,
      error instanceof Error ? error.message : "Invalid replay.",
    );
  }
}
