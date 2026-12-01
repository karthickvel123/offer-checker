import { actor, body, failure } from "@/lib/server";
import { database, saveRun } from "@/lib/repository";
import { runSchema } from "@/lib/contracts";
export async function GET(req: Request) {
  try {
    const merchant = await actor(req),
      sql = database();
    const runs =
      await sql`SELECT snapshot, created_at FROM offer_runs WHERE merchant_id=${merchant} ORDER BY created_at DESC LIMIT 50`;
    const evidence =
      await sql`SELECT e.evidence, e.order_id, e.updated_at, a.created_at AS attempt_created_at, a.run_id, a.version, a.case_id FROM payment_evidence e JOIN checkout_attempts a ON a.order_id=e.order_id WHERE e.merchant_id=${merchant} AND a.merchant_id=${merchant} ORDER BY a.created_at DESC, a.order_id DESC, e.updated_at DESC`;
    const attempts =
      await sql`SELECT order_id, run_id, version, case_id, created_at FROM checkout_attempts WHERE merchant_id=${merchant} ORDER BY created_at DESC, order_id DESC`;
    return Response.json({ runs, evidence, attempts });
  } catch (e) {
    return failure(e);
  }
}
export async function POST(req: Request) {
  try {
    const merchant = await actor(req),
      run = runSchema.parse(await body(req));
    await saveRun(merchant, run);
    return Response.json({ saved: true });
  } catch (e) {
    return failure(e);
  }
}
