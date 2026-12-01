import test from "node:test";
import assert from "node:assert/strict";
import { runSchema } from "../lib/contracts.ts";
import { plan, samplePoster, sampleSettings } from "../lib/offer-engine.ts";
import { validateReplay } from "../lib/replay.ts";
import { latestEvidence } from "../lib/evidence-selection.ts";
import { recoverPayment } from "../lib/recovery.ts";
const base = {
  id: "2f8f9530-a108-4c0a-936b-e949774817a0",
  title: "Test",
  poster: samplePoster,
  settings: sampleSettings,
  sourceText: "Flat discount",
  source: "manual" as const,
  version: 1,
  confirmed: true as const,
};
const extraction = {
  sourceText: "Flat discount",
  discount: 20000,
  minimum: 99900,
  inclusive: true,
  paymentMethod: "upi",
  currency: "INR",
  evidence: [],
  questions: [],
  unsupportedTerms: [],
  needsClarification: false,
};
const purchases = plan(base.poster, base.settings).map(
  ({ id, amount, method, reason }) => ({ id, amount, method, reason }),
);
const replay = {
  ...base,
  version: 2,
  parentVersion: 1,
  replay: purchases,
  settings: samplePoster,
};
test("AI runs require typed extraction and explicit clarification", () => {
  assert.equal(runSchema.safeParse({ ...base, source: "ai" }).success, false);
  assert.equal(
    runSchema.safeParse({
      ...base,
      source: "ai",
      interpretation: { needsClarification: false },
    }).success,
    false,
  );
  assert.equal(
    runSchema.safeParse({
      ...base,
      source: "ai",
      interpretation: { ...extraction, needsClarification: true },
    }).success,
    false,
  );
  assert.equal(
    runSchema.safeParse({
      ...base,
      source: "ai",
      interpretation: { ...extraction, questions: ["Which threshold?"] },
    }).success,
    false,
  );
  assert.equal(
    runSchema.safeParse({
      ...base,
      source: "ai",
      interpretation: { ...extraction, minimum: null },
    }).success,
    false,
  );
  assert.equal(
    runSchema.safeParse({
      ...base,
      source: "ai",
      interpretation: { ...extraction, needsClarification: true },
      clarification: "Merchant confirmed an inclusive INR 999 threshold.",
    }).success,
    true,
  );
});
test("Unsupported conditions cannot be overridden by confirmation or clarification", () => {
  for (const interpretation of [
    { ...extraction, unsupportedTerms: ["Discount formula unknown"] },
    { ...extraction, paymentMethod: "unsupported" },
    { ...extraction, currency: "unsupported" },
  ])
    assert.equal(
      runSchema.safeParse({
        ...base,
        source: "ai",
        interpretation,
        clarification: "I confirm all the terms.",
      }).success,
      false,
    );
});
test("Replay requires a nonempty unique list and earlier parent", () => {
  for (const change of [
    { replay: [] },
    { replay: [purchases[0], purchases[0]] },
    { parentVersion: undefined },
    { parentVersion: 2 },
    { replay: undefined },
  ])
    assert.equal(runSchema.safeParse({ ...replay, ...change }).success, false);
});
test("Replay rejects removed, changed, reordered purchases and changed source terms", () => {
  assert.deepEqual(validateReplay(replay, base), purchases);
  for (const change of [
    { replay: purchases.slice(1) },
    { replay: [...purchases].reverse() },
    {
      replay: purchases.map((p, i) => (i ? p : { ...p, amount: p.amount + 1 })),
    },
    { poster: sampleSettings },
    { sourceText: "Changed" },
    { parentVersion: 9 },
  ])
    assert.throws(() => validateReplay({ ...replay, ...change }, base));
});
test("Newer checkout wins regardless of input order or late updates to an older order", () => {
  const old = {
    case_id: "c",
    order_id: "order_old",
    attempt_created_at: "2026-01-01",
    updated_at: "2026-01-05",
    evidence: { verified: false },
  };
  const fresh = {
    ...old,
    order_id: "order_new",
    attempt_created_at: "2026-01-02",
    updated_at: "2026-01-03",
    evidence: { verified: true },
  };
  for (const rows of [
    [old, fresh],
    [fresh, old],
  ])
    assert.equal(latestEvidence(rows).c.verified, true);
});
test("Within an order the newer payment wins over late verification of an older payment", () => {
  const row = {
    case_id: "c",
    order_id: "order_same",
    attempt_created_at: "2026-01-01",
    updated_at: "2026-01-05",
    evidence: { paymentCreatedAt: 10, verified: false },
  };
  assert.equal(
    latestEvidence([
      row,
      {
        ...row,
        updated_at: "2026-01-02",
        evidence: { paymentCreatedAt: 20, verified: true },
      },
    ]).c.verified,
    true,
  );
});
const testCase = plan(samplePoster, sampleSettings)[0];
const context = {
  merchant: "owner",
  orderId: "order_test",
  testCase,
  offerId: "offer_test",
};
const payment = {
  id: "pay_test",
  order_id: "order_test",
  created_at: 1,
  amount: testCase.posterCharge,
  currency: "INR",
  method: "upi",
  status: "captured",
  captured: true,
  amount_refunded: 0,
};
const order = {
  id: "order_test",
  amount: testCase.amount,
  currency: "INR",
  status: "paid",
  amount_paid: payment.amount,
  amount_due: 0,
};
test("Recovery works from persisted context without callback token or signature", async () => {
  const saved: unknown[] = [];
  const result = await recoverPayment("owner", "order_test", {
    load: async () => context,
    fetch: async (path) =>
      path.endsWith("/payments") ? { items: [payment] } : order,
    save: async (_, e) => {
      saved.push(e);
    },
  });
  assert.equal(result.verified, true);
  assert.equal(saved.length, 1);
});
test("Recovery rejects missing or foreign attempts before provider calls", async () => {
  for (const value of [
    undefined,
    { ...context, merchant: "other" },
    { ...context, orderId: "order_other" },
  ]) {
    let calls = 0;
    await assert.rejects(
      recoverPayment("owner", "order_test", {
        load: async () => value,
        fetch: async () => {
          calls++;
        },
        save: async () => {
          calls++;
        },
      }),
    );
    assert.equal(calls, 0);
  }
});
test("Recovery rejects unrelated payments and empty orders without saving evidence", async () => {
  for (const items of [[], [{ ...payment, order_id: "order_other" }]]) {
    let saves = 0;
    await assert.rejects(
      recoverPayment("owner", "order_test", {
        load: async () => context,
        fetch: async (path) => (path.endsWith("/payments") ? { items } : order),
        save: async () => {
          saves++;
        },
      }),
    );
    assert.equal(saves, 0);
  }
});

test("Replay survives PostgreSQL jsonb object key reordering", () => {
  const parent = {...base, poster: Object.fromEntries(Object.entries(base.poster).reverse()) as typeof base.poster};
  assert.deepEqual(validateReplay(replay, parent), purchases);
});
