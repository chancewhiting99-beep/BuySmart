# BUY SMART — store-independent onboarding and first commerce integration

**Status:** proposed implementation plan; documentation only. No store is currently connected and no provider credentials or customer data are present.

## Product decision

The owner does not yet have an ecommerce store. BUY SMART must therefore be useful before a store exists and must not force a customer to create, subscribe to, or connect a third-party store merely to learn the product.

The first commerce integration target remains **Shopify**, because it is a practical first adapter for an ecommerce marketing product. This is a product roadmap choice, not a claim that a Shopify account exists or is connected. The adapter must remain optional and must not block product onboarding.

## Required first-run experience

The first-run path should support three distinct modes:

1. **Plan before a store exists** — create a brand/product/offer brief, define the intended buyer, clarify the offer and generate a campaign kit. No store connection required.
2. **Explore with sample data** — use synthetic products, orders and campaign events clearly marked as DEMO. Demo records must never be represented as actual customers, orders, revenue, attribution or proof. Demo mode must not send, publish, spend or mutate an external provider account.
3. **Connect an existing store** — show supported providers, explain requested permissions and data usage, start provider authorization, verify the returned account identity, and perform a controlled read-only test before displaying Connected.

Do not make the user choose a platform before they have one. Ask for a store provider only when they select the connect-store action.

## First provider: Shopify

### Initial release boundary

The first Shopify adapter is read-only. It is intended to import only what BUY SMART needs to create and measure better marketing:

- Store identity, canonical domain, currency and timezone.
- Product and variant identifiers, titles, descriptions, status, prices and product URLs.
- Orders and line items, order timestamps, currency, discounts, refunds and cancellations.
- Minimal customer linkage only where needed for owner-authorized reporting and consent-aware workflows.

Do not initially write products, prices, discounts, orders, customers, inventory or marketing messages to Shopify. Do not assume that access to order/customer data is automatically permission to market to those people.

### Authorization and verification

The eventual connect flow must:

- Use Shopify's current supported authorization model and app requirements, verified against current official documentation before implementation.
- Explain each requested scope in plain language and request only the minimum scopes needed.
- Keep credentials and tokens server-side; never expose them in Vite variables, browser storage, source control or logs.
- Bind the provider installation to the authenticated BUY SMART account and verified Shopify shop identity.
- Validate authorization state and callback integrity; reject forged, replayed or mismatched callbacks.
- Encrypt tokens at rest, support rotation/revocation, and never log token values.
- Show separate states: Not connected, Authorization pending, Connected (verified), Syncing, Healthy, Needs attention, Revoked and Disconnected.
- Mark Connected only after an authenticated handshake and a controlled read from the intended shop succeeds.
- Provide disconnect and provider-side revocation guidance.

### Synchronization and event handling

The adapter contract must define:

- Provider object IDs and stable BUY SMART external references.
- Webhook signature verification and replay protection.
- Idempotency by provider event identity.
- Duplicate, delayed and out-of-order event handling.
- Cursor-based incremental sync and bounded initial backfill.
- Retry with bounded exponential backoff, dead-letter visibility and safe replay.
- Reconciliation against provider reads for missed events.
- Per-store rate limits, sync freshness and last-successful-sync timestamps.
- Explicit currency, timezone, tax, discount, refund and cancellation semantics.

Store orders should be the commercial source of truth when reconciled. Provider-reported attribution must remain distinct from order facts and manually entered scorecards.

## Demo data rules

Demo mode may use a small deterministic synthetic dataset. Every demo record and screen must carry a persistent DEMO label. Sample values must not leak into live analytics or be exported as real customer evidence.

Demo mode must be isolated from connected-provider data and from all external actions. It must not contain real personal data, real customer identities, or realistic claims that imply actual revenue. Tests must prove that demo actions cannot reach send, publish, billing or provider-write code paths.

## Integration architecture boundary

Keep these concepts separate:

