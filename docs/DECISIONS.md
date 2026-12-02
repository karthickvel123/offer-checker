# Design decisions

| Decision | Reason | Trade-off / remaining limitation |
|---|---|---|
| AI extracts; code calculates charges and selects boundary purchases | Interpretation benefits from vision; money math needs reproducible integer arithmetic | Investigation is deterministic, not an autonomous model tool loop |
| One flat instant UPI discount in INR | Keeps eligibility and comparison explainable | Percentage offers, cashback, exclusions, dates and tax conditions remain unsupported |
| Merchant confirms extracted terms | Wrong extraction must not silently become checkout intent | Confirmation is not proof that the interpretation was truthful or model-produced |
| Original-cart orders with a real Test Mode offer ID | Pre-discounting the order would manufacture apparent offer success | Account-specific UPI offer availability and provider response semantics still need validation |
| Fresh version and same purchases for correction replay | Prevents a correction from silently dropping a failing case | New thresholds may warrant an additional separate investigation; replay itself preserves the original list |
| Recovery fetches stored order/payment state | Recovers from a lost callback without blindly repeating a payment | Checkout creation has no exactly-once guarantee; recovery is merchant-triggered |
| Separate synthetic, adversarial and held-out merchant evaluation | Development examples must not be presented as unseen real-world evidence | More corpus management and independent labeling required |
| Test several boundaries instead of one qualifying cart | Eligibility defects can exist only at a threshold | More checks and potentially more merchant-assisted Test Mode purchases; report that cost |

## Trust boundaries

Untrusted: image text (including apparent instructions), model output, browser drafts, submitted rule metadata and callback payloads. Model output receives schema checks; merchant confirmation records a reviewed interpretation. It does not authenticate extraction provenance.

Server-enforced controls: authenticated merchant identity from the hosting boundary, schema validation, stored replay ancestry, server-held keys, callback signature verification, independent provider retrieval and payment-state assessment. These controls rely on the hosting identity boundary and correctly configured database and provider accounts.

Non-goals: live-money automation, automatic Dashboard edits, unattended retries, arbitrary discount rules, public multi-merchant credentials, proprietary model training and claims of guaranteed Razorpay selection.

## Authorship and verification

AI-assisted development is part of this project. Git history records changes, not proof that a person independently understood every change. The builder should be able to explain the threshold defect, trust boundaries, unresolved attribution and failure paths without reading a generated pitch. Record only checks actually performed; do not manufacture commit history or benchmark results.
