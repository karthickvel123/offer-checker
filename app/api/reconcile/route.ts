import { actor, body, failure, razorpay, ApiError } from "@/lib/server";
import { database } from "@/lib/repository";
import { recoverPayment } from "@/lib/recovery";
import { z } from "zod";
export async function POST(req: Request) {
  try {
    const merchant = await actor(req);
    const { orderId } = z
      .object({ orderId: z.string().regex(/^order_[A-Za-z0-9]+$/) })
      .strict()
      .parse(await body(req));
    const sql = database();
    const result = await recoverPayment(merchant, orderId, {
      load: async () => {
        const rows =
          await sql`SELECT context FROM checkout_attempts WHERE merchant_id=${merchant} AND order_id=${orderId}`;
        if (!rows.length)
          throw new ApiError(404, "Checkout attempt not found.");
        return rows[0].context;
      },
      fetch: razorpay,
      save: async (payment, evidence) => {
        await sql`INSERT INTO payment_evidence(merchant_id,payment_id,order_id,evidence) VALUES(${merchant},${payment.id},${orderId},${JSON.stringify(evidence)}::jsonb) ON CONFLICT(payment_id) DO UPDATE SET evidence=EXCLUDED.evidence,updated_at=now() WHERE payment_evidence.merchant_id=EXCLUDED.merchant_id AND payment_evidence.order_id=EXCLUDED.order_id`;
      },
    });
    return Response.json(result);
  } catch (error) {
    if (
      error instanceof Error &&
      !(error instanceof ApiError) &&
      error.name !== "ZodError"
    )
      return failure(
        new ApiError(
          409,
          "Payment recovery is incomplete. Reload saved runs and retry after checkout completes.",
        ),
      );
    return failure(error);
  }
}
