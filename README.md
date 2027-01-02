# BUY SMART

**Ecommerce marketing operations for independent online businesses.**

BUY SMART connects the core growth workflow:

**Offer → campaign assets → customer follow-up → measurement → contribution review → next campaign.**

It is a product for ecommerce and digital-product businesses, not a reseller sourcing or inventory product. Growth Studio is the primary authenticated workspace.

## Current product capabilities

- **Campaign Studio:** free offer planning and campaign-readiness checks, plus paid-plan campaign-kit generation: Starter includes 5 complete kits per calendar month, Pro includes 25, and Advanced includes 100. Pro and Advanced also include buyer and offer briefs, landing-page copy, social and email drafts, a seven-day launch calendar, customer-journey branches, tracking-event definitions and a buyer action guide.
- **Margin-Safe Promotion Planner:** calculates a maximum discount from owner-entered selling price, product cost, fees, fulfillment, other variable costs and target contribution.
- **Private campaign library:** saves campaign drafts to the authenticated account.
- **Growth Scorecard:** records manually entered visits, leads, clicks, orders, revenue, refunds, discounts, fulfillment, platform fees and marketing spend. Attribution is manual and not independently verified.
- **CRM & Leads:** private contact records, follow-up dates and an owner-only website inquiry inbox.
- **Buyer market insights:** structured buyer context, purchase triggers, desired outcomes, decision criteria, alternatives, constraints, objections and fit boundaries, with explicit evidence-basis labels and unknowns.

The full Pro campaign-kit generator runs securely on the server after the signed-in user's Pro entitlement is verified. The current generator does not require a paid AI API. Generated campaign assets are editable drafts, not validated market research, legal compliance determinations, verified customer proof or guaranteed outcomes. Owners must review claims and content before use.

The current product does not automatically send email/SMS, publish social posts, synchronize a commerce store, execute behavior-triggered journeys or provide live store attribution. Abandoned-checkout and post-purchase journey branches are planning deliverables only until trusted commerce events and authorized sending integrations are implemented. Email/SMS drafts are not sent. Campaign assets require owner review.

## Billing and release status

Paddle Billing is the selected payment provider. The original single-Pro Paddle foundation (checkout, webhook, customer portal and signature/refund handling) is present in Supabase as active Edge Functions, and the four foundation migrations are recorded in the live database. Those deployed functions still implement the original Pro-only offer; they are not the new three-tier checkout.

The Starter / Pro / Advanced implementation is staged in [PR #25](https://github.com/chancewhiting99-beep/BuySmart/pull/25). The approved USD price points are Starter $9/month or $90/year, Pro $19/month or $190/year, and Advanced $39/month or $390/year. It adds Paddle-localized monthly/annual pricing, server-verified recurring prices, signed webhook tier mapping, and server-enforced campaign-kit quotas of 5 / 25 / 100 per UTC calendar month.

The three-tier PR is not deployed. Its quota migration is not applied, the public pricing-config Edge Function is not deployed, and the six Live price IDs and client token have not been verified in this session. Paddle account settings and credentials are not accessible through a connected Paddle account tool here. The deployed checkout has a server-side activation gate, but its current secret value was not readable in this session. Do not advertise paid checkout as available until the Live account/domain, all six prices, credentials, webhook destination, migration, deployment, localized preview and authenticated checkout flow have been verified. No customer charge or subscription should be claimed unless independently verified in Paddle.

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

Never put service-role keys, provider secrets, Paddle Live API keys, Keepa keys or AI API keys in frontend variables or source control. Keep them in backend secret storage.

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
