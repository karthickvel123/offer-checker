import { authoritativeReplay } from "@/lib/repository";
import { actor, body, failure } from "@/lib/server";
import { runSchema } from "@/lib/contracts";
import { investigate } from "@/lib/investigation";
export async function POST(req: Request) {
  try {
    const merchant = await actor(req);
    const input = runSchema.parse(await body(req));
    const investigation = investigate(
      input.poster,
      input.settings,
      await authoritativeReplay(merchant, input),
    );
    return Response.json({
      cases: investigation.cases,
      investigation,
      analyzedAt: new Date().toISOString(),
    });
  } catch (e) {
    return failure(e);
  }
}
