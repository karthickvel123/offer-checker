import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { investigate } from "../lib/investigation.ts";
import { samplePoster, sampleSettings } from "../lib/offer-engine.ts";
import { predictionFromExtraction, scoreBenchmark } from "../lib/benchmark.ts";
test("Investigation isolates inclusive threshold and prioritizes the exact failing boundary", () => {
  const result = investigate(samplePoster, sampleSettings);
  assert.equal(result.verdict, "mismatch");
  assert.equal(result.hypotheses[0].field, "inclusive");
  assert.equal(result.hypotheses[0].remaining, 0);
  assert.equal(result.priority[0].amount, 99900);
  assert.ok(result.proposal?.corrected.every((c) => c.difference === 0));
  assert.deepEqual(
    result.proposal?.corrected.map((c) => c.id),
    result.cases.map((c) => c.id),
  );
});
test("Matching predictions do not claim verified payment success", () => {
  const r = investigate(samplePoster, samplePoster);
  assert.equal(r.verdict, "prediction_match");
  assert.equal(r.proposal, null);
  assert.match(r.summary, /evidence is still required/);
});
test("Multiple changed fields are isolated and invalid intermediate repairs do not crash", () => {
  const r = investigate(
    { ...samplePoster, discount: 500, minimum: 1000 },
    { ...samplePoster, discount: 2000, minimum: 3000 },
  );
  assert.equal(r.hypotheses.find((h) => h.field === "minimum")?.valid, false);
  assert.equal(r.proposal?.corrected.filter((c) => c.difference).length, 0);
});
const extraction = {
  sourceText: "INR 200 off",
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
test("Benchmark decisions come from extraction and checkout settings, never expected labels", () => {
  assert.equal(
    predictionFromExtraction(extraction, sampleSettings).decision,
    "mismatch",
  );
  assert.equal(
    predictionFromExtraction(extraction, samplePoster).decision,
    "match",
  );
  for (const changes of [
    { needsClarification: true },
    { unsupportedTerms: ["tax"] },
    { discount: null },
    { discount: 1000000 },
    { questions: ["Unreadable"] },
  ])
    assert.equal(
      predictionFromExtraction({ ...extraction, ...changes }, samplePoster)
        .decision,
      "clarify",
    );
  assert.throws(() => predictionFromExtraction({}, samplePoster));
});
test("Missing predictions get no credit and unsafe ambiguity approvals are counted", () => {
  const cases = [
    { id: "a", expected: { decision: "mismatch" } },
    { id: "b", expected: { decision: "clarify" } },
    { id: "c", expected: { decision: "match" } },
  ];
  const match = predictionFromExtraction(extraction, samplePoster);
  const r = scoreBenchmark(cases, { a: match, b: match });
  assert.equal(r.total, 3);
  assert.equal(r.completed, 2);
  assert.equal(r.exact, 0);
  assert.equal(r.falsePasses, 2);
  assert.equal(r.unsafeApprovals, 1);
  assert.equal(r.mismatchFalsePasses, 1);
});
test("Published benchmark images match the frozen checksums", () => {
  const manifest = JSON.parse(
    readFileSync(
      new URL("../evaluation/manifest.json", import.meta.url),
      "utf8",
    ),
  );
  for (const item of manifest.cases) {
    const image = readFileSync(
      new URL(`../public/benchmark/${item.id}.png`, import.meta.url),
    );
    assert.equal(createHash("sha256").update(image).digest("hex"), item.sha256);
  }
});
