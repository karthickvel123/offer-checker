# AI Offer Checker

**Will checkout honor the advertised discount?**

Public website: https://offer-checker.karthivel875.workers.dev

Visitors can explore local examples and rule comparisons. Google sign-in restricts saved reviews, AI extraction, uploads and test payments to the configured owner. See [Cloudflare setup](docs/CLOUDFLARE.md).

A merchant uploads an English or Hinglish offer poster, confirms its terms, and compares them with merchant-declared checkout settings. Offer Checker chooses purchases that expose a disagreement, supports merchant-assisted Razorpay Test Mode checkout, and keeps payment evidence separate from predictions.

Built as an independent project for the Razorpay AI Builder program. Not an official Razorpay product.

## The revealing purchase

The poster promises **₹200 off UPI orders of ₹999 or more**. A custom merchant rule requires **more than ₹999**.

| UPI cart | Poster predicts | Settings predict |
|---|---|---|
| ₹998.99 | ₹998.99 | ₹998.99 |
| **₹999.00** | **₹799.00** | **₹999.00** |
| ₹999.01 | ₹799.01 | ₹799.01 |

A ₹1,000-only test misses the problem. The exact threshold exposes it. These are predictions, not observed payments. Razorpay native offer minimums are inclusive; the exclusive example models custom merchant logic, not an invented Dashboard option.

## What is implemented

- Responsive review workspace, editable poster/settings terms, source text, targeted purchases, evidence inspector, version history, JSON exports, and correction replay.
- Integer-paise rule engine with qualifying, boundary, and ineligible-method controls. Replay preserves the original purchase list.
- Vision extraction endpoint supporting Gemini, OpenRouter and OpenAI with structured outputs, source quotations, clarification questions, and explicit holds for unsupported conditions. Requires an image-capable model configured by the owner.
- Private poster upload/retrieval with merchant ownership checks and file-type/size validation.
- Server-created Razorpay Test Mode orders at the **original cart amount**, with a configured offer ID. Live keys are rejected.
- Callback signature verification plus independent order/payment retrieval. Capture, agreement, offer association and attribution are separate results. Unreconciled, refunded, incomplete or partial payments do not receive a verified charge.
- Merchant-scoped PostgreSQL schema, immutable run versions, checkout attempts and payment-ID deduplication.
- Deterministic and mocked-provider regression tests, local HTTP smoke tooling, a CI workflow, 14 frozen synthetic poster fixtures, 8 separate adversarial PNG fixtures, and reproducible scoring scripts. `npm test` reports the current test count.

## Current validation status

As of December 4, 2026, the project is packaged as a working product using Razorpay Test Mode. Gemini sample extraction, Neon persistence, Test Mode order creation and one captured card-control payment have been exercised. The corrected v2 rule is saved separately from v1; v1's card evidence does not count toward v2. All three v2 UPI payments remain unverified because the tested desktop checkout exposes only QR. The cause of that limitation is not established. Corpus-level extraction accuracy and merchant validation remain unmeasured.

See [PROJECT_HANDOFF.md](PROJECT_HANDOFF.md) for the delivery summary, verified boundaries and remaining work.
New workspaces start empty, with an optional example and manual rule confirmation. Saved reviews load after sign-in when the database is configured. Unsaved reviews are held in memory and are lost on refresh; save signed-in reviews to PostgreSQL or export them before leaving. Private reviews are never restored from browser storage. Real checkout requires PostgreSQL so attempts cannot silently become ephemeral.

See the [dated verification record](evaluation/RESULTS.md) for the latest local check results and the deterministic strategy comparison. Corpus-level extraction accuracy and UPI discount application remain unmeasured.

## Run locally

Requires Node.js 24 (tested) and npm. On Windows PowerShell, use `npm.cmd` if script execution policy blocks `npm`.

```sh
npm ci
npm run dev
```

Open the printed local URL, normally `http://127.0.0.1:5173/`. Select **Sign in** to use the starter's local development identity. The mock sign-in only works on loopback. Do not expose this development server publicly.

The sample needs no credentials. Create a new check to enter terms manually. Review correction creates a new prediction version; it never edits the Razorpay Dashboard.

## Connect real services

Copy `.env.example` to `.dev.vars` for local Worker preview. Set secrets only on the server; never paste them into frontend source or commit them. For hosted deployment, use the hosting platform's secret configuration.

