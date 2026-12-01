import { authoritativeReplay } from "@/lib/repository";
import { actor, body, failure } from "@/lib/server";
import { runSchema } from "@/lib/contracts";
import { plan } from "@/lib/offer-engine";
export async function POST(req: Request) {
  try {
    const merchant = await actor(req);
    const input = runSchema.parse(await body(req));
    return Response.json({
      cases: plan(
        input.poster,
        input.settings,
        await authoritativeReplay(merchant, input),
      ),
      analyzedAt: new Date().toISOString(),
    });
  } catch (e) {
    return failure(e);
  }
}
