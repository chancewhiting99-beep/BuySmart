# BUY SMART production activation checklist

This guide is for the account owner configuring provider credentials. Do not put secrets in GitHub, source files, issue comments, screenshots, or ChatGPT messages.

## Current verified baseline

- Render static site deploy is live.
- GitHub Actions CI passed: dependency install, six calculator tests, Vite production build, production HTTP 200, and unauthenticated rejection checks for five protected Edge Functions.
- Supabase reports all seven Edge Functions ACTIVE.
- Supabase security, performance, and health advisor checks currently report no warnings.
- The agent hub currently has four deterministic workflows active, two provider-gated roles, and one inactive scheduled-monitoring role. The seven specialist AI runtime profiles are analysis-only; they do not perform external actions.
- No customer revenue, successful paid checkout, verified marketplace purchase data, or authenticated provider call has been demonstrated.

## Where to configure Edge Function secrets

Open the project's [Supabase Edge Function Secrets page](https://supabase.com/dashboard/project/tunexspwrroyssgdwaqs/functions/secrets). Add the values there and click Save. Supabase's official guide confirms that production Edge Function secrets are set in the Dashboard or with the Supabase CLI. Do not add them to Render's public frontend environment or commit them to GitHub.

### Required secrets by feature

| Secret name | Used by | Notes |
|---|---|---|
| `OPENAI_API_KEY` | `buy-smart-agent-runtime` | Enables the seven AI analysis profiles. API usage is billed by OpenAI. |
| `KEEPA_API_KEY` | `keepa-search` | Enables Amazon US catalog/price-history search. Keepa token usage/plan limits apply; it is not eBay sold-comps data. |
| `PADDLE_API_KEY` | `paddle-checkout` | Paddle Live API key; keep it server-side. |
| `PADDLE_PRICE_PRO` | checkout and webhook | Active Paddle Live recurring price ID for USD $19.00/month. |
| `PADDLE_WEBHOOK_SECRET` | `paddle-webhook` | Unique signing secret from the Paddle Live notification destination. |

Supabase supplies its project URL, anon key and service-role key to Edge Functions. Never expose the service-role key to the browser.

`APP_ORIGIN` should be `https://buy-smart-s6np.onrender.com`.

## Paddle Live setup

1. Complete Paddle's business verification and obtain approval for the BUY SMART domain.
2. Create the BUY SMART Pro product and an active USD $19.00/month recurring price in Paddle Live.
3. Store a least-privilege Paddle Live API key as `PADDLE_API_KEY` and the live price ID as `PADDLE_PRICE_PRO` in Supabase Edge Function Secrets.
4. Create a live notification destination at:
   `https://tunexspwrroyssgdwaqs.supabase.co/functions/v1/paddle-webhook`
5. Subscribe to `subscription.created` and `subscription.updated`; store that destination's unique endpoint secret as `PADDLE_WEBHOOK_SECRET`.
6. Deploy the authenticated `paddle-checkout` and signature-authenticated `paddle-webhook` functions only after the migration reconciliation and Paddle schema migration are approved.
7. Authorize Codex's `paddle-live` MCP connection with `codex mcp login paddle-live`. Keep approval prompts enabled and begin with read-only access.

Do not publish the live checkout offer until the domain is approved, the legal/refund pages and customer terms are ready, entitlement enforcement is verified, and the webhook lifecycle is confirmed.

## Safe activation order

1. Configure OpenAI key only if the owner approves metered API usage. Start with low-volume manual tests; the runtime enforces a 10-call-per-user-per-UTC-day limit.
2. Configure Keepa only after confirming the current provider plan and token costs. Search is restricted to active Pro entitlements.
3. Configure Stripe test-mode keys, the single Pro recurring test price, and webhook signing secret.
4. Run an authenticated test using an owner-controlled test account. Verify checkout session creation, signed webhook delivery, idempotent entitlement sync, and cancellation.
5. Verify logs and account entitlements. Only then consider a separately authorized live-mode launch.

## Do not mark complete until

- Authenticated AI call succeeds and usage/cost is understood.
- Keepa query succeeds with provider token usage visible and no false claim of eBay sold comps.
- Stripe test checkout succeeds, webhook signature is accepted, and the correct test account entitlement changes exactly once.
- Cancellation/update events correctly change entitlement state.
- A real customer transaction is independently observed before claiming revenue.

## Important limitations

- A deployed function is not proof its provider is configured.
- A role catalog entry is not proof of an autonomous agent.
- The account monitor is not active until scheduled invocation and alert delivery are built and verified.
- No integration should place orders, spend money, contact customers, or modify billing without an explicit authorized workflow.