- **ChatGPT-connected apps:** tools available to the assistant in ChatGPT. These do not grant BUY SMART access to a provider account.
- **BUY SMART provider connections:** customer-authorized integrations stored and operated by BUY SMART's own backend.
- **BUY SMART's internal data:** owner-scoped campaign, offer, CRM and measurement records.

A provider adapter should declare provider, account identity, authorization state, read/write capabilities, scopes, supported objects/events, token lifecycle, rate limits, billing implications, sync health, disconnect behavior and test evidence.

All customer data remains tenant-scoped. Server-side authorization must verify the authenticated account owns the provider connection and the requested data. Do not rely on a client-supplied user ID or hidden UI controls for security.

## Consent and marketing execution gate

The current CRM does not yet implement the channel-specific consent and suppression ledger. Therefore importing customers, creating audiences, or reading order data must not automatically authorize email or SMS.

Before any messaging execution is enabled, implement and test:

- Person-, channel- and purpose-specific affirmative consent with source, timestamp and disclosure version.
- Append-only consent grant/revocation evidence.
- Global and channel-specific suppression for unsubscribe, complaint, hard bounce and legal restrictions.
- Send-time server-side eligibility checks.
- Idempotent dispatch, durable delivery receipts, audit history and explicit human approval.
- Immediate stop/exit behavior when consent is withdrawn or a provider reports a suppression event.

No outbound send, social publish, ad activation or spend is included in the initial Shopify read-only integration.

## Data and migration safety

Production migration history is known to be unreconciled (30 applied entries versus 16 tracked repository files, with missing historical files and timestamp mismatches). Do not add integration tables, replay migrations, rename migrations or run a schema push until that history has been reconciled or a reviewed baseline is approved.

Before schema work, inspect current live schemas, grants, RLS policies and existing ownership relationships. Prefer a reviewed, minimal additive design. Never silence security findings by adding broad policies.

The existing CRM and growth tables are not automatically a sufficient provider-connection, event-inbox, sync-cursor, consent or audit schema. Do not repurpose unrelated legacy reseller tables for ecommerce integration.

## Phased delivery and acceptance criteria

### Phase 0 — store-independent experience
- User can start with no store.
- User can define a product/offer and buyer and generate campaign drafts.
- Demo mode is visibly synthetic and cannot execute external actions.
- No platform choice is required during initial onboarding.

### Phase 1 — provider connection foundation
- Architecture and data-flow review complete.
- Provider status and scope display defined.
- OAuth state/callback validation, secure token storage, tenant isolation, revocation and audit behavior tested.
- Migration baseline resolved before any required schema change.

### Phase 2 — Shopify read-only adapter
- Connect only after user-authorized provider consent.
- Verify shop identity and a controlled read.
- Import products and order facts with stable external IDs.
- Verify webhook signatures, idempotency, retries, replay and reconciliation.
- Prove one tenant cannot read another tenant's provider data.
- No provider writes or outbound marketing.

### Phase 3 — consent-aware marketing
- Deploy the consent/suppression foundation.
- Add read-only marketing-provider reporting first.
- Add outbound execution only after legal, product, security and operational release gates pass.

### Phase 4 — measured growth loop
- Reconcile store orders/refunds with campaign events.
- Preserve source, attribution model, attribution window and currency.
- Separate observed, provider-attributed, manually entered, estimated and demo data.
- Produce explainable campaign improvement recommendations without promising sales.

## Explicit non-goals for this work

- Creating or paying for a Shopify store on the owner's behalf.
- Connecting a store that does not exist.
- Buying a domain, paid app, API plan or third-party subscription.
- Enabling live billing, customer messaging, social publishing, advertising or provider writes.
- Claiming that an integration is operational before a verified account handshake and controlled test.

## Definition of done

A feature is not complete because a settings screen says Connected. Completion requires authenticated account verification, least-privilege scope review, a successful controlled read, tenant-isolation tests, webhook/retry tests where applicable, visible health state, a working disconnect path and a production deployment verified by commit.