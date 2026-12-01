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
