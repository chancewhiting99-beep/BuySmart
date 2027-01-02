# BUY SMART production activation checklist

This guide is for the account owner configuring provider credentials. Do not put secrets in GitHub, source files, issue comments, screenshots, or ChatGPT messages.

## Current verified baseline

- Render static site deploy is live.
- The `main` branch CI has passed dependency install, Node tests, Vite production build, production HTTP checks, and protected-function auth checks.
- Paddle billing foundation PR #13 has been merged to GitHub. The new three-tier pricing work is being prepared in [PR #27](https://github.com/chancewhiting99-beep/BuySmart/pull/27) and is not deployed.
- Supabase currently reports 13 Edge Functions ACTIVE. `paddle-checkout`, `paddle-webhook`, `paddle-portal-session`, and `generate-growth-pack` are deployed at the original single-Pro foundation version; their presence does not mean three-tier billing is deployed or activated. `paddle-pricing-config` is not yet deployed.
- Latest Supabase checks flag leaked-password protection as disabled and three website-inquiry RLS policy performance warnings.
- Supabase's table inspector also flags `private.billing_accounts` and `private.stripe_webhook_events` because RLS is disabled. A separate live privilege query showed only `postgres` and `service_role` have direct table grants; no `anon` or `authenticated` table grants or RLS policies were found. The advisory's claim of direct client access is therefore not supported by the observed grants, but RLS should still be enabled as defense in depth after migration reconciliation. The prepared remediation is documented in `docs/PRIVATE_BILLING_RLS_REMEDIATION.md`; it has not been applied.
- The agent hub currently has four deterministic workflows active, two provider-gated roles, and one inactive scheduled-monitoring role. The seven specialist AI runtime profiles are analysis-only; they do not perform external actions.
- No customer revenue, successful paid checkout, verified marketplace purchase data, or authenticated provider call has been demonstrated.
- The live migration ledger now contains 35 applied migrations, including the four Paddle foundation/refund migrations (`20270101160000` through `20270101190000`) and the subscription-lifecycle migration (`20270102000000_paddle_subscription_lifecycle_events.sql`). The three-tier/quota migration `20270102010000_paddle_three_tier_plans.sql` is staged and unapplied. See [MIGRATION_RECONCILIATION.md](./MIGRATION_RECONCILIATION.md).

## Where to configure Edge Function secrets

Open the project's [Supabase Edge Function Secrets page](https://supabase.com/dashboard/project/tunexspwrroyssgdwaqs/functions/secrets). Add the values there and click Save. Supabase's official guide confirms that production Edge Function secrets are set in the Dashboard or with the Supabase CLI. Do not add them to Render's public frontend environment or commit them to GitHub.

### Required secrets by feature

| Secret name | Used by | Notes |
|---|---|---|
| `OPENAI_API_KEY` | `buy-smart-agent-runtime` | Enables the seven AI analysis profiles. API usage is billed by OpenAI. |
| `KEEPA_API_KEY` | `keepa-search` | Enables Amazon US catalog/price-history search. Keepa token usage/plan limits apply; it is not eBay sold-comps data. |
| `PADDLE_API_KEY` | `paddle-checkout`, `paddle-portal-session`, `paddle-webhook` | Paddle Live API key with `price.read`, `transaction.write`, `customer_portal_session.write`, and `subscription.write`; keep it server-side. |
| `PADDLE_PRICE_STARTER_MONTH`, `PADDLE_PRICE_STARTER_YEAR`, `PADDLE_PRICE_PRO_MONTH`, `PADDLE_PRICE_PRO_YEAR`, `PADDLE_PRICE_ADVANCED_MONTH`, `PADDLE_PRICE_ADVANCED_YEAR` | pricing config, checkout and webhook | Six active Paddle Live recurring price IDs matching $9/$90, $19/$190 and $39/$390 monthly/annual price points. |
| `PADDLE_WEBHOOK_SECRET` | `paddle-webhook` | Unique signing secret from the Paddle Live notification destination. |
| `PADDLE_BILLING_ENABLED` | `paddle-checkout` | Keep `false` or unset until separate production activation approval. |

