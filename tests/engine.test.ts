import test from "node:test";
import assert from "node:assert/strict";
// @ts-ignore Node runs these TypeScript files directly without a bundler.
import {
  plan,
  charge,
  paise,
  validateRule,
  assessEvidence,
  samplePoster,
  sampleSettings,
} from "../lib/offer-engine.ts";
const cases = plan(samplePoster, sampleSettings);
test("exact threshold exposes the ₹200 discrepancy", () => {
  const c = cases.find((c) => c.amount === 99900 && c.method === "upi")!;
  assert.equal(c.posterCharge, 79900);
  assert.equal(c.settingsCharge, 99900);
  assert.equal(c.difference, 20000);
});
test("one paise below is ineligible on both sides", () => {
  const c = cases.find((c) => c.amount === 99899)!;
  assert.equal(c.posterCharge, 99899);
  assert.equal(c.settingsCharge, 99899);
});
test("one paise above qualifies on both sides", () => {
  const c = cases.find((c) => c.amount === 99901 && c.method === "upi")!;
  assert.equal(c.posterCharge, 79901);
  assert.equal(c.settingsCharge, 79901);
});
test("ineligible payment method gets no discount", () => {
  const c = cases.find((c) => c.method === "card")!;
  assert.equal(c.posterCharge, c.amount);
  assert.equal(c.settingsCharge, c.amount);
});
test("planning is deterministic and does not mutate rules", () => {
  const original = JSON.stringify(samplePoster);
  assert.deepEqual(plan(samplePoster, sampleSettings), cases);
  assert.equal(JSON.stringify(samplePoster), original);
});
test("different thresholds include both boundary sets", () => {
  const rows = plan(samplePoster, { ...sampleSettings, minimum: 120000 });
  for (const amount of [99899, 99900, 99901, 119999, 120000, 120001])
    assert.ok(rows.some((r) => r.amount === amount && r.method === "upi"));
});
test("replay retains exact purchases and corrects all differences", () => {
  const rows = plan(samplePoster, samplePoster, cases);
  assert.deepEqual(
    rows.map((r) => [r.id, r.amount, r.method]),
    cases.map((r) => [r.id, r.amount, r.method]),
  );
  assert.equal(rows.filter((r) => r.difference).length, 0);
  assert.equal(cases.filter((r) => r.difference).length, 1);
});
test("money conversion never rounds an extra decimal", () => {
  assert.equal(paise("999.01"), 99901);
  assert.equal(paise("0.10"), 10);
  assert.equal(paise("12.3"), 1230);
  for (const value of ["1.001", "-2", "NaN", "1e4", "Infinity", "abc", ""])
    assert.throws(() => paise(value));
});
test("invalid rules fail closed", () => {
  for (const value of [-1, NaN, Infinity, 1.5, 10000001])
    assert.throws(() => validateRule({ ...samplePoster, discount: value }));
  assert.throws(() => validateRule({ ...samplePoster, discount: 100000 }));
  assert.throws(() =>
    validateRule({ ...samplePoster, currency: "USD" as never }),
  );
});
test("charges remain nonnegative integer paise across supported range", () => {
  for (let n = 100; n <= 200000; n += 137) {
    const amount = charge(samplePoster, {
      id: "property",
      amount: n,
      method: "upi",
      reason: "test",
    });
    assert.ok(Number.isSafeInteger(amount));
    assert.ok(amount >= 0 && amount <= n);
  }
});
const c = cases.find((c) => c.amount === 99900 && c.method === "upi")!;
const payment = {
  id: "pay_test",
  order_id: "order_test",
  amount: 79900,
  currency: "INR",
  method: "upi",
  status: "captured",
  captured: true,
  amount_refunded: 0,
};
const order = {
  id: "order_test",
  amount: 99900,
  currency: "INR",
  status: "paid",
  amount_paid: 79900,
  amount_due: 0,
  offer_id: "offer_test",
  partial_payment: false,
};
test("captured evidence can agree while attribution remains unresolved", () => {
  const e = assessEvidence(payment, order, c, "offer_test");
  assert.equal(e.verified, true);
  assert.equal(e.posterAgreement, true);
  assert.equal(e.settingsAgreement, false);
  assert.equal(e.offerAssociation, true);
  assert.equal(e.attribution, "unresolved");
});
for (const [name, patch] of Object.entries({
  authorized: { captured: false, status: "authorized" },
  failed: { captured: false, status: "failed" },
  wrongOrder: { order_id: "order_other" },
  wrongCurrency: { currency: "USD" },
  wrongMethod: { method: "card" },
  refunded: { amount_refunded: 1 },
  missingRefundState: { amount_refunded: undefined },
  fractionalCharge: { amount: 79900.5 },
}))
  test(`${name} never produces a verified charge`, () => {
    const e = assessEvidence(
      { ...payment, ...patch } as typeof payment,
      order,
      c,
      "offer_test",
    );
    assert.equal(e.verified, false);
    assert.equal(e.observedCharge, null);
    assert.equal(e.posterAgreement, null);
  });
for (const [name, patch] of Object.entries({
  partial: { partial_payment: true },
  unpaid: { status: "attempted" },
  outstanding: { amount_due: 1 },
  unreconciled: { amount_paid: 80000 },
  wrongCartAmount: { amount: 100000 },
}))
  test(`${name} order requires review`, () => {
    assert.equal(
      assessEvidence(payment, { ...order, ...patch }, c, "offer_test").verified,
      false,
    );
  });
test("missing offer association does not fabricate attribution", () => {
  const e = assessEvidence(
    payment,
    { ...order, offer_id: null },
    c,
    "offer_test",
  );
  assert.equal(e.verified, true);
  assert.equal(e.offerAssociation, false);
  assert.equal(e.attribution, "unresolved");
});