| Variable | Purpose |
|---|---|
| `GEMINI_API_KEY` | Server-side Google AI Studio API key |
| `GEMINI_MODEL` | Image-capable structured-output model, e.g. `gemini-3.1-flash-lite` |
| `OPENAI_API_KEY` | AI extraction provider credential |
| `OPENAI_MODEL` | An available image-capable model supporting structured outputs |
| `OPENROUTER_API_KEY` | Alternative server-side OpenRouter credential |
| `OPENROUTER_MODEL` | Full OpenRouter provider/model ID supporting image input and structured outputs |
| `RAZORPAY_KEY_ID` | Must begin with `rzp_test_` |
| `RAZORPAY_KEY_SECRET` | Test Mode API and callback verification secret |
| `RAZORPAY_TEST_OFFER_ID` | Optional default Test Mode offer ID for Connections |
| `DATABASE_URL` | Neon PostgreSQL connection string, used over HTTP |
| `APP_SIGNING_SECRET` | Cryptographically random value of at least 32 characters |

1. Apply [`db/postgres.sql`](db/postgres.sql) to your database. Migration is explicit; request handlers never create tables.
2. Configure the variables and restart the preview.
3. In Razorpay Test Mode, create an eligible flat instant UPI offer. Account availability must be verified; no offer is fabricated by this application.
4. Enter its non-secret `offer_…` ID under **Connections**.
5. Open a UPI case, complete the Test Mode checkout, then inspect verified evidence. Use **Retry server verification** if capture is still pending.
6. Save both the original and corrected run and perform fresh payments for the corrected version.

