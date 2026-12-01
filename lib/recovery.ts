import {
  assessEvidence,
  type Case,
  type Payment,
  type Order,
} from "./offer-engine.ts";
export type Attempt = {
  merchant: string;
  orderId: string;
  testCase: Case;
  offerId: string;
};
export async function recoverPayment(
  merchant: string,
  orderId: string,
  dependencies: {
    load: (merchant: string, orderId: string) => Promise<Attempt | undefined>;
    fetch: (path: string) => Promise<any>;
    save: (
      payment: Payment,
      evidence: ReturnType<typeof assessEvidence>,
    ) => Promise<void>;
  },
) {
  const context = await dependencies.load(merchant, orderId);
  if (!context || context.merchant !== merchant || context.orderId !== orderId)
    throw new Error("Checkout attempt not found for this merchant.");
  const [order, collection]: [
    Order,
    { items: (Payment & { created_at: number })[] },
  ] = await Promise.all([
    dependencies.fetch(`orders/${orderId}`),
    dependencies.fetch(`orders/${orderId}/payments`),
  ]);
  if (order.id !== orderId || !Array.isArray(collection.items))
    throw new Error("Unexpected provider response.");
  const payments = collection.items;
  if (
    payments.some(
      (p) => p.order_id !== orderId || !/^pay_[A-Za-z0-9]+$/.test(p.id),
    )
  )
    throw new Error("Payment linkage mismatch.");
  payments.sort(
    (a, b) => b.created_at - a.created_at || b.id.localeCompare(a.id),
  );
  if (!payments.length)
    throw new Error("No payment found yet. Retry after completing checkout.");
  let latest;
  for (const payment of payments) {
    const evidence = assessEvidence(
      payment,
      order,
      context.testCase,
      context.offerId,
    );
    await dependencies.save(payment, evidence);
    latest ??= evidence;
  }
  return latest!;
}
