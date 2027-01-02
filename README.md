# BUY SMART

**Ecommerce marketing operations for independent online businesses.**

BUY SMART connects the core growth workflow:

**Offer → campaign assets → customer follow-up → measurement → contribution review → next campaign.**

It is a product for ecommerce and digital-product businesses, not a reseller sourcing or inventory product. Growth Studio is the primary authenticated workspace.

## Current product capabilities

- **Campaign Studio:** free offer planning and campaign-readiness checks, plus complete campaign-kit generation with one paid plan: Pro at USD $19/month. Pro includes buyer and offer briefs, landing-page copy, social and email drafts, a seven-day launch calendar, customer-journey branches, tracking-event definitions and a buyer action guide.
- **Margin-Safe Promotion Planner:** calculates a maximum discount from owner-entered selling price, product cost, fees, fulfillment, other variable costs and target contribution.
- **Private campaign library:** saves campaign drafts to the authenticated account.
- **Growth Scorecard:** records manually entered visits, leads, clicks, orders, revenue, refunds, discounts, fulfillment, platform fees and marketing spend. Attribution is manual and not independently verified.
- **CRM & Leads:** private contact records, follow-up dates and an owner-only website inquiry inbox.
- **Buyer market insights:** structured buyer context, purchase triggers, desired outcomes, decision criteria, alternatives, constraints, objections and fit boundaries, with explicit evidence-basis labels and unknowns.

The full Pro campaign-kit generator runs securely on the server after the signed-in user's Pro entitlement is verified. The current generator does not require a paid AI API. BUY SMART has one paid plan: Pro at USD $19/month. New customers can purchase only Pro; there are no Starter or Advanced offers, annual billing options or Amazon/Keepa research entitlements. Only subscriptions created before the 2027-01-02 UTC cutover can use the legacy Starter/Advanced webhook mapping. Those signed lifecycle events retain marketing-workspace access only; new subscriptions on retired prices are ignored and cannot unlock reseller features. Generated campaign assets are editable drafts, not validated market research, legal compliance determinations, verified customer proof or guaranteed outcomes. Owners must review claims and content before use.

The current product does not automatically send email/SMS, publish social posts, synchronize a commerce store, execute behavior-triggered journeys or provide live store attribution. Abandoned-checkout and post-purchase journey branches are planning deliverables only until trusted commerce events and authorized sending integrations are implemented. Email/SMS drafts are not sent. Campaign assets require owner review.

## Billing and release status

Paddle Billing is the selected payment provider. The old public reseller app and Stripe checkout endpoints are retired; the Stripe webhook remains only as a compatibility receiver until any external legacy Stripe subscriptions are independently ruled out. The original single-Pro Paddle foundation (checkout, signed webhook, customer portal, signature verification and refund handling) is present in Supabase as active Edge Functions. The customer offer is Pro at USD $19/month.

The application source is being restored to that original Pro-only sales contract: new checkout accepts only one monthly Pro price, and the server verifies that configured price is active and exactly USD $19/month. Signed subscription lifecycle events remain the sole entitlement source. Legacy Starter/Advanced price IDs are accepted only for subscriptions created before the 2027-01-02 UTC cutover; new subscriptions on those prices are ignored. Existing legacy subscriptions retain marketing-workspace access only, and no legacy plan restores reseller features. The older three-tier migration remains in the database migration history for auditability; this correction does not drop tables or rewrite applied migrations.

**Live checkout remains disabled.** Paddle Live catalog, the $19 monthly price, client token, webhook destination, server secrets, domain approval and a complete authenticated checkout-to-entitlement flow have not been independently verified through a connected Paddle account. Both server-side gates, PADDLE_BILLING_ENABLED and PADDLE_PRO_LIVE_CHECKOUT_APPROVED, must remain off until those checks pass and the owner explicitly approves activation. The pricing page must say checkout is unavailable while that gate is off. No customer charge, subscription or revenue may be claimed without independent Paddle evidence.

No Paddle Live product or price should be created, changed, canceled or deleted as part of this source correction. Existing external subscriptions cannot be ruled out from the database alone; the connected production database currently has no billing-account rows, Paddle webhook-event rows or account-entitlement rows. That is not proof that the external Paddle account has no customers.

## Product architecture

See [the ecommerce marketing system architecture](docs/ecommerce-marketing-system-architecture.md) for the target domain model, integration boundaries, security requirements and staged build plan. Consent and suppression requirements are specified in [the consent and customer-journeys design](docs/consent-and-customer-journeys-spec.md); that design is not yet deployed as automated sending or journey execution.

The intended system covers:
1. Business and offer workspace
2. Campaign Studio and reusable assets
3. Customer CRM, consent and suppression
4. Journey and automation builder
5. Commerce, email, SMS, ads and social provider adapters
6. Event ingestion, attribution and analytics
7. Contribution reporting and promotion guardrails

Provider connections must be authorized, consent-aware, reviewable and verifiable. Do not claim a send, publish, sync or attributed sale unless the provider confirms it.

## Technology

- Vite static frontend
- Supabase Auth and Postgres with row-level security
- Supabase Edge Functions for server-side operations
- Render static-site hosting
- GitHub Actions for tests, build and production contract checks

## Local development

1. Copy `.env.example` to `.env`.
2. Set `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY`.
3. Run `npm install`.
4. Run `npm run dev`.
5. Run `npm test` and `npm run build`.

## Supabase Auth setup

The application uses email/password authentication. It validates JWT claims with `auth.getClaims()`, confirms the user with `auth.getUser()`, and protects the authenticated workspace behind the `#/app` route.

In Supabase Dashboard → Authentication → URL Configuration:
- Set the Site URL to `https://buy-smart-s6np.onrender.com`.
- Add `https://buy-smart-s6np.onrender.com` to Redirect URLs.
- Add `http://localhost:5173` for local development.

Keep email confirmation enabled for production and ensure the project's email delivery configuration can deliver confirmation messages.

## Render static-site settings

- Build command: `npm install && npm run build`
- Publish directory: `dist`
- Frontend environment variables: `VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY`

Never put service-role keys, provider secrets, Paddle Live API keys, provider API keys or AI API keys in frontend variables or source control. Keep them in backend secret storage.

## Data and measurement integrity

- Saved campaign assets and scorecards are private to the authenticated account through RLS.
- The current Growth Scorecard is manually entered; it is not live store attribution.
- A website inquiry is a request for a response, not marketing consent.
- Campaign drafts are not sent or published automatically.
- Contribution is distinct from gross revenue and ad-platform ROAS. Use complete costs and clearly disclose missing inputs.
- Generated buyer insights may organize owner-provided inputs and general structured context; they do not establish independent customer research or prove demand.

## Database migration safety

The production migration history has been reconciled on the Paddle feature branch: all 30 applied Supabase migrations now have matching repository SQL files, including 14 original statements recovered read-only from `supabase_migrations.schema_migrations` and 8 verified filename alignments. Four additional Paddle/RLS migrations are staged but unapplied. Do not run `supabase db push` or apply staged migrations until the staged SQL, live-schema dependencies and release sequence have been reviewed.

See [database migration reconciliation](docs/MIGRATION_RECONCILIATION.md) and the [production schema inventory](docs/PRODUCTION_SCHEMA_INVENTORY.md). Production has not been changed by this repository reconciliation.
