export type Rule = {
  discount: number;
  minimum: number;
  inclusive: boolean;
  method: "upi";
  currency: "INR";
};
export type Purchase = {
  id: string;
  amount: number;
  method: "upi" | "card";
  reason: string;
};
export type Case = Purchase & {
  posterCharge: number;
  settingsCharge: number;
  difference: number;
};
export const samplePoster: Rule = {
  discount: 20000,
  minimum: 99900,
  inclusive: true,
  method: "upi",
  currency: "INR",
};
export const sampleSettings: Rule = { ...samplePoster, inclusive: false };
export function validateRule(rule: Rule) {
  if (
    !rule ||
    rule.currency !== "INR" ||
    rule.method !== "upi" ||
    typeof rule.inclusive !== "boolean" ||
    !Number.isSafeInteger(rule.minimum) ||
    !Number.isSafeInteger(rule.discount) ||
    rule.minimum < 100 ||
    rule.minimum > 10000000 ||
    rule.discount <= 0 ||
    rule.discount > rule.minimum
  )
    throw new Error(
      "Use a flat UPI discount above zero, no greater than the minimum purchase, in INR. Minimum must be ₹1–₹1,00,000.",
    );
  return rule;
}
export function paise(value: string): number {
  if (!/^\d+(\.\d{1,2})?$/.test(value.trim()))
    throw new Error("Enter a positive amount with at most two decimal places.");
  const [whole, fraction = ""] = value.trim().split(".");
  const amount = Number(whole) * 100 + Number(fraction.padEnd(2, "0"));
  if (!Number.isSafeInteger(amount)) throw new Error("Amount is too large.");
  return amount;
}
export const money = (value: number) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    minimumFractionDigits: 2,
  }).format(value / 100);
export function charge(rule: Rule, purchase: Purchase): number {
  validateRule(rule);
  if (!Number.isSafeInteger(purchase.amount) || purchase.amount < 0)
    throw new Error("Invalid purchase amount.");
  const eligible =
    purchase.method === rule.method &&
    (rule.inclusive
      ? purchase.amount >= rule.minimum
      : purchase.amount > rule.minimum);
  return (
    purchase.amount - (eligible ? Math.min(rule.discount, purchase.amount) : 0)
  );
}
export function plan(
  poster: Rule,
  settings: Rule,
  replay?: Purchase[],
): Case[] {
  validateRule(poster);
  validateRule(settings);
  const amounts = [
    ...new Set([
      poster.minimum - 1,
      poster.minimum,
      poster.minimum + 1,
      settings.minimum - 1,
      settings.minimum,
      settings.minimum + 1,
    ]),
  ]
    .filter((n) => n >= 100)
    .sort((a, b) => a - b);
  const purchases: Purchase[] = replay ?? [
    ...amounts.map((amount) => ({
      id: `upi-${amount}`,
      amount,
      method: "upi" as const,
      reason:
        amount === poster.minimum
          ? "Exact advertised threshold"
          : amount === settings.minimum
            ? "Exact configured threshold"
            : "Boundary control",
    })),
    {
      id: `card-${Math.max(poster.minimum, settings.minimum) + 1}`,
      amount: Math.max(poster.minimum, settings.minimum) + 1,
      method: "card",
      reason: "Ineligible payment-method control",
    },
  ];
  return purchases.map((p) => {
    const posterCharge = charge(poster, p),
      settingsCharge = charge(settings, p);
    return {
      ...p,
      posterCharge,
      settingsCharge,
      difference: settingsCharge - posterCharge,
    };
  });
}
export type Payment = {
  id: string;
  order_id: string;
  created_at?: number;
  amount: number;
  currency: string;
  method: string;
  status: string;
  captured: boolean;
  amount_refunded: number;
};
export type Order = {
  id: string;
  amount: number;
  currency: string;
  status: string;
  amount_paid: number;
  amount_due: number;
  offer_id?: string | null;
  partial_payment?: boolean;
};
export function assessEvidence(p: Payment, o: Order, c: Case, offerId: string) {
  const linkage = p.order_id === o.id && o.amount === c.amount;
  const currency = p.currency === "INR" && o.currency === "INR";
  const method = p.method === c.method;
  const captured = p.captured === true && p.status === "captured";
  const adjusted = p.amount_refunded !== 0 || o.partial_payment === true;
  const reconciled =
    Number.isSafeInteger(p.amount) &&
    p.amount >= 0 &&
    Number.isSafeInteger(o.amount_paid) &&
    o.amount_paid === p.amount &&
    o.amount_due === 0 &&
    o.status === "paid";
  const verified =
    linkage && currency && method && captured && !adjusted && reconciled;
  return {
    paymentId: p.id,
    paymentCreatedAt: p.created_at ?? 0,
    orderId: o.id,
    checkedAt: new Date().toISOString(),
    captured,
    linkage,
    currency,
    method,
    reconciled,
    adjusted,
    verified,
    observedCharge: verified ? p.amount : null,
    posterAgreement: verified ? p.amount === c.posterCharge : null,
    settingsAgreement: verified ? p.amount === c.settingsCharge : null,
    offerAssociation: o.offer_id === offerId,
    attribution: "unresolved" as const,
    status: verified ? "verified" : "needs_review",
    explanation: verified
      ? "Captured amount verified. Offer association is recorded separately; causation remains unresolved."
      : "No verified charge: capture, linkage, currency, method, or reconciliation checks need review.",
  };
}
