import {
  actor,
  body,
  config,
  failure,
  ApiError,
  razorpay,
  sign,
} from "@/lib/server";
import { database, saveRun, authoritativeReplay } from "@/lib/repository";
import { runSchema } from "@/lib/contracts";
import { plan } from "@/lib/offer-engine";
import { z } from "zod";
import { checkoutOffer } from "@/lib/checkout-policy";
const schema = z
  .object({
    run: runSchema,
    caseId: z.string().max(100),
    offerId: z.string().regex(/^offer_[A-Za-z0-9]+$/).optional(),
  })
  .strict();
export async function POST(req: Request) {
  try {
    const merchant = await actor(req),
      input = schema.parse(await body(req));
    const testCase = plan(
      input.run.poster,
      input.run.settings,
      await authoritativeReplay(merchant, input.run),
    ).find((c) => c.id === input.caseId);
    if (!testCase)
      throw new ApiError(
        400,
        "Choose a purchase from the server-generated test plan.",
      );
    if (testCase.method === "upi" && !input.offerId)
      throw new ApiError(400, "A UPI check requires a Test Mode offer ID.");
    const policy = checkoutOffer(testCase.method, input.offerId);
    const sql = database();
    sign({ preflight: true });
    await saveRun(merchant, input.run);
    const order = await razorpay("orders", {
      amount: testCase.amount,
      currency: "INR",
      partial_payment: false,
      ...policy.orderOptions,
      receipt: `oc_${crypto.randomUUID().replaceAll("-", "")}`,
      notes: {
        run_id: input.run.id,
        version: String(input.run.version),
        case_id: testCase.id,
      },
    });
    if (
      !/^order_[A-Za-z0-9]+$/.test(order.id ?? "") ||
      order.amount !== testCase.amount ||
      order.currency !== "INR"
    ) {
      throw new ApiError(
        502,
        "Razorpay returned an unexpected order. Review the Dashboard before retrying.",
      );
    }
    const context = {
      merchant,
      orderId: order.id,
      testCase,
      offerId: policy.offerId,
      runId: input.run.id,
      version: input.run.version,
      expires: Date.now() + 24 * 60 * 60 * 1000,
    };
    await sql`INSERT INTO checkout_attempts(merchant_id,order_id,run_id,version,case_id,context) VALUES(${merchant},${order.id},${input.run.id},${input.run.version},${testCase.id},${JSON.stringify(context)}::jsonb)`;
    return Response.json({
      orderId: order.id,
      amount: testCase.amount,
      currency: "INR",
      key: config("RAZORPAY_KEY_ID"),
      token: sign(context),
    });
  } catch (e) {
    return failure(e);
  }
}
