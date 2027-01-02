# BUY SMART — ecommerce marketing system architecture

## Product definition

BUY SMART is an ecommerce marketing operations product for independent ecommerce and digital-product businesses. Its job is to connect the full marketing loop:

**Offer → campaign assets → customer journey → channel execution → measurement → contribution review → next campaign.**

The product should behave like a coherent operating system for ecommerce growth, not a collection of unrelated calculators. It may integrate with established commerce, email, advertising and analytics providers, but it must not claim that a provider is connected or an action has run until the integration returns verifiable evidence.

## Core product areas

1. **Business and offer workspace**
   - Store/brand profile, product or offer, target audience, customer problem, proof, price and call to action.
   - One canonical campaign brief reused by all downstream assets.
2. **Campaign Studio**
   - Landing-page copy, email and social drafts, creative briefs, lead magnets, launch calendars and reusable campaign versions.
   - Asset status: draft, in review, approved, scheduled, published, archived.
   - Claims and proof are user-supplied; never invent testimonials, performance claims or product facts.
3. **Customer and consent CRM**
   - Contact identity, source, lifecycle stage, tags/segments, customer history and next action.
   - Consent must be recorded by person, purpose, channel, source, timestamp and policy version. Unsubscribe/suppression overrides all campaign membership.
   - A website inquiry is not automatically marketing consent.
4. **Journey and automation builder**
   - Trigger, eligibility/consent check, wait, condition, action, exit condition and audit event.
   - Preview and test mode before activation. Pause, retry, deduplicate and stop on unsubscribe, complaint, hard bounce or provider failure.
   - No customer-facing send or spend without explicit account authorization and provider capability.
5. **Channel integrations**
   - Commerce: Shopify, WooCommerce and BigCommerce through supported OAuth/API connections.
   - Email/SMS: provider adapters such as Klaviyo or Mailchimp, subject to available permissions and consent.
   - Ads/social: Meta and Google channel adapters only after account connection and explicit campaign approval.
   - Every adapter must declare read/write scopes, supported events, rate limits, billing implications and disconnection behavior.
6. **Analytics and attribution**
   - Normalize store, web, email and campaign events with source, event time, external ID and idempotency key.
   - Distinguish observed provider data from manually entered data and estimates.
   - Show attribution model and window. Never label manually entered scorecard values as verified store attribution.
7. **Contribution and promotion guardrails**
   - Revenue less refunds, discounts, product cost, fulfillment, platform/payment fees and marketing spend.
   - Keep gross revenue, contribution and ad-platform ROAS distinct.
   - Promotion planner blocks or warns when owner-entered costs cannot support the target contribution.

## Current implementation inventory

| Area | Present in repository / live schema | Current limitation |
|---|---|---|
| Campaign kit | Deterministic local generator; landing, social, email, calendar and follow-up drafts | Not an AI provider integration; no publish/send action |
| Buyer market insights | Owner-entered buyer context, triggers, outcomes, criteria, alternatives, constraints, objections and fit boundaries; evidence-basis labels | Completeness only, not market size or offer-market fit; owner-reported evidence is not independently verified; no sensitive demographic inference |
| Saved assets | `growth_assets`, owner-scoped RLS | No version history or approval workflow yet |
| Promotion guardrail | Margin-safe discount calculation | Depends on manually entered cost assumptions |
| Campaign scorecard | `growth_campaign_metrics` | Manual input; no store or channel event ingestion |
| CRM | `crm_contacts`, owner-scoped RLS | No recorded channel consent or segmentation engine |
| Website inquiries | Public Edge Function and owner-only `website_inquiries` | Inquiry is not marketing opt-in; rate limiting needs hardening |
| AI agents | Agent hub/runtime Edge Functions | Not a substitute for provider integrations; usage may incur cost |
| Email/SMS/social/store sync | No active marketing provider integration identified | Not production-connected |
| Workflow execution | Follow-up blueprints only | No durable, consent-aware execution engine identified |

Provider-specific integration status, scopes and rollout gates are tracked in [provider integration readiness](./provider-integration-readiness.md).

## Security and reliability requirements

