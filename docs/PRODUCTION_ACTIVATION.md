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
| `STRIPE_SECRET_KEY` | `stripe-checkout`, `stripe-webhook` | Use a Stripe **test-mode** key first. |
| `STRIPE_PRICE_PRO` | Stripe checkout/webhook | Test-mode recurring Price ID for Pro. |
| `STRIPE_PRICE_POWER` | Stripe checkout/webhook | Test-mode recurring Price ID for Power. |
| `STRIPE_WEBHOOK_SECRET` | `stripe-webhook` | Signing secret from the Stripe test-mode webhook endpoint. |

Supabase supplies its project URL, anon key and service-role key to Edge Functions as platform environment variables. Do not manually expose the service-role key to the browser.

Optional: `OPENAI_MODEL=gpt-6-luna` (the runtime already defaults to this model), and `APP_ORIGIN=https://buy-smart-s6np.onrender.com` (the checkout function already has this default).

## Stripe test-mode setup

1. In Stripe Dashboard, switch to **Test mode**.
2. Create one recurring test Price for Pro and copy its Price ID into `STRIPE_PRICE_PRO`. The owner-approved proposed Pro price is $19.00 USD/month. Configure an active recurring Stripe test Price with exactly that amount and interval. Power is not offered.
3. Add a webhook endpoint:
   `https://tunexspwrroyssgdwaqs.supabase.co/functions/v1/stripe-webhook`
4. Subscribe it to:
   - `checkout.session.completed`
   - `customer.subscription.updated`
   - `customer.subscription.deleted`
5. Copy the endpoint's signing secret into `STRIPE_WEBHOOK_SECRET`.
6. The checkout function rejects non-test Stripe secret keys and rejects any Price that is not active, USD $19.00/month, and test-mode. Use Stripe test cards only until checkout, webhook signature verification, entitlement activation, renewal/update, and cancellation have all been verified. Live mode remains disabled until separate explicit owner approval.

Do not switch to live mode or accept real payments until the owner explicitly approves the pricing, business/legal readiness, and live launch.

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
