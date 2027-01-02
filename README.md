# BUY SMART

**Ecommerce marketing operations for independent online businesses.**

BUY SMART connects the core growth workflow:

**Offer → campaign assets → customer follow-up → measurement → contribution review → next campaign.**

It is a product for ecommerce and digital-product businesses, not a reseller sourcing, marketplace research or inventory product. The customer workspace has three sections: Growth Studio, CRM & Leads, and Plans & Billing.

## Current product capabilities

- **Campaign Studio:** free offer planning and campaign-readiness checks, plus Pro campaign-kit generation: **25 complete kits per calendar month**.
- **Complete campaign kit:** positioning, buyer and offer briefs, landing-page copy, social and email drafts, digital-asset outline, seven-day launch plan, follow-up blueprint and measurement checklist.
- **Margin-Safe Promotion Planner:** calculates a maximum discount from owner-entered selling price, product cost, fees, fulfillment, other variable costs and target contribution.
- **Private campaign library:** saves campaign drafts to the authenticated account.
- **Growth Scorecard:** records manually entered visits, leads, clicks, orders, revenue, refunds, discounts, fulfillment, platform fees and marketing spend. Attribution is manual and not independently verified.
- **CRM & Leads:** private contact records, follow-up dates and an owner-only website inquiry inbox.
- **Buyer market insights:** structured buyer context, purchase triggers, desired outcomes, decision criteria, alternatives, constraints, objections and fit boundaries, with explicit evidence-basis labels and unknowns.

The campaign-kit generator runs securely on the server after the signed-in user's Pro entitlement is verified. The current generator does not require a paid AI API. Generated campaign assets are editable drafts, not validated market research, legal compliance determinations, verified customer proof or guaranteed outcomes. Owners must review claims and content before use.

The current product does not automatically send email/SMS, publish social posts, synchronize a commerce store, execute behavior-triggered journeys or provide live store attribution. Abandoned-checkout and post-purchase journey branches are planning deliverables only until trusted commerce events and authorized sending integrations are implemented. Email/SMS drafts are not sent. Campaign assets require owner review.

## Pricing and billing release status

BUY SMART has a free planning workspace and one intended paid offer: **Pro at USD $19/month**, including 25 campaign kits per UTC calendar month. There are no new Starter, Advanced, annual or multi-tier purchases.

**Paddle Live checkout is intentionally locked.** The checkout Edge Function contains a source-level release lock and also requires both `PADDLE_BILLING_ENABLED=true` and `PADDLE_PRO_LIVE_CHECKOUT_APPROVED=true`. Do not remove the source lock or set either flag until the Live Pro price, business/domain approval, client token, API permissions, webhook signature, customer portal and full subscription-to-entitlement lifecycle have been independently verified and the owner separately approves activation.

New purchases use only `PADDLE_PRICE_PRO_MONTH`. Old Starter, annual and Advanced price environment names remain optional webhook aliases for pre-cutover subscriptions; every recognized legacy paid price is normalized to the single Pro entitlement so existing customers are not unexpectedly downgraded. Do not delete old Paddle catalog entities or cancel legacy subscriptions without auditing the external Paddle account.

The old reseller inventory and sourcing tables are retained for audit, but the customer application does not load or write them. The ordered retirement migration will revoke the temporary inventory Data API grant after the source correction is merged and applied. Amazon/Keepa research and the old deal calculator are retired. Stripe checkout is retired; the legacy Stripe webhook remains only for historical events until the external Stripe account is audited.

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
- Frontend environment variables: `VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY`, and the Paddle publishable client token only when Paddle checkout is separately approved.

Never put service-role keys, provider secrets, Paddle Live API keys, webhook secrets, Keepa keys or AI API keys in frontend variables or source control. Keep them in backend secret storage.

## Data and measurement integrity

- Saved campaign assets and scorecards are private to the authenticated account through RLS.
- The current Growth Scorecard is manually entered; it is not live store attribution.
- A website inquiry is a request for a response, not marketing consent.
- Campaign drafts are not sent or published automatically.
- Contribution is distinct from gross revenue and ad-platform ROAS. Use complete costs and clearly disclose missing inputs.
- Generated buyer insights may organize owner-provided inputs and general structured context; they do not establish independent customer research or prove demand.

## Database migration safety

Production migrations are ordered and reconciled. The inventory-access restoration migration was applied after the first retirement migration; the current correction therefore adds a later re-revocation migration rather than rewriting applied history. The single-Pro migration is staged after that. Do not use an unrestricted `supabase db push`; apply only the reviewed ordered migrations after CI passes and verify grants, RLS, plan constraints and quota RPCs directly in production.

See [database migration reconciliation](docs/database-migration-reconciliation.md) for the current applied ledger and exact post-migration checks.