- Supabase RLS remains the tenant boundary. Every customer, campaign, event and execution record must be scoped to the authenticated account.
- Provider secrets and OAuth refresh tokens remain server-side; never place them in Vite variables or browser storage.
- Verify provider webhook signatures, enforce timestamp/replay protection, and make event ingestion idempotent.
- Use durable jobs with explicit states, leases, bounded retries, dead-letter visibility and per-account quotas.
- Check consent and suppression immediately before dispatch, not only when a journey is created.
- Keep an audit trail for approvals, sends, provider IDs, failures, opt-outs and data changes.
- Do not represent CORS as authentication. Rate limiting must use a trusted source and an atomic server-side decision.
- Do not run migration replay or `supabase db push` until the known source-history drift is reconciled.

## Build sequence

### Stage 1 — source-of-truth and product shell
- Make Growth Studio the primary signed-in experience.
- Remove reseller positioning from all public, sign-in, navigation and documentation surfaces.
- Remove reseller-only UI, agent actions and provider endpoints from the customer product, including the public embedded buy-smart-app endpoint and legacy Stripe checkout. Retain historical tables without deleting rows; revoke client Data API privileges through a reviewed migration.
- Require green tests and production build before merging.

### Stage 2 — campaign and customer foundations
- Add campaign versioning, approval state, reusable templates and structured product/offer records.
- Add explicit consent and suppression records with audit history.
- Add segmentation and a journey preview/test runner that cannot send messages.

### Stage 3 — provider connections
- Add one provider adapter at a time, starting with a low-cost/free-tier option selected by the owner.
- Implement OAuth, scope display, connection health, token rotation, webhook verification and disconnect/revoke.
- Do not activate outbound sending until consent, unsubscribe, suppression and approval checks pass.

### Stage 4 — measured execution
- Add durable workflow jobs and idempotent channel dispatch.
- Ingest store and channel events, reconcile orders/refunds and distinguish attributed from unattributed results.
- Compare contribution across campaigns and generate explainable next-step recommendations.

## Release gates

A feature is production-ready only when:
1. Unit and integration tests pass.
2. Tenant isolation and consent tests pass.
3. Provider actions are tested against a sandbox or controlled test account.
4. Failure, retry, duplicate event, unsubscribe and disconnect cases are tested.
5. The production deployment is identified by commit and independently checked.
6. The UI clearly distinguishes live-connected, manual, estimated and unavailable data.

## Current blockers and newly discovered risks

- The marketing-only workspace shell, one-Pro offer, and billing safeguards are being reconciled in the current source correction branch; do not treat them as deployed until the follow-up PR passes CI and its production deployment is verified.
- The current production migration ledger has 39 applied entries. It includes `20270102050000_restore_inventory_api_access`, which restored authenticated grants to `inventory_items` after the initial retirement migration. This source correction stages `20270102060000_retire_inventory_api_access` to revoke that temporary grant again, followed by `20270102070000_single_pro_offer` to consolidate billing. These migrations must be applied in order only after the source PR is merged and CI is green.
- **Legacy reseller data remains preserved, but inventory access was temporarily restored.** Current production grants show `authenticated` has SELECT/INSERT/UPDATE/DELETE on `inventory_items`; the other five reseller tables remain inaccessible to client roles. Direct row counts are zero in all six tables. The staged `20270102060000` migration revokes the restored inventory grant without dropping tables, deleting rows, changing RLS policies or removing `service_role` access.
- Current Supabase security advisor findings include leaked-password protection disabled and two service-only worker tables with RLS but no policies. The latter is consistent with their current lack of anon/authenticated grants; do not add broad policies to silence the lint.
- Current performance advisor reports three `website_inquiries` owner policies that may re-evaluate auth expressions per row and one unindexed foreign key on `agent_outcomes`. Review exact live policy definitions and query patterns before changing them.
- The public inquiry function still has a non-atomic count-then-insert rate limit and trusts `x-forwarded-for`; harden only after verifying the trusted proxy contract.
- A controlled valid inquiry-to-owner-inbox end-to-end test has not yet been completed.
- The CRM hardcodes the owner email for rendering the private inquiry inbox, while database inquiry policies also use an owner-email rule. This is an owner-only special case, not a scalable tenant permission model; future team access needs an explicit role/permission model.
