import test from "node:test";
import assert from "node:assert/strict";
import { checkoutOffer, checkoutDisplay } from "../lib/checkout-policy.ts";
import { assessEvidence, plan, samplePoster, sampleSettings } from "../lib/offer-engine.ts";

test("card controls cannot attach the UPI offer; UPI requires one", () => {
  assert.deepEqual(checkoutOffer("card", "offer_Test"), { offerId: "", orderOptions: {} });
  assert.deepEqual(checkoutOffer("upi", "offer_Test").orderOptions, { offers: ["offer_Test"] });
  assert.throws(() => checkoutOffer("upi"));
  assert.throws(() => checkoutOffer("wallet", "offer_Test"));
});
test("Checkout shows only the payment method selected by the server plan", () => {
  for (const method of ["upi", "card"] as const) {
    const config = checkoutDisplay(method).display;
    assert.deepEqual(config.blocks.planned.instruments, [{ method }]);
    assert.equal(config.preferences.show_default_blocks, false);
  }
});
test("a captured card control never verifies the UPI case", () => {
  const cases = plan(samplePoster, sampleSettings);
  const c = cases.find(c => c.method === "card")!;
  const payment = { id: "pay_Test", order_id: "order_Test", amount: c.amount, currency: "INR", method: "card", status: "captured", captured: true, amount_refunded: 0 };
  const order = { id: "order_Test", amount: c.amount, currency: "INR", status: "paid", amount_paid: c.amount, amount_due: 0 };
  assert.equal(assessEvidence(payment, order, c, "").verified, true);
  assert.equal(assessEvidence(payment, order, c, "").offerAssociation, false);
  assert.equal(assessEvidence(payment, order, { ...c, method: "upi" }, "offer_Test").verified, false);
});
