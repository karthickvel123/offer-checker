# Offer Checker - project handoff

Packaged December 4, 2026. Working product using test payments; independent of Razorpay.

## What is delivered

A merchant workspace that extracts poster terms with a configured vision model, requires human confirmation, compares terms with merchant-declared rules, plans boundary purchases, opens Razorpay Test Mode checkout, verifies provider payment evidence on the server, and preserves immutable review versions in PostgreSQL.

The implementation includes the review UI, API routes, paise-based deterministic rule engine, private poster storage, payment verification and recovery, regression tests, evaluation fixtures, CI configuration, and architecture/evidence documentation. No model training is required: the configured existing model handles extraction; deterministic code calculates charges.

## Evidence at handoff

| Item | Verified status |
|---|---|
| Gemini extraction | A sample exercised; corpus accuracy not measured |
| PostgreSQL | v1 and v2 saved as distinct records |
| v1 rule | Strictly greater than INR 999; one predicted threshold mismatch |
| v2 rule | At least INR 999; zero predicted mismatches |
| Card control | INR 999.01 captured and server-verified for v1 only |
| v2 UPI payments | 0 of 3 verified |
| Desktop checkout | QR-only UPI reproduced in Chrome; no simulated payment completed |

| v2 UPI cart | Expected charge |
|---|---|
| INR 998.99 | INR 998.99 |
| INR 999.00 | INR 799.00 |
| INR 999.01 | INR 799.01 |

Expected charges are predictions. Saving a corrected review does not modify a Razorpay Dashboard offer. Card evidence does not establish UPI discount application. Offer attribution remains unresolved.

## Run and review

Use Node.js 24 and npm. Run `npm ci`, copy `.env.example` to `.dev.vars`, configure server-side services as described in README, apply `db/postgres.sql` to a new database, then run `npm run dev`. On Windows use `npm.cmd` if necessary. Keep local mock authentication on loopback only.

Run `npm test`, `npm run typecheck`, and `npm run build`. Review `docs/EVIDENCE_MAP.md`, `docs/ARCHITECTURE.md`, `docs/DECISIONS.md`, `docs/DEMO.md`, and `evaluation/RESULTS.md`. Separate model evaluation can incur provider charges; it is not required to run deterministic tests.

For a walkthrough, show the poster, the v1 threshold mismatch, the approved inclusive correction, and the v2 boundary predictions. Show the v1 card evidence separately and leave v2 UPI cases visibly unverified. Create version and replay produces a draft; Save run persists it.

## Deployment and access

Repository: https://github.com/karthickvel123/offer-checker

Existing owner-private deployment: https://offer-checker-lab-kv.abloomjackrabbit64.chatgpt.site/

The source bundle is not a database backup or a new deployment. Hosted secrets, storage, identity and database must be configured separately. Keep access owner-private while using one configured merchant account. This handoff does not change hosting access or publish a new build.

## Remaining work, if resumed

1. Obtain Razorpay's supported Test Mode UPI simulation procedure for this account and QR-only desktop flow. Do not assume a VPA toggle exists.
2. Complete fresh v2 UPI checkouts and verify captured charges against the three expectations above.
3. Measure extraction accuracy on frozen fixtures and permissioned merchant posters before claiming model quality.
4. Conduct broader browser, operational and multi-merchant checks before a production launch.

## Package boundaries

The ZIP contains tracked source plus this handoff and updated documentation. It excludes `.dev.vars`, local environment secrets, Git history, dependencies, build output, browser state, database dumps and private payment records. Install dependencies after extraction. A checksum is provided alongside the ZIP.

Credentials remain in the owner's local and hosted configuration. Rotate any database credential previously pasted into chat before wider sharing or deployment, and update local/hosted configuration together.