For Gemini, create a key in [Google AI Studio](https://aistudio.google.com/apikey), then set `GEMINI_API_KEY` and `GEMINI_MODEL="gemini-3.1-flash-lite"` in `.dev.vars`. Gemini uses Google's OpenAI-compatible Chat Completions endpoint with image input and JSON Schema output. Truncated or refused responses are rejected before validation. A live sample extraction passed; corpus evaluation remains pending. Unit tests and a single sample do not establish model accuracy.

Provider priority is Gemini, then OpenRouter, then OpenAI. Either nonempty setting for a higher-priority provider selects it; incomplete configuration never silently uses another provider. Clear both settings for a provider to switch away. OpenRouter requires a full provider/model ID. OpenRouter and OpenAI use Responses APIs. All providers retain the same schema validation, timeout, source-quote checks and merchant confirmation. Configuration readiness is not proof of successful authentication. Restart the local app after editing `.dev.vars`; local settings do not configure the hosted site.

The public deployment uses standalone Cloudflare Workers, Neon PostgreSQL for reviews and poster storage, and owner-only Google sign-in. Follow [Cloudflare setup](docs/CLOUDFLARE.md); R2 and Cloudflare Zero Trust are not required. The default local development command retains the original Sites mock-auth preview.

## Verify

```sh
npm test
npm run typecheck
npm run build:cloudflare
node scripts/smoke-cloudflare.mjs
# With the local development server running:
node scripts/smoke.mjs
node scripts/evaluate.mjs
```

The last command reports **not_run** until an actual predictions file is supplied. See [`evaluation/README.md`](evaluation/README.md). Fourteen synthetic images and their checksums are present; six permissioned merchant posters are still required to complete the proposed 20-image benchmark. Freeze the complete dataset and independently review labels before tuning.

## Review the implementation

Start with the [claim-to-code evidence map](docs/EVIDENCE_MAP.md) and [design decisions](docs/DECISIONS.md). They identify executable checks and distinguish implementation from integrations that remain unvalidated. Investigation is deterministic; AI interprets poster images and does not autonomously execute payments.

### Credential-free evaluation

```sh
node scripts/evaluate-boundaries.mjs
node scripts/evaluate.mjs - evaluation/challenges/manifest.json
```

The first command compares targeted boundary checks against one UPI cart INR 100 above both thresholds on eight authored rule pairs, including two matching controls. It reports detection, misses, false alarms and check counts. It is a deterministic simulation, not an extraction benchmark, merchant study or revenue measurement.

The second reports **not_run** for the new adversarial image corpus until real predictions are supplied. It covers image-embedded instructions, hidden restrictions, conflicting thresholds, unreadable amounts, delayed cashback, fractional paise and benign controls. See the [evaluation protocol](evaluation/README.md) for how to collect and score outputs. The browser Evaluation tab continues to use the original 14-image dataset.

| Area | Files |
|---|---|
| Deterministic comparison and payment assessment | `lib/offer-engine.ts` |
| Input contracts and extraction schema | `lib/contracts.ts` |
| Provider calls, authentication and request bounds | `lib/server.ts` |
| Immutable PostgreSQL snapshots | `lib/repository.ts`, `db/postgres.sql` |
| Extract, analyze, upload, checkout and verify APIs | `app/api/` |
| Failure, replay, recovery, scoring and boundary tests | `tests/engine.test.ts`, `tests/regressions.test.ts`, `tests/investigation.test.ts`, `tests/challenges.test.ts` |
| Reviewer evidence map and trade-offs | [Evidence map](docs/EVIDENCE_MAP.md), [Decisions](docs/DECISIONS.md) |
| Architecture and trust boundaries | [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) |
| Reviewer walkthrough | [`docs/DEMO.md`](docs/DEMO.md) |

## Scope and limitations

One flat instant discount, UPI, INR, custom Razorpay Checkout. A separate card Test Mode control verifies payment plumbing without validating the UPI offer. Percentage discounts, cashback, date restrictions, tax bases, exclusions and ambiguous caps are held for clarification. AI-generated fields always require merchant confirmation.

The system compares merchant-entered settings; it does not claim to have fetched or changed Dashboard rules. An associated offer ID does not establish causation. Offer attribution deliberately remains unresolved.

Extraction currently executes in a server request, and verification retries are merchant-triggered. An unattended durable worker queue is not yet implemented. UPI offer eligibility and captured charges, corpus-level model quality, and before/after merchant validation remain unvalidated.


### Review fixes (December 2026)

AI runs require typed extraction metadata. Unsupported conditions remain blocked; supported ambiguities require a recorded merchant clarification and corrected terms. This is an auditable human confirmation, not cryptographic proof of model output.

Server replays require an earlier saved version owned by the current merchant. The server loads that immutable snapshot and validates the complete original purchase list and unchanged source interpretation. Browser-only replays remain draft predictions until PostgreSQL is configured and their parent versions are saved.

Saved checkout order IDs restore the retry action through **Load saved runs**, even after a lost callback or browser restart. Retry fetches the order and its payments directly from Razorpay using server credentials and the stored merchant-owned context. The signed callback verification path remains in place. Recovery does not create or capture payments. See [Razorpay's order payment API](https://github.com/razorpay/razorpay-node/blob/master/documents/order.md#fetch-payments-for-an-order).

Evidence selection uses checkout creation time first, then provider payment creation time; rechecking an older attempt cannot replace the newest checkout. All payment records remain stored. The automated regression suite covers these policies with mocked provider calls; the dated verification record distinguishes exercised integrations from remaining UPI and browser coverage.


### Investigation and benchmark workspace

Open **Investigation** for the selected run's deterministic tool trace, single-field counterfactuals, combined correction proposal, prioritized purchase checks, and exportable investigation report. The four-step presentation walkthrough uses actual run terms and evidence; it never manufactures a captured payment. AI extraction remains separate from deterministic charge calculation. The app proposes changes; it does not modify merchant offers automatically.

Open **Evaluation** to run all 14 frozen synthetic PNG fixtures through the configured extraction endpoint. It checks image hashes, sends only each image to the extractor, derives decisions from the returned terms and declared checkout settings, and reports exact matches, false approvals, clarification holds, missing outputs and disagreements. Runs are sequential and cancellable; export preserves raw provider outputs and failures. This uses the configured model and can incur API charges. No model calls run on page load. Six permissioned held-out merchant posters and live Test Mode evidence remain required for a full evaluation.

Rescore the exported report with `node scripts/evaluate.mjs path/to/offer-extraction-benchmark.json`. Without a report, the CLI returns `not_run`.

## Test integration verification

Start the local app with network access, then run `scripts/verify-test-integration.mjs` with `TEST_OFFER_ID` set to your active Test Mode offer ID. This explicitly creates a synthetic S01 review and one unpaid test order. It checks poster storage, extraction, boundary analysis, database persistence and order creation. It does not complete Checkout or claim payment capture. Synthetic clarification is recorded against the frozen fixture when requested by the model.

Hosted secrets are configured separately from `.dev.vars`. Public visitors can use local examples; Google owner authentication protects saved reviews, extraction, uploads and payment controls. A final merchant-assisted Checkout is required to validate captured-payment evidence.

## QR-only UPI Test Mode checkout

Razorpay controls the available UPI interface. If Checkout shows a UPI ID field, use its documented `success@razorpay` test ID. If it shows only a QR code, close Checkout and leave the UPI case unverified; do not scan it with a real banking app. The app cannot fabricate a provider payment or a success callback.

Use the separate planned card control to test the payment plumbing. It creates a full-cart Test Mode order without attaching the selected UPI offer and displays only cards. Its captured payment is recorded against the card case and never advances the UPI verification count. This validates payment processing only, not application of the UPI offer. The initial Checkout price is the order amount, not evidence of the final captured charge.

References: [Razorpay test cards](https://razorpay.com/docs/payments/payments/test-card-details), [UPI test IDs](https://razorpay.com/docs/payments/payments/test-upi-details), and [Checkout method configuration](https://razorpay.com/docs/payments/payment-gateway/web-integration/standard/configure-payment-methods/sample-code/).

## Independent Cloudflare hosting

The public website uses the standalone build in your Cloudflare account with owner-only Google authentication. See [Cloudflare deployment](docs/CLOUDFLARE.md). `npm run deploy:cloudflare` is separate from the existing Sites build. Account authorization, Neon poster storage, Google OAuth, and hosted secrets must be configured before a working migration is complete.
