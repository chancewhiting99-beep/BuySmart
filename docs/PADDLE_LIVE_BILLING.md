# BUY SMART Paddle Live billing

**Current offer:** Free planning workspace plus one paid offer, **Pro at USD $19/month**, with 25 complete campaign kits per UTC calendar month.

**Current release state:** Paddle Live checkout is intentionally unavailable. The frontend shows the single Pro offer and a disabled checkout control. The Edge Function has a source-level release lock and requires both `PADDLE_BILLING_ENABLED=true` and `PADDLE_PRO_LIVE_CHECKOUT_APPROVED=true`. Do not remove the source lock or set the flags until all release gates below are independently verified and the owner separately approves activation.

## Current implementation contract

- New checkout accepts only `plan: "pro"` and `interval: "month"`.
- The only new-purchase price secret is `PADDLE_PRICE_PRO_MONTH`.
- The server retrieves that Paddle price and verifies it is active, USD 19.00, recurring monthly with frequency 1 before it could create a transaction.
- The source-level release lock currently prevents transaction creation even if environment flags were accidentally set.
- A signed subscription lifecycle webhook is the sole source of paid entitlements.
- All currently recognized legacy Starter, Pro annual, Advanced and Pro monthly price IDs are retained as optional webhook aliases and normalized to the single Pro entitlement. This protects any pre-cutover subscription from being unexpectedly downgraded. Do not delete old catalog prices or cancel old subscriptions without reviewing the external Paddle account.
- The Pro quota is 25 complete campaign kits per UTC calendar month, enforced by a service-role-only database RPC.
- Existing paid entitlements labelled Starter, Advanced or Power will be normalized to Pro by the pending migration, preserving their subscription status and billing period. The billing account and Paddle price references are retained.
- Refund/chargeback suspension, duplicate event handling, out-of-order event handling and the signed subscription lifecycle remain in place.

## Required secrets

Set secrets only in Supabase Edge Function Secrets. Never place secrets in GitHub, frontend variables, issue comments or ChatGPT messages.

| Secret | Purpose |
|---|---|
| `PADDLE_API_KEY` | Paddle Live server API access for price read, transactions (after release approval), and customer portal sessions |
| `PADDLE_WEBHOOK_SECRET` | Verify the exact raw webhook body and Paddle signature |
| `PADDLE_PRICE_PRO_MONTH` | The one active Pro USD $19/month recurring price |
| `PADDLE_BILLING_ENABLED` | Must remain false/unset until release |
| `PADDLE_PRO_LIVE_CHECKOUT_APPROVED` | Must remain false/unset until separately approved |
| `APP_ORIGIN` | `https://buy-smart-s6np.onrender.com` |

Optional legacy webhook aliases: `PADDLE_PRICE_STARTER_MONTH`, `PADDLE_PRICE_STARTER_YEAR`, `PADDLE_PRICE_PRO_YEAR`, `PADDLE_PRICE_ADVANCED_MONTH`, and `PADDLE_PRICE_ADVANCED_YEAR`. Keep any that are needed to recognize existing subscriptions. They are not valid new checkout offers.

The frontend Paddle client token is publishable and belongs in the Render build environment as `VITE_PADDLE_CLIENT_TOKEN`, but it is not required while checkout remains locked. Never expose `PADDLE_API_KEY`, `PADDLE_WEBHOOK_SECRET` or Supabase service-role credentials with a `VITE_` prefix.

## External account verification still required

The connected tools available in this session do not include a Paddle account connector. Therefore the external Live catalog, business verification, domain approval, notification destination, API scopes, price IDs and customer/subscription inventory have not been independently inspected. No live Paddle product or price has been created or changed by this correction.

Before activation, verify in the Paddle vendor dashboard:

1. Business verification is complete and the production domain is approved.
2. Exactly one new BUY SMART subscription price is active for Pro: USD $19.00, monthly, frequency 1, recurring.
3. The price ID matches `PADDLE_PRICE_PRO_MONTH` in Supabase.
4. The Live API key has only the scopes required for reading prices, creating transactions and customer portal sessions.
5. The Live notification destination is `https://tunexspwrroyssgdwaqs.supabase.co/functions/v1/paddle-webhook`.
6. The destination's signing secret matches `PADDLE_WEBHOOK_SECRET`; required subscription and adjustment events are subscribed.
7. The Paddle customer portal is configured for subscription management and payment-method updates.
8. The Render build has the correct publishable Live client token and the production origin matches the server CORS/redirect configuration.

## Release sequence

1. Merge the source correction only after all GitHub checks pass.
2. Apply the ordered, reviewed migrations after the repository correction is merged: first the inventory re-revocation migration, then the single-Pro migration. Do not replay or edit applied migration history and do not run an unrestricted `supabase db push`.
3. Deploy the updated `paddle-pricing-config`, `paddle-checkout`, `paddle-webhook`, and campaign entitlement functions with their exact shared dependencies.
4. Verify function versions, auth modes, signature handling, plan normalization, quotas, duplicate/out-of-order event handling, refund/chargeback suspension and customer portal ownership.
5. Confirm the checkout endpoint returns the explicit locked response and no transaction is created.
6. Complete a controlled end-to-end test in an approved test environment, including subscription activation, payment failure, past due, cancellation, refund and chargeback.
7. Only after all checks pass, obtain the owner's explicit approval for Live checkout. Remove the source-level lock in a separate reviewed release and set both release flags deliberately.
8. Verify the first real payment and corresponding signed webhook/entitlement before reporting revenue.

## Do not claim

- A deployed Edge Function does not prove Paddle credentials or catalog configuration.
- A price ID does not prove that the price is active or approved.
- A checkout completion browser event does not grant paid access.
- A Paddle subscription or successful payment must be verified from Paddle and the signed webhook.
- No BUY SMART revenue is verified until a real payment is independently observed.
