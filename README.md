# BUY SMART

**Turn more product interest into repeatable, measurable revenue.**

BUY SMART is an ecommerce marketing product and growth-operations studio for independent ecommerce sellers and digital-product businesses. It creates coordinated campaign and digital-asset drafts, maps consent-based follow-up workflows, and tracks campaign contribution. Growth Studio is the primary authenticated workspace. Legacy sourcing and inventory modules are not the product's positioning and are being retired or isolated from the primary navigation. The frontend is a Vite static site backed by Supabase Auth, Edge Functions, and Postgres.

## Growth Studio

The authenticated Growth Studio includes a Margin-Safe Promotion Planner that calculates the maximum discount after product cost, channel fees, shipping, other variable costs and a target contribution. It also generates a positioning statement, landing-page copy, three social drafts, a three-email sequence, a digital-product or lead-magnet outline, a seven-day campaign plan, a follow-up automation blueprint, and a measurement checklist. Campaign kits can be copied or saved privately in `public.growth_assets`.

The Margin-Safe Promotion Planner calculates the maximum discount from selling price, product cost, channel fee, shipping, other variable costs and target contribution. The Growth Scorecard records manually entered campaign-period visits, leads, clicks, orders, revenue, refunds, discounts, fulfillment costs, platform fees, and marketing spend. It calculates conversion rates and contribution. Until store and analytics connectors are configured, these figures are user-entered and must not be represented as independently verified attribution.

The starter generator is deterministic and runs without paid AI API calls. Optional AI refinement remains gated by provider credentials and an approved budget. Campaign publishing, email/SMS sending, customer outreach, and ad spend are not performed automatically.

Database changes are tracked in `supabase/migrations/20261231041919_create_growth_assets.sql` and `supabase/migrations/20261231042139_create_growth_campaign_metrics.sql`.

## Local development

1. Copy `.env.example` to `.env` and set `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY`.
2. Run `npm install`.
3. Run `npm run dev`.
4. Run `npm run build` to create `dist/`.

## Supabase Auth setup

Email/password sign-in and account creation use the existing Supabase project. The app validates JWT claims with `auth.getClaims()`, confirms the user with `auth.getUser()`, and keeps the workspace behind a client-side route guard (`#/app`; unauthenticated users are redirected to `#/login`). Supabase sessions persist and refresh automatically.

In Supabase Dashboard → Authentication → URL Configuration:

- Set the Site URL to the production app origin: `https://buy-smart-s6np.onrender.com`.
- Add `https://buy-smart-s6np.onrender.com` to Redirect URLs.
- Add `http://localhost:5173` for local Vite development.

In Authentication → Sign In / Providers, keep Email enabled. Keep email confirmation enabled for production and ensure the project's email delivery/SMTP configuration can deliver confirmation messages.

## Render static-site settings

- Build command: `npm install && npm run build`
- Publish directory: `dist`
- Environment variables: `VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY`

Never put service-role keys, Stripe secrets, Keepa keys, or OpenAI API keys in frontend environment variables or this repository. Those belong in backend secret storage.

## Evidence integrity

Amazon catalog and price-history results from Keepa are not eBay completed-sale evidence. Keep verified sold evidence separate from asking prices and estimates.

## Marketplace scenario comparison

The Deal Calculator includes a three-scenario comparison. The user enters each marketplace/channel name, fee rate, and seller-paid shipping assumption. BUY SMART applies the same item purchase price, expected sale price, packaging, promotion, and returns allowance to each scenario, then ranks estimated profit and displays ROI, break-even, and BUY/REVIEW/PASS screening status.

These are user-entered assumptions, not live platform fee schedules, demand signals, sell-through estimates, or completed-sale evidence. Users must verify current category-specific platform terms and their own shipping/payment costs. The base calculator scenario remains the one saved to inventory; comparison scenarios are not silently persisted.

## Maximum buy price and downside check

The public homepage includes a free, no-sign-in purchase-ceiling calculator. It calculates the maximum purchase price after the entered sale price, marketplace fee, shipping, other costs, and target profit. It also shows a 15% lower-sale-price scenario so a reseller can see how the purchase ceiling changes under downside pressure. These are scenario calculations from user inputs, not market-price verification or a sale-probability prediction. The stricter downside ceiling can be used as a walk-away rule.

## Explainable deal risk score

The private sourcing review displays a 100-point screening score with five visible components: profit/ROI fit (30), downside resilience under a 15% lower sale-price scenario (20), verified evidence quantity and price consistency (25), alignment of the user's expected sale price with the verified-sale median (15), and recency of the newest verified sale (10). The score is a transparent heuristic, not a probability of sale, expected return, or guarantee. With no verified sale evidence, the score is explicitly labeled UNVERIFIED and capped at 44. The review shows the verified sale median and range and flags thin, stale, widely dispersed or price-misaligned evidence.


## AI agent runtime configuration

The project includes two authenticated Supabase Edge Functions: `buy-smart-agent-hub` (agent catalog and deterministic workflows) and `buy-smart-agent-runtime` (OpenAI Responses API analysis). The runtime is intentionally analysis-only: it does not publish campaigns, spend money, make purchases, change billing, or send messages.

To enable AI responses, add `OPENAI_API_KEY` as a Supabase Edge Function secret in the project dashboard. The runtime defaults to `OPENAI_MODEL=gpt-6-luna`; this can be overridden with an `OPENAI_MODEL` function secret. Never place the API key in Vite/Render frontend variables or commit it to Git. The OpenAI Platform API is separately usage-billed; configure an account budget/usage limits before enabling live requests. The runtime also enforces a per-user daily quota.

The UI agent selector must match the seven runtime IDs: `deal-analyst`, `inventory-manager`, `sourcing-scout`, `pricing-analyst`, `market-researcher`, `billing-operator`, and `account-monitor`. Provider-dependent agents remain gated until their required credentials and entitlements exist.
