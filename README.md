# BUY SMART

**Ecommerce marketing operations for independent online businesses.**

BUY SMART connects the core growth workflow:

**Offer → campaign assets → customer follow-up → measurement → contribution review → next campaign.**

It is a product for ecommerce and digital-product businesses, not a reseller sourcing or inventory product. Growth Studio is the primary authenticated workspace.

## Current product capabilities

- **Campaign Studio:** deterministic starter kits with positioning, landing-page copy, social drafts, email drafts, a digital-asset outline, a seven-day campaign plan, follow-up blueprint and measurement checklist.
- **Margin-Safe Promotion Planner:** calculates a maximum discount from owner-entered selling price, product cost, fees, fulfillment, other variable costs and target contribution.
- **Private campaign library:** saves campaign drafts to the authenticated account.
- **Growth Scorecard:** records manually entered visits, leads, clicks, orders, revenue, refunds, discounts, fulfillment, platform fees and marketing spend. Attribution is manual and not independently verified.
- **CRM & Leads:** private contact records, follow-up dates and an owner-only website inquiry inbox.
- **Buyer market insights:** structured buyer context, purchase triggers, desired outcomes, decision criteria, alternatives, constraints, objections and fit boundaries, with explicit evidence-basis labels and unknowns.

The campaign generator and buyer-insight checks are deterministic and run locally without a paid AI API. See [provider integration readiness](docs/provider-integration-readiness.md) for the actual in-product connection state, required scopes and safe rollout sequence. The current product does not automatically send email/SMS, publish social posts, synchronize a commerce store, execute behavior-triggered journeys or provide live store attribution. Campaign assets are drafts and require owner review.

AI agent features are not exposed in the primary navigation while their role definitions, costs and behavior are being aligned with the ecommerce marketing product. No AI request or provider spend is triggered by simply using Growth Studio.

## Product architecture

See [the ecommerce marketing system architecture](docs/ecommerce-marketing-system-architecture.md) for the target domain model, integration boundaries, security requirements and staged build plan. Consent and suppression requirements are specified in [the consent and customer-journeys design](docs/consent-and-customer-journeys-spec.md); that design is not yet deployed.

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

Never put service-role keys, provider secrets, Paddle Live API keys, Keepa keys or AI API keys in frontend variables or source control. Keep them in backend secret storage.

## Data and measurement integrity

- Saved campaign assets and scorecards are private to the authenticated account through RLS.
- The current Growth Scorecard is manually entered; it is not live store attribution.
- A website inquiry is a request for a response, not marketing consent.
- Campaign drafts are not sent or published automatically.
- Contribution is distinct from gross revenue and ad-platform ROAS. Use complete costs and clearly disclose missing inputs.

## Database migration safety

The connected Supabase project has migration-history drift: 30 applied remote entries versus 16 repository migration files, including missing historical entries and timestamp mismatches. Do not run `supabase db push`, replay migrations or rename historical files until the ledger and live schema have been reconciled.

See [database migration reconciliation](docs/database-migration-reconciliation.md). The production database remains the live authority until a reviewed, reproducible baseline and subsequent migration chain are established.
