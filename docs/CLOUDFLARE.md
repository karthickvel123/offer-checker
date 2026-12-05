# Independent Cloudflare hosting

## Current design

Public visitors can explore local rule comparisons. Google OAuth admits only the configured owner to private reviews, extraction, uploads and payment APIs. No Cloudflare Zero Trust or R2 subscription is required. Neon stores reviews, payment evidence and private poster images (5 MiB maximum each). Existing Sites R2 images are not copied automatically.

The original Sites build and authentication remain available through `npm run build`. The standalone build ignores Sites/Cloudflare Access identity headers. It uses Google authorization-code flow with PKCE, signed state cookie, nonce validation, verified ID-token issuer/audience/signature/expiry and exact verified owner email. One-hour sessions are signed in Secure, HttpOnly, SameSite=Lax cookies. Signing out clears the browser cookie; rotating SESSION_SECRET revokes all sessions. No Google access/refresh tokens are persisted.

## Google setup

1. Register a free workers.dev subdomain in your Cloudflare account, then deploy the Worker to obtain the exact HTTPS origin.
2. In Google Auth Platform, configure branding and an External audience for a personal Google account. In testing mode, add the owner as a test user.
3. Create an OAuth client of type Web application. Register the exact redirect URI `https://<actual-worker-host>/auth/callback`. This server redirect flow does not require a browser Google SDK or an authorized JavaScript origin.
4. Store the client ID and secret in the Worker's server settings, never source or chat.

Required server configuration:

- APP_ORIGIN: exact HTTPS origin, no trailing slash.
- GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET: Web application credentials.
- OWNER_EMAIL: exact owner Google email. Verified Google ID-token email must match.
- WORKSPACE_OWNER_ID: existing merchant ID in PostgreSQL; maps only the approved owner to the saved v1/v2 history.
- SESSION_SECRET: independently generated random secret, at least 32 characters.
- Existing Gemini, Razorpay Test Mode, DATABASE_URL and APP_SIGNING_SECRET settings from README.

Missing configuration denies authentication. Keep private APIs locked until configured. Use `/api/owner-login` to sign in and POST `/api/logout` to sign out. OAuth callback is `/auth/callback`. Failed callbacks clear login cookies and return a generic error without provider tokens.

## Build and deploy

Use Node 24. Run `npm ci`, `npm test`, and `npm run typecheck`. Authenticate using `npx wrangler login`. Apply `db/poster-storage.sql` to Neon (already applied to the current project). `npm run check:cloudflare` builds and performs a dry run. `npm run deploy:cloudflare` rebuilds and deploys using `dist/server/wrangler.json`. Never use a Sites build artifact for independent deployment.

Rotate the database credential previously pasted into chat before configuring it on an additional host. Configure secrets through Wrangler or the dashboard, not source. The existing Sites deployment remains unchanged as a fallback.

## Verification still required

Automated JWT and mocked OAuth tests do not prove a Google client is configured. Verify actual owner login/logout, reject a different Google account, exercise private poster upload/retrieval, reload saved history, and confirm anonymous APIs reject forged headers. Historical source images in Sites R2 require a separate transfer. UPI QR-only testing remains unresolved.

The earlier Cloudflare Access approach is superseded; no Zero Trust activation or billing details are needed for this authentication implementation.

Reference: https://developers.google.com/identity/openid-connect/openid-connect

## Deployment checkpoint - December 5, 2026

Cloudflare reported successful publication at https://offer-checker.karthivel875.workers.dev . The exact Google callback is https://offer-checker.karthivel875.workers.dev/auth/callback . Owner email, canonical origin, existing merchant mapping and a separate generated session secret are configured on the Worker. Google client credentials and operational service secrets are still pending; no successful real Google login is claimed.

56 tests, TypeScript and the standalone production build passed. The initial TLS handshake issue cleared. Public homepage and status return HTTP 200; forged Sites headers on saved-runs access return HTTP 401; owner login returns HTTP 503 until Google credentials are configured. The original Sites site remains unchanged.

Latest verification: Google credentials and service secrets were subsequently configured. The Google authorization redirect was checked; the owner reported successful real login and a saved correction walkthrough. Those user-reported browser results are distinct from automated tests. UPI payment capture remains unverified.
