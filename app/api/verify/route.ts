import {
  actor,
  body,
  config,
  failure,
  ApiError,
  razorpay,
  unsign,
} from "@/lib/server";
import { database } from "@/lib/repository";
import { assessEvidence, type Case } from "@/lib/offer-engine";
import { createHmac, timingSafeEqual } from "node:crypto";
import { z } from "zod";
const schema = z
  .object({
    token: z.string().max(20000),
    razorpay_payment_id: z.string().regex(/^pay_[A-Za-z0-9]+$/),
    razorpay_order_id: z.string().regex(/^order_[A-Za-z0-9]+$/),
    razorpay_signature: z.string().regex(/^[a-f0-9]{64}$/),
  })
  .strict();
export async function POST(req: Request) {
  try {
    const merchant = await actor(req),
      input = schema.parse(await body(req)),
      context = unsign(input.token);
    if (
      context.merchant !== merchant ||
      context.orderId !== input.razorpay_order_id
    )
      throw new ApiError(
        403,
        "Checkout does not belong to this merchant or order.",
      );
    const sql = database();
    const attempts =
      await sql`SELECT context FROM checkout_attempts WHERE merchant_id=${merchant} AND order_id=${context.orderId}`;
    if (!attempts.length)
      throw new ApiError(404, "Checkout attempt not found.");
    const expected = createHmac("sha256", config("RAZORPAY_KEY_SECRET"))
      .update(`${context.orderId}|${input.razorpay_payment_id}`)
      .digest("hex");
    if (
      !timingSafeEqual(
        Buffer.from(expected),
        Buffer.from(input.razorpay_signature),
      )
    )
      throw new ApiError(403, "Payment signature verification failed.");
    const [payment, order] = await Promise.all([
      razorpay(`payments/${input.razorpay_payment_id}`),
      razorpay(`orders/${context.orderId}`),
    ]);
    if (
      payment.id !== input.razorpay_payment_id ||
      order.id !== context.orderId
    ) {
      throw new ApiError(
        502,
        "Fetched payment or order identity did not match the checkout attempt.",
      );
    }
    const evidence = assessEvidence(
      payment,
      order,
      context.testCase as Case,
      context.offerId,
    );
    await sql`INSERT INTO payment_evidence(merchant_id,payment_id,order_id,evidence) VALUES(${merchant},${payment.id},${context.orderId},${JSON.stringify(evidence)}::jsonb) ON CONFLICT(payment_id) DO UPDATE SET evidence=EXCLUDED.evidence,updated_at=now() WHERE payment_evidence.merchant_id=EXCLUDED.merchant_id AND payment_evidence.order_id=EXCLUDED.order_id`;
    return Response.json(evidence);
  } catch (e) {
    return failure(e);
  }
}
