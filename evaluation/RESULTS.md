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
