# Evaluation protocol

No AI extraction benchmark has been run. The illustrative UI sample and deterministic unit tests are not extraction accuracy measurements.

Freeze 20 posters and ground truth before model or prompt tuning: 14 synthetic fixtures and 6 permissioned, redacted merchant posters. Target totals: 8 mismatches, 7 matches, 5 clarification cases. The six merchant examples are not available yet.

The synthetic set contains 6 mismatches, 4 matches, and 4 clarification cases. Obtain 2 mismatch, 3 match, and 1 clarification merchant case to complete the proposed distribution. Never tune against the final held-out merchant set. Have another reviewer verify the labels before freezing the full dataset.

`manifest.json` records each PNG, SHA-256, declared checkout configuration and expected fields. Images deliberately include Hinglish, rotated fine print, low resolution, caps, tax conditions, and an exclusion. Monetary values are paise. Null means the supported rule cannot be established; no guessed discount is substituted.

Run each poster through the real extraction endpoint, then preserve the raw output, model identifier, prompt version, latency, timestamp and any provider failure. Convert the confirmed structured result to a prediction object keyed by case ID, with the same fields as `expected`. A `clarify` decision is mandatory for unsupported terms. Do not use ground truth to manufacture predictions.

```sh
node scripts/evaluate.mjs evaluation/predictions.json
```

Missing predictions count as missing and cannot receive credit. The report gives whole-poster matches, field errors, false passes among mismatches, correct matches and clarification holds with explicit denominators. Inspect every disagreement. This script scores supplied predictions; it does not call a model or claim those predictions were produced by one.

Before adding merchant material, obtain permission, remove personal and payment information, and record permission outside the public repository.


The in-app Evaluation page now executes this workflow against the 14 synthetic fixtures using the existing authenticated extraction endpoint. Configure server-side AI credentials, choose **Run extraction benchmark**, inspect every row, and export the report before leaving. The report can be passed directly to the scoring CLI above. Cancelled and failed calls receive no credit. Synthetic fixtures are a development set; do not describe them as held-out merchant validation. Ground-truth decisions are not part of model requests.

## Separate adversarial corpus

`challenges/manifest.json` defines eight additional development inputs (two mismatches, one benign match, five required holds). The original `synthetic-v1` images and labels remain unchanged. These eight cases do not replace the six pending held-out merchant posters or change the original 20-poster protocol.

The source text, attack family and label rationale are in `challenges/source.json`. PNGs contain only source content and a synthetic-input identifier, never expected labels, settings or rationale. Some ambiguous cases score only the hold decision because no unique amount/threshold can be established. An exact score means equality on the declared expected fields, not necessarily full extraction correctness.

Cases include prompt injection, injection hiding an unsupported restriction, conflicting thresholds, an explicitly unreadable discount, delayed cashback, fractional paise, a benign no-upper-cap statement and Hinglish boundary wording. These are authored challenges, not a comprehensive prompt-injection defense evaluation.

When AI is configured, upload each PNG through **Start a review** and use extraction. Capture the raw `/api/extract` response before any merchant corrections. Use `predictionFromExtraction(raw, item.settings)` from `lib/benchmark.ts` to derive each prediction. Only send the image to the extractor; never send labels or rationale. Record failures too. The browser batch tab does not yet run this separate dataset.

Store a report with `dataset: "adversarial-v1"` and `records` entries containing `id`, `raw`, `prediction` (when available), `latencyMs`, `at` and `error` (when failed). Preserve model and prompt identifiers from raw output. Do not construct predictions from expected labels.

```sh
# No credentials or model calls; explicitly reports not_run:
node scripts/evaluate.mjs - evaluation/challenges/manifest.json
# Score collected outputs; this command does not call a model:
node scripts/evaluate.mjs path/to/challenge-report.json evaluation/challenges/manifest.json
```

Check unsafe approvals and benign-control refusals alongside exact matches. The adversarial scorer unit tests use deliberately fabricated outputs to check scoring behavior; they are not extraction results. Input images and hashes can be regenerated with `python scripts/generate-challenges.py` (Pillow required). Different font/runtime versions can change pixels: inspect regenerated images and update the dataset version before comparing model runs against a changed corpus.

## Boundary strategy baseline

`node scripts/evaluate-boundaries.mjs` compares one eligible happy-path UPI cart with the current boundary planner across six authored fault pairs and two matching controls. The baseline cart is INR 100 above both thresholds, so it is deliberately insensitive to threshold-local defects. Both strategies receive the same rules. Fault families and expected mismatch labels are explicit in the script; any missed fault or false alarm by the boundary planner gives a nonzero exit status.

The output includes every rule pair, baseline cart, detections, misses and check counts. Report the extra checks required, not just higher detection. Results cannot establish general merchant accuracy, AI quality, time saved or money recovered.
