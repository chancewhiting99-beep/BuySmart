# BUY SMART Paddle Live billing

**Provider:** Paddle Billing (Live only). Stripe is not the selected provider.
**Offers:** Starter $9/month or $90/year; Pro $19/month or $190/year; Advanced $39/month or $390/year. All are recurring USD prices; annual prices equal ten monthly payments.
**State:** three-tier implementation staged on `integration/paddle-three-tier-pricing-v2` ([PR #27](https://github.com/chancewhiting99-beep/BuySmart/pull/27)); not deployed or activated. The earlier single-Pro Paddle foundation is already deployed.

## Architecture

- The authenticated `paddle-checkout` Edge Function verifies the Supabase user session, fetches the configured Paddle Live price for the requested plan and interval, confirms that it is active and matches the approved USD amount and monthly/annual billing cycle, then creates an automatically-collected transaction with server-owned `custom_data.user_id`.
- The function returns a Paddle transaction ID. The browser opens the official Paddle.js overlay using `Paddle.Checkout.open({ transactionId })`; the browser never chooses the price or user mapping.
- The frontend loads Paddle.js directly from `https://cdn.paddle.com/paddle/v2/paddle.js` and initializes it with the publishable `VITE_PADDLE_CLIENT_TOKEN` (a client-side token, not an API key). Keep `PADDLE_API_KEY` and `PADDLE_WEBHOOK_SECRET` server-side only.
- The unauthenticated `paddle-webhook` Edge Function verifies `Paddle-Signature` against the exact raw body and a per-destination secret, enforces the Paddle timestamp replay window, and accepts `subscription.created`, `subscription.updated`, `subscription.canceled`, `subscription.past_due`, and `subscription.paused` for the six configured Starter, Pro and Advanced prices, mapping each signed price ID to its corresponding entitlement tier. It acknowledges `customer.created`, `customer.updated`, and `transaction.completed` without granting access; only a signed subscription lifecycle event changes entitlements.
- The database migration adds Paddle identifiers and an event ledger in the private schema. A service-role-only RPC deduplicates event IDs and rejects stale out-of-order subscription events before updating `account_entitlements`.
- The new Paddle event ledger is created with RLS enabled, no policies, and no direct client or service-role table grants; the webhook uses the owner-privileged synchronization RPC.
- The webhook also accepts `adjustment.created` / `adjustment.updated` notifications. A second staged migration, `20270101170000_paddle_adjustment_events.sql`, adds the service-role-only `public.apply_paddle_adjustment(...)` RPC. It records each adjustment event once in `private.paddle_webhook_events`, maps the adjustment to an account by `paddle_subscription_id` (or by `paddle_customer_id` only when the adjustment has no subscription). If the mapping is not yet available, the RPC fails before recording the event so Paddle retries rather than the event being permanently discarded.
- Revocation rule implemented in code: the paid entitlement (Starter, Pro or Advanced) is suspended (plan `free`, status `inactive`) when an adjustment is `approved` and is either a `full` `refund`, a `chargeback`, or a `chargeback_warning`. The suspension is stored separately from Paddle's actual subscription status, survives later subscription lifecycle events, and clears the current entitlement period end. An older-delivered adjustment still creates the hold; event ordering cannot make a valid approved refund/chargeback disappear. Pending/rejected refunds, partial refunds, credits and reversals do not automatically change access. Paddle documents the adjustment `type` as nullable; a null type is conservatively treated as `partial`, never as a full refund. A reversed chargeback does not silently clear the hold; an explicit billing review/reinstatement path is required. The checkout endpoint also blocks suspended accounts so BUY SMART does not accept a new payment it cannot provision.
- After applying an approved full refund (`adjustment.created` or `adjustment.updated`, action `refund`, status `approved`, type `full`, with a `subscription_id`), the webhook cancels that Paddle Live subscription immediately through `POST https://api.paddle.com/subscriptions/{subscription_id}/cancel` with `{"effective_from":"immediately"}`. It skips subscriptions already canceled locally or previously canceled by this flow, and treats Paddle's 4xx already-canceled response as success. Chargebacks and chargeback warnings still revoke paid access but do not automatically cancel the subscription; review those manually. Partial refunds keep access and do not cancel.
- Cancellation results and failures are stored in `private.paddle_refund_cancellations` through service-role-only RPCs added by `20270101190000_paddle_refund_cancellations.sql`. Failures are also logged. The webhook still returns 200 after a cancellation failure; review `failed` and lingering `pending` rows and cancel those subscriptions manually in Paddle. A later duplicate or updated full-refund event retries a failed cancellation.

- **Owner policy decision still required:** whether partial refunds should reduce access and how a reversed chargeback should be reviewed. Current fail-closed behavior keeps a suspension in place until an explicit reinstatement workflow is built and authorized. No self-service reinstatement path exists yet. This handling is covered by source-level unit tests but has not been exercised against a live Paddle notification or a migrated database.
- Paid access is granted for `active` and `trialing` subscriptions while their current billing period is unexpired. Paddle explicitly recommends full access while an automatically-collected subscription is `past_due`; access is revoked when payment recovery moves it to `paused` or `canceled`. BUY SMART also caps a stale local `past_due` record at 30 days if a terminal webhook is missed.

## Required frontend configuration

Set `VITE_PADDLE_CLIENT_TOKEN` as a Render build environment variable. This is a publishable Paddle Live client-side token used only to initialize Paddle.js. It is safe to expose in browser code. Never put `PADDLE_API_KEY` or `PADDLE_WEBHOOK_SECRET` in a `VITE_` variable.

## Required Supabase Edge Function secrets

Set these in Supabase Dashboard > Edge Functions > Secrets. Never put them in Vite, Render public environment variables, GitHub, or chat.

- `PADDLE_BILLING_ENABLED`: set to `false` or omit during build and verification; only set to `true` after separate production activation approval.
- `PADDLE_API_KEY`: Paddle Live API key with only the required `price.read`, `transaction.write`, `customer_portal_session.write`, and `subscription.write` permissions. Also read by `paddle-webhook` to cancel fully refunded subscriptions.
- Six price secrets: `PADDLE_PRICE_STARTER_MONTH`, `PADDLE_PRICE_STARTER_YEAR`, `PADDLE_PRICE_PRO_MONTH`, `PADDLE_PRICE_PRO_YEAR`, `PADDLE_PRICE_ADVANCED_MONTH`, and `PADDLE_PRICE_ADVANCED_YEAR`.
- `PADDLE_WEBHOOK_SECRET`: signing secret for the Paddle notification destination pointing to `https://tunexspwrroyssgdwaqs.supabase.co/functions/v1/paddle-webhook`.
- `APP_ORIGIN`: `https://buy-smart-s6np.onrender.com`.

Supabase provides `SUPABASE_URL`, `SUPABASE_ANON_KEY`, and `SUPABASE_SERVICE_ROLE_KEY` to Edge Functions.

## Paddle Live account prerequisites

1. Complete Paddle business verification.
2. Submit and obtain approval for `buy-smart-s6np.onrender.com`.
3. Create the BUY SMART subscription product and six active recurring Live prices: Starter USD $9/month and $90/year; Pro USD $19/month and $190/year; Advanced USD $39/month and $390/year.
4. Create a live notification destination for the webhook URL above. Subscribe to `subscription.created`, `subscription.updated`, `subscription.canceled`, `subscription.past_due`, `subscription.paused`, `customer.created`, `customer.updated`, `transaction.completed`, `adjustment.created`, and `adjustment.updated`.
5. Store that destination's unique endpoint secret in `PADDLE_WEBHOOK_SECRET`.
6. Authorize the live Paddle MCP connection in Codex with `codex mcp login paddle-live`; keep approval prompts enabled. This MCP authorization is separate from BUY SMART's API credentials.

## Tier allowances

- Starter: 5 complete campaign kits per UTC calendar month.
- Pro: 25 complete campaign kits per UTC calendar month and Keepa Amazon US catalog/price-history research.
- Advanced: 100 complete campaign kits per UTC calendar month and Keepa Amazon US catalog/price-history research.
- Campaign-kit usage is enforced by a service-role-only database RPC. The new three-tier migration is staged after the already-applied lifecycle migration and must be reviewed before release.

## Migration gate

A fresh production Supabase migration-ledger read reports 35 applied versions, including the four Paddle foundation/refund migrations from `20270101160000` through `20270101190000` and the already-applied lifecycle migration `20270102000000_paddle_subscription_lifecycle_events.sql`. The new `20270102010000_paddle_three_tier_plans.sql` migration is staged on `integration/paddle-three-tier-pricing-v2` and is not applied. Review and explicitly approve this migration before applying it. Do not run an unrestricted `db push`.

A fresh Edge Function inventory shows the original `paddle-checkout`, `paddle-webhook`, `paddle-portal-session`, and `generate-growth-pack` functions active. The deployed checkout/webhook remain single-Pro versions. The new `paddle-pricing-config` function and updated six-price checkout/webhook/quota code are not deployed. The legacy Stripe checkout and webhook also remain active; do not remove them without a separate cutover plan.

## Release gates

- Review and apply the migration through the reconciled migration workflow.
- Set the secrets above in Supabase. Keep `PADDLE_BILLING_ENABLED=false` until every release gate is passed and the owner explicitly approves opening checkout.
- Deploy `paddle-checkout` with JWT verification enabled.
- Deploy `paddle-webhook` with JWT verification disabled; the handler authenticates via Paddle's signature.
- Deploy `paddle-portal-session` with JWT verification enabled so signed-in customers can manage subscriptions, invoices, and payment methods through Paddle's hosted portal.
- Register the Paddle Live notification destination and verify its signing secret.
- Run the production CI suite and verify authenticated checkout preparation without completing a purchase.
- Verify webhook signature, duplicate event, stale event, tenant ownership, unrelated-product filtering, and payment-recovery behavior.
- Verify `adjustment.created` / `adjustment.updated` handling for approved full refunds and chargebacks against Paddle in a controlled test, including duplicate delivery, delayed account mapping, out-of-order subscription events and the durable suspension gate. Record the owner's decision on partial refunds and reversed chargebacks.
- Build an explicit, audited reinstatement workflow before allowing suspended accounts to regain paid access or purchase again.
- Verify the authenticated customer portal session is generated for the signed-in account only; never cache temporary portal URLs.
- Before the first live Paddle subscription, confirm the legacy Stripe webhook cannot continue changing `account_entitlements` for the same user. The deployed Stripe webhook remains active today; its secret configuration is not visible through the available read-only inspection. Retire or isolate the Stripe webhook only after Paddle is verified and with separate explicit approval.
- Remove/deactivate legacy Stripe functions and secrets only after Paddle is configured and the replacement is verified.
- Only then publish the three-tier offer and invite customers. A real payment must be observed before revenue is reported.

## Explicitly not done

This three-tier branch has not created Paddle products or prices, changed Paddle account settings, initiated a transaction, changed the live database, deployed updated Edge Functions, or changed the production website. Existing Paddle foundation functions and migrations were already present in production when inspected.