Supabase supplies its project URL, anon key and service-role key to Edge Functions. Never expose the service-role key to the browser.

`APP_ORIGIN` should be `https://buy-smart-s6np.onrender.com`.

Set `VITE_PADDLE_CLIENT_TOKEN` in the Render static-site build environment. This is the publishable Paddle Live client-side token used by Paddle.js; it is safe to expose in browser code. Never put the API key or webhook secret in a `VITE_` variable.

## Paddle Live setup

1. Complete Paddle's business verification and obtain approval for the BUY SMART domain.
2. Create the BUY SMART subscription product and six active Paddle Live recurring prices: Starter $9/month and $90/year; Pro $19/month and $190/year; Advanced $39/month and $390/year. Do not enable checkout until the separate activation gate is approved.
3. Store a least-privilege Paddle Live API key as `PADDLE_API_KEY` and all six price IDs as the matching `PADDLE_PRICE_*` secrets in Supabase Edge Function Secrets.
4. Create a live notification destination at:
   `https://tunexspwrroyssgdwaqs.supabase.co/functions/v1/paddle-webhook`
5. Subscribe to `subscription.created`, `subscription.updated`, `subscription.canceled`, `subscription.past_due`, `subscription.paused`, `customer.created`, `customer.updated`, `transaction.completed`, `adjustment.created`, and `adjustment.updated`; store that destination's unique endpoint secret as `PADDLE_WEBHOOK_SECRET`.
6. Deploy the authenticated `paddle-checkout` and `paddle-portal-session` functions, plus the signature-authenticated `paddle-webhook`, only after migration reconciliation and the three-tier migration are approved.
7. If using Codex with the dedicated Paddle MCP server, authorize its `paddle-live` connection separately and keep approval prompts enabled. This ChatGPT session does not currently have a Paddle account connector.

Do not publish the live checkout offer until the domain is approved, the legal/refund pages and customer terms are ready, entitlement enforcement is verified, and the webhook lifecycle is confirmed.

## Safe activation order

1. Configure OpenAI key only if the owner approves metered API usage. Start with low-volume manual tests; the runtime enforces a 10-call-per-user-per-UTC-day limit.
2. Configure Keepa only after confirming the current provider plan and token costs. Search is restricted to active Pro and Advanced entitlements.
3. Keep `PADDLE_BILLING_ENABLED=false` while reviewing the staged implementation. Do not create live Paddle products, prices, notification destinations, transactions, or subscriptions without action-specific owner approval.
4. Apply only the reviewed `20270102010000_paddle_three_tier_plans.sql` migration after explicit release approval. The lifecycle migration is already applied. The four Paddle foundation migrations are already recorded as applied. Do not run an unrestricted `db push`.
5. After the account and domain are approved, configure least-privilege Live credentials, deploy the reviewed Edge Functions, and verify signed webhook processing, duplicate/out-of-order handling, entitlement transitions, and customer portal ownership without initiating a customer charge.
6. Keep checkout disabled until the owner separately approves activation.

## Do not mark complete until

- Authenticated AI call succeeds and usage/cost is understood.
- Keepa query succeeds with provider token usage visible and no false claim of eBay sold comps.
- Paddle Live price and domain are approved; required API scopes and secrets are verified without exposing their values.
- Paddle webhook signature, duplicate-event, stale-event, unrelated-product, and subscription lifecycle handling are verified.
- `adjustment.created` / `adjustment.updated` handling for approved full refunds and chargebacks is implemented and verified.
- `past_due` subscriptions retain access while Paddle's automatic payment recovery runs; `paused` and `canceled` subscriptions lose paid access. Customers can use the Paddle portal to update payment methods.
- Customer portal sessions are created only for the signed-in account and allow customers to manage billing.
- A real customer transaction is independently observed before claiming revenue.

## Important limitations

- A deployed function is not proof its provider is configured.
- A role catalog entry is not proof of an autonomous agent.
- The account monitor is not active until scheduled invocation and alert delivery are built and verified.
- No integration should place orders, spend money, contact customers, or modify billing without an explicit authorized workflow.
