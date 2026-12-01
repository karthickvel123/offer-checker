# AI Offer Checker

**Will checkout honor the advertised discount?**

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
- Vision extraction endpoint using OpenAI Responses and structured outputs, source quotations, clarification questions, and explicit holds for unsupported conditions. Requires an image-capable model configured by the owner.
- Private poster upload/retrieval with merchant ownership checks and file-type/size validation.
- Server-created Razorpay Test Mode orders at the **original cart amount**, with a configured offer ID. Live keys are rejected.
- Callback signature verification plus independent order/payment retrieval. Capture, agreement, offer association and attribution are separate results. Unreconciled, refunded, incomplete or partial payments do not receive a verified charge.
- Merchant-scoped PostgreSQL schema, immutable run versions, checkout attempts and payment-ID deduplication.
- 25 deterministic tests, local HTTP smoke checks, CI workflow, 14 synthetic poster fixtures, and a benchmark scoring script.

## Current validation status

The core tests, type check and production build have been run locally. External AI, Razorpay and PostgreSQL integrations have **not** been exercised with real credentials. No captured payment, merchant validation or extraction accuracy score is claimed. Browser-based visual QA was unavailable in the build session.

The UI works with an explicitly labeled illustrative sample and manual rule confirmation. Browser drafts are not the durable evidence store. Real checkout requires PostgreSQL so attempts cannot silently become ephemeral.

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
| `OPENAI_API_KEY` | AI extraction provider credential |
| `OPENAI_MODEL` | An available image-capable model supporting structured outputs |
| `RAZORPAY_KEY_ID` | Must begin with `rzp_test_` |
| `RAZORPAY_KEY_SECRET` | Test Mode API and callback verification secret |
| `DATABASE_URL` | Neon PostgreSQL connection string, used over HTTP |
| `APP_SIGNING_SECRET` | Cryptographically random value of at least 32 characters |

1. Apply [`db/postgres.sql`](db/postgres.sql) to your database. Migration is explicit; request handlers never create tables.
2. Configure the variables and restart the preview.
3. In Razorpay Test Mode, create an eligible flat instant UPI offer. Account availability must be verified; no offer is fabricated by this application.
4. Enter its non-secret `offer_…` ID under **Connections**.
5. Open a UPI case, complete the Test Mode checkout, then inspect verified evidence. Use **Retry server verification** if capture is still pending.
6. Save both the original and corrected run and perform fresh payments for the corrected version.

Private R2 storage is declared as `BUCKET` in `.openai/hosting.json`; Sites provisions it for hosted use and emulates it locally. PostgreSQL remains an external owner-configured service. The initial hosted application must remain owner-private because it uses one configured merchant account.

## Verify

```sh
npm test
npm run typecheck
npm run build
# With the local development server running:
node scripts/smoke.mjs
node scripts/evaluate.mjs
```

The last command reports **not_run** until an actual predictions file is supplied. See [`evaluation/README.md`](evaluation/README.md). Fourteen synthetic images and their checksums are present; six permissioned merchant posters are still required to complete the proposed 20-image benchmark. Freeze the complete dataset and independently review labels before tuning.

## Review the implementation

| Area | Files |
|---|---|
| Deterministic comparison and payment assessment | `lib/offer-engine.ts` |
| Input contracts and extraction schema | `lib/contracts.ts` |
| Provider calls, authentication and request bounds | `lib/server.ts` |
| Immutable PostgreSQL snapshots | `lib/repository.ts`, `db/postgres.sql` |
| Extract, analyze, upload, checkout and verify APIs | `app/api/` |
| Failure and boundary tests | `tests/engine.test.ts` |
| Architecture and trust boundaries | [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) |
| Reviewer walkthrough | [`docs/DEMO.md`](docs/DEMO.md) |

## Scope and limitations

One flat instant discount, UPI, INR, custom Razorpay Checkout. Card tests are prediction-only in this release. Percentage discounts, cashback, date restrictions, tax bases, exclusions and ambiguous caps are held for clarification. AI-generated fields always require merchant confirmation.

The system compares merchant-entered settings; it does not claim to have fetched or changed Dashboard rules. An associated offer ID does not establish causation. Offer attribution deliberately remains unresolved.

Extraction currently executes in a server request, and verification retries are merchant-triggered. An unattended durable worker queue is not yet implemented. Real database behavior, offer eligibility, capture responses, model quality and before/after merchant validation remain the next integration milestones.


### Review fixes (December 2026)

AI runs require typed extraction metadata. Unsupported conditions remain blocked; supported ambiguities require a recorded merchant clarification and corrected terms. This is an auditable human confirmation, not cryptographic proof of model output.

Server replays require an earlier saved version owned by the current merchant. The server loads that immutable snapshot and validates the complete original purchase list and unchanged source interpretation. Browser-only replays remain draft predictions until PostgreSQL is configured and their parent versions are saved.

Saved checkout order IDs restore the retry action through **Load saved runs**, even after a lost callback or browser restart. Retry fetches the order and its payments directly from Razorpay using server credentials and the stored merchant-owned context. The signed callback verification path remains in place. Recovery does not create or capture payments. See [Razorpay's order payment API](https://github.com/razorpay/razorpay-node/blob/master/documents/order.md#fetch-payments-for-an-order).

Evidence selection uses checkout creation time first, then provider payment creation time; rechecking an older attempt cannot replace the newest checkout. All payment records remain stored. The automated regression suite covers these policies with mocked provider calls; live Razorpay/PostgreSQL and browser verification remain outstanding.


### Investigation and benchmark workspace

Open **Investigation** for the selected run's deterministic tool trace, single-field counterfactuals, combined correction proposal, prioritized purchase checks, and exportable investigation report. The four-step presentation walkthrough uses actual run terms and evidence; it never manufactures a captured payment. AI extraction remains separate from deterministic charge calculation. The app proposes changes; it does not modify merchant offers automatically.

Open **Evaluation** to run all 14 frozen synthetic PNG fixtures through the configured extraction endpoint. It checks image hashes, sends only each image to the extractor, derives decisions from the returned terms and declared checkout settings, and reports exact matches, false approvals, clarification holds, missing outputs and disagreements. Runs are sequential and cancellable; export preserves raw provider outputs and failures. This uses the configured model and can incur API charges. No model calls run on page load. Six permissioned held-out merchant posters and live Test Mode evidence remain required for a full evaluation.

Rescore the exported report with `node scripts/evaluate.mjs path/to/offer-extraction-benchmark.json`. Without a report, the CLI returns `not_run`.
