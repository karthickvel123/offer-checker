# Architecture and trust boundaries

```mermaid
flowchart LR
  P[Poster image] --> E[Vision extraction / manual entry]
  E --> H[Merchant clarification and confirmation]
  H --> R[Versioned poster and checkout rules]
  R --> D[Deterministic paise engine]
  D --> T[Boundary purchases and controls]
  T --> O[Server creates original-amount order with offer ID]
  O --> C[Merchant completes Razorpay Test Checkout]
  C --> V[Signature + server-side order/payment fetch]
  V --> Q[Capture / agreement / association / attribution]
  Q --> PG[(PostgreSQL evidence)]
  P --> R2[(Private object storage)]
  Q --> F[Reviewed correction]
  F --> R
```

The agent workflow is deliberately constrained: AI interprets the image; typed rules and deterministic code select and evaluate purchases. The model never has payment credentials or authority to change merchant settings. Confirmation is required before a rule becomes testable. Unsupported conditions remain held for clarification.

The frontend uses React and TypeScript on Vinext. Server endpoints run in a Cloudflare Worker. PostgreSQL uses Neon's HTTP driver so the database contract remains PostgreSQL without raw TCP. Images use private R2 object storage, addressed under a hash of the authenticated merchant identity. Retrieval checks that identity. Browser storage contains clearly labeled drafts; PostgreSQL is the authoritative store for real checkout attempts and verified evidence.

Site hosting provides the owner-private access boundary and authenticated identity headers. Local development intentionally uses the starter's mocked identity. Never expose the development server publicly. Every data query scopes by merchant identity. This first deployment configures one merchant Razorpay account in server secrets; it is not a public multi-merchant SaaS.

Checkout creates a distinct original-cart-amount order with `offers: [offerId]`. It never proves an offer by pre-discounting the order itself. Merchant-declared settings are predictions, not fetched Dashboard settings. A native Razorpay minimum is inclusive. An exclusive minimum in the sample describes custom cart logic; account-specific behavior must be tested.

Verification uses the server-bound order ID, HMAC-SHA256 callback verification, server-side order/payment retrieval, currency and method checks, captured state, original order amount, no outstanding balance, and reconciliation of amount paid. Partial payments or refunds remain unresolved. An order-level offer ID proves association only. Attribution remains unresolved in this release even when an amount matches.

Run snapshots are immutable per merchant/run/version. Checkout attempts reference snapshots. Payment IDs deduplicate evidence writes; a later verification may update evidence when capture state changes. UI retries verification on demand; an unattended durable retry queue is not implemented yet.

Repair creates a fresh settings version, preserves the poster terms, replays the exact old purchase list, and starts with no inherited payment evidence. It does not call a Dashboard mutation API.

## Boundaries still requiring account validation

- Availability of eligible UPI offers in the merchant's Test Mode account.
- Actual order/payment response fields when the offer is applied and captured.
- Whether reconciliation requires additional offer-specific adjustment handling. Unknown combinations fail closed.
- OpenAI model access, image extraction quality and held-out benchmark results.
- PostgreSQL connectivity and schema migration against a real database.
- Queue-based extraction and unattended retry scheduling.

## Primary references checked during implementation

- https://razorpay.com/docs/payments/offers/standard-integration
- https://razorpay.com/docs/payments/payment-gateway/web-integration/standard/integration-steps/
- https://razorpay.com/docs/api/orders/fetch-with-id/
- https://razorpay.com/docs/api/payments/fetch-with-id/
- https://developers.openai.com/api/docs/guides/structured-outputs
- https://developers.openai.com/api/reference/resources/responses/methods/create
- https://neon.com/docs/serverless/serverless-driver
