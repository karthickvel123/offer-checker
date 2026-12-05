# Delivery status - December 4, 2026

This section supersedes earlier pending-status statements below; those entries preserve the history of narrower checks.

- Direct PostgreSQL inspection confirmed New UPI offer v1 (exclusive minimum) and v2 (inclusive minimum) as separate saved records.
- The verified INR 999.01 card-control payment belongs to v1. No v2 payment evidence was present at the final database inspection.
- For v2, expected UPI charges are INR 998.99, INR 799.00 and INR 799.01 for carts INR 998.99, INR 999.00 and INR 999.01 respectively. These are predictions, not observed charges.
- Desktop Chrome checkout was exercised on December 3: the Razorpay Test Mode banner and QR-only UPI interface were observed. No VPA input or simulation button was available. The diagnostic checkout was exited without completing payment.
- Source review found a UPI method restriction, but no forced QR flow. The account/provider cause is unconfirmed. Support clarification is pending; no support request was sent by the agent.
- UPI verification remains 0 of 3. No live-money, production-readiness, corpus-accuracy or official Razorpay endorsement claim is made.

See [project handoff](../PROJECT_HANDOFF.md) for packaging scope and run instructions.

---

## Checkout correction - December 3, 2026

53 tests and TypeScript checking passed. The local API created an unpaid card-control Test Mode order for INR 999.01 and persisted its checkout attempt. The selected UPI offer is omitted from card-control requests. Neither card capture nor the QR-only UPI flow has been completed; the UPI discount remains unverified. Earlier prediction-only card limitations below describe the earlier version.

# Integration verification - December 3, 2026

- 50 unit/regression tests passed and TypeScript checking passed.
- Razorpay Test Mode authentication succeeded; Neon contains all three application tables.
- The local application API successfully stored a poster, extracted S01 with Gemini, analyzed its threshold mismatch, saved the review, created a Razorpay order for INR 999 with the configured offer, and reloaded the saved review and checkout attempt.
- Gemini requested clarification on S01 during this run. The integration script checked known expected fields and recorded synthetic fixture confirmation; no merchant approval is implied.
- The test order is unpaid. Checkout completion, capture, discount application and server-verified payment evidence are still pending.
- Browser interaction and visual QA remain unverified. Corpus-level AI accuracy remains unmeasured.

The command is `TEST_OFFER_ID=<your-test-offer> node scripts/verify-test-integration.mjs` (use PowerShell environment syntax on Windows). It is restricted to the local mock-auth preview and creates persistent synthetic records plus an unpaid Test Mode order.

---

# Verification record - December 2, 2026

These results apply to the local evidence-map and adversarial-corpus update. They are not a Razorpay evaluation or a live payment validation.

| Check | Observed result |
|---|---|
| `npm test` | 44 passed, 0 failed; includes mocked provider behavior and scorer tests |
| `node node_modules/typescript/bin/tsc --noEmit` | Passed |
| `node scripts/evaluate-boundaries.mjs` | Passed; per-case results available by rerunning |
| `node scripts/evaluate.mjs - evaluation/challenges/manifest.json` | `not_run`; 8 synthetic inputs, 0 merchant inputs |
| Existing 14-image corpus integrity | Passed through the existing checksum test; inputs unchanged |

## Deterministic baseline result

Dataset: `authored-boundary-faults-v1`. Six intentionally authored mismatch pairs and two matching controls.

| Strategy | Mismatches found | False alarms on matching controls | Total checks |
|---|---|---|---|
| One UPI cart INR 100 above both thresholds | 2 / 6 | 0 / 2 | 8 |
| Boundary planner, including card prediction controls | 6 / 6 | 0 / 2 | 38 |

The baseline missed both inclusive/exclusive faults and both changed-minimum faults; it found both changed-discount faults. These results show why this specific boundary strategy is useful on threshold defects. They do not estimate general merchant defect recall, AI extraction quality, payment success, financial savings or review-time savings. The broader planner performs more checks, and card controls are predictions only.

## Still unmeasured

- Extraction accuracy on both `synthetic-v1` and `adversarial-v1`.
- Performance on six pending permissioned merchant posters.
- Real Razorpay Test Mode and PostgreSQL behavior.
- Browser workflow and visual validation of the app.

The new challenge corpus is separate from the browser batch benchmark. No provider calls, database writes or payments were made for this record. The production app was not changed or redeployed by this documentation/evaluation update. Local checks do not assert that GitHub Actions has run successfully.
