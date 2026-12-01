import { actor, body, failure } from "@/lib/server";
import { runSchema } from "@/lib/contracts";
import { plan } from "@/lib/offer-engine";
export async function POST(req: Request) {
  try {
    await actor(req);
    const input = runSchema.parse(await body(req));
    return Response.json({
      cases: plan(input.poster, input.settings, input.replay),
      analyzedAt: new Date().toISOString(),
    });
  } catch (e) {
    return failure(e);
  }
}
