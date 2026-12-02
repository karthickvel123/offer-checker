# Evidence map

This is a reviewer navigation guide, not an official Razorpay scorecard. Follow a claim to its implementation and checks. Test existence does not prove a real integration was exercised.

| Claim | Implementation | Reproducible evidence | Limits |
|---|---|---|---|
| Exact threshold checks expose an inclusive/exclusive mismatch | [plan and charge](../lib/offer-engine.ts) | [engine tests](../tests/engine.test.ts); `node scripts/evaluate-boundaries.mjs` | Synthetic rule comparison, not captured payments or revenue recovered |
| AI extraction is bounded by typed output and merchant confirmation | [extract endpoint](../app/api/extract/route.ts), [runSchema](../lib/contracts.ts), [creation UI](../app/page.tsx) | [AI confirmation regressions](../tests/regressions.test.ts) | No measured extraction accuracy; client-supplied interpretation is not authenticated model provenance |
| Unsupported conditions cannot be overridden through the AI confirmation path | [runSchema](../lib/contracts.ts) | `Unsupported conditions cannot be overridden by confirmation or clarification` in [regressions](../tests/regressions.test.ts) | Depends on the condition being represented in interpretation; manual entry and omitted fine print remain human-review risks |
| Model has no payment tool or secret access | [extract endpoint](../app/api/extract/route.ts), [server config and provider calls](../lib/server.ts) | Inspect extraction request: image input and schema, no payment tools | Prompt instructions are not proof of injection resistance; [challenge corpus](../evaluation/challenges/source.json) remains unrun against a model |
| Payment evidence is stronger than a successful callback | [verify endpoint](../app/api/verify/route.ts), [assessEvidence](../lib/offer-engine.ts) | [engine tests](../tests/engine.test.ts): failed, authorized, refunded, wrong currency/method/order, partial and unreconciled cases | Provider response fixtures only; real Test Mode validation pending; offer association is not attribution |
| Lost callbacks can be recovered without creating another payment | [reconcile endpoint](../app/api/reconcile/route.ts), [recoverPayment](../lib/recovery.ts) | [recovery regressions](../tests/regressions.test.ts) use injected provider calls | Merchant-triggered recovery; no durable autonomous retry queue |
| Corrected versions reuse all original purchases and reset evidence | [validateReplay](../lib/replay.ts), [authoritativeReplay](../lib/repository.ts), [repair UI](../app/page.tsx) | [replay regressions](../tests/regressions.test.ts): changed, removed, reordered carts and JSON key order | Local replay is a prediction; database-backed ownership checks need real integration exercise |
| Versions and payment evidence have persistence constraints | [repository](../lib/repository.ts), [database schema](../db/postgres.sql) | Inspect merchant/run/version and payment constraints | No live database concurrency proof; no hash-chained or tamper-evident ledger; repeated checkout requests can create separate orders |
| Late verification of an older checkout cannot supersede newer evidence | [latestEvidence](../lib/evidence-selection.ts) | [evidence ordering regressions](../tests/regressions.test.ts) | Selection policy, not a guarantee of exactly-once charging |
| Evaluation distinguishes missing outputs, unsafe approvals and holds | [scorer](../lib/benchmark.ts), [CLI](../scripts/evaluate.mjs), [browser benchmark](../app/components/benchmark.tsx) | [scoring tests](../tests/investigation.test.ts), [challenge scoring tests](../tests/challenges.test.ts) | Scorer tests use fabricated outputs to test accounting; they are not model results |

## Five-minute reviewer route

1. Read the INR 999 example in [README](../README.md).
2. Run `npm test`, then `node scripts/evaluate-boundaries.mjs`. Inspect per-case outcomes and purchase counts, not just a headline score.
3. Inspect the [trust boundaries](ARCHITECTURE.md) and [trade-offs](DECISIONS.md).
4. Inspect [evaluation protocol](../evaluation/README.md). Both image datasets remain unmeasured until actual model outputs are supplied.
5. Follow [DEMO](DEMO.md). Treat sample predictions, local replay, server-validated replay and captured-payment evidence as distinct states.

## Evidence still needed

- Actual model outputs with model/prompt version, latency, errors and all failed cases retained.
- Six permissioned merchant posters, independently labeled and held out from tuning.
- Real Test Mode order/payment validation and lost-callback recovery with the configured database.
- Measured merchant benefit (for example, review time versus a documented manual process). No benefit percentage is currently claimed.
- Live database concurrency, browser workflow and visual checks. CI configuration is present; a passing hosted CI run must be verified separately.

No claims about Razorpay's private repository-scanning algorithm are necessary for these checks.
