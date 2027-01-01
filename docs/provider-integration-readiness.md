# BUY SMART provider integration readiness

**Status:** architecture and readiness inventory. This document does not claim that any provider is connected to the BUY SMART application.

## Important separation: ChatGPT connections versus BUY SMART connections

A connected ChatGPT app or plugin authorizes the assistant to use that service in ChatGPT. It does **not** give the BUY SMART website, Render service, or Supabase Edge Functions those credentials or permissions. BUY SMART needs its own provider registration, OAuth consent, server-side token storage, scopes, webhook verification, tests and disconnect/revocation flow.

The GitHub, Render and Supabase connections used to develop and host this repository are infrastructure access, not customer-facing marketing integrations.

## Current in-product status

| Capability | Current state | What is still required |
|---|---|---|
| Internal CRM | Implemented, owner-scoped contacts and follow-up dates | Consent/suppression ledger and real segmentation |
| Campaign assets | Implemented, private saved drafts | Versioning, approval states and asset history |
| Email/SMS | Not connected; drafts only | Provider OAuth/API, consent enforcement, unsubscribe, suppression, send approval and delivery webhooks |
| Social publishing | Not connected; drafts only | Provider OAuth, account scopes, preview, approval, publish receipts and failure handling |
| Commerce/store data | Not connected | Store OAuth, least-privilege scopes, order/refund/customer webhooks and reconciliation |
| Web analytics / attribution | Manual scorecard only | Verified event ingestion, UTM conventions, deduplication and attribution model |
| Paid advertising | Not connected; no campaign execution | Read-only reporting first; write scopes only after explicit account approval and spend controls |
| Design assets | Draft briefs and copy only | Optional design-provider OAuth/API and export/asset provenance |

## Provider integration sequence

### 1. Commerce data — Shopify first, then WooCommerce / BigCommerce

Initial read-only data contract:
- Store identity and currency/time zone.
- Product catalog and product/variant identifiers.
- Orders, line items, discounts, taxes, shipping, refunds and cancellations.
- Customer records only to the minimum extent required for segmentation and reporting.
- Customer and order event timestamps, external IDs and idempotency keys.

Start with read-only scopes. Do not write products, discounts, orders or customer records until a separate capability and approval review is complete.

### 2. Customer messaging — Klaviyo or another selected email/SMS provider

Initial read-only scope:
- Lists and segments.
- Campaign and flow performance.
- Delivery, bounce, complaint, unsubscribe and conversion events.
- Consent and suppression state, with source and timestamps.

No send action is permitted until BUY SMART has an auditable, purpose- and channel-specific consent ledger, global suppression checks, provider health checks, idempotency and explicit approval. A website inquiry or prior purchase is not blanket marketing consent.

### 3. Measurement — GA4 and advertising platforms

Read-only reporting first:
- Sessions, landing-page events, product views, add-to-cart, checkout and purchase events.
- Campaign IDs and UTM values.
- Ad spend, clicks, impressions and provider-reported conversions.
- Attribution source, model, window, currency and data freshness.

Keep store orders as the commercial source of truth where reconciled. Keep platform-reported conversions and modeled attribution distinct. Do not merge incompatible attribution windows or count the same order twice.

### 4. Creative, social, CRM and workflow tools

Canva, Metricool, Close, Gmail and calendar/workflow services may support asset creation, social scheduling, CRM synchronization and internal task coordination. They are optional adapters, not a reason to duplicate customer records or bypass BUY SMART's consent and approval model. Integrate only the exact provider actions and scopes that are needed.

## Required adapter contract

Every provider adapter must declare:
- Provider, account/tenant identity and connection state.
- Read and write capabilities separately.
- OAuth scopes, token expiry/rotation and revocation behavior.
- Supported objects, events and webhook signatures.
- Rate limits, retries, idempotency and backfill limits.
- Data provenance, freshness, currency/time zone and attribution semantics.
- Disconnect behavior, retention/deletion policy and audit events.
- Whether an operation is free, usage-billed or subscription-billed.

A provider is not **connected** until an authenticated handshake succeeds and a controlled read verifies the intended account. A sync is not **healthy** until freshness and error state are observable. A send or publish is not **complete** until the provider returns a durable receipt.

## Security and release gates

- Provider secrets and refresh tokens remain server-side; never put secrets in Vite variables, browser storage, source control or logs.
- Use least-privilege scopes and tenant-scoped ownership checks.
- Verify webhook signatures and replay windows; deduplicate with provider event IDs.
- Encrypt tokens at rest and support rotation/revocation.
- Apply consent and suppression checks at dispatch time, not only at journey creation.
- Require explicit approval for outbound sends, publishing, campaign activation or spend.
- Test expired tokens, revoked access, duplicate/out-of-order webhooks, rate limits, provider outages, partial syncs and tenant isolation.
- Display live, manual, estimated, stale and unavailable data as different states.

## Current blockers

The production Supabase migration history is not fully reconciled with the repository. Do not add tables, replay migrations or run `supabase db push` until the historical baseline is recovered or a reviewed baseline is approved. The current CRM does not have channel-specific consent or suppression records. Therefore messaging integrations must remain read-only/design-only until those foundations are safely implemented.

No paid provider, API usage, subscription, ad spend, customer send or public publishing is authorized by this document.
