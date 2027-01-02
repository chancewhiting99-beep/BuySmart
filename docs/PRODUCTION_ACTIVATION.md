# BUY SMART production activation

This document records the actual current product and release state. It is not an instruction to enable billing.

## Verified product direction

BUY SMART is an ecommerce marketing workspace, not a reseller sourcing or inventory workspace. The customer app has Growth Studio, CRM & Leads, and Plans & Billing. Legacy inventory, marketplace, sourcing, Keepa and deal-calculator workflows are retired. Historical tables and rows are retained for audit; the pending ordered retirement migration will revoke customer Data API access again after the temporary inventory grant is removed.

The offer is one paid plan: **Pro, USD $19/month**, including 25 complete campaign kits per UTC calendar month. The free workspace provides offer planning, manual scorecards and contribution checks.

## Current release safeguards

- The pricing UI shows only Pro at $19/month and keeps its checkout control disabled.
- The public pricing-config function returns only the Pro monthly price ID.
- The checkout Edge Function accepts only Pro monthly, validates the Paddle price amount/currency/cycle, and contains a source-level release lock.
- Checkout additionally requires both `PADDLE_BILLING_ENABLED=true` and `PADDLE_PRO_LIVE_CHECKOUT_APPROVED=true`.
- The signed Paddle webhook maps known legacy tier prices to the single Pro entitlement, so old subscriptions can continue receiving lifecycle updates.
- The database migration normalizes old Starter, Advanced and Power entitlement labels to Pro while preserving status and period end.
- No new checkout transaction can be created while the source lock remains true.

## External Paddle verification is outstanding

No Paddle account connector is available in this ChatGPT session. The external vendor dashboard has not been inspected. The following remain unverified: business verification, domain approval, Live product and price status, API scopes, API key validity, webhook destination/signing secret, customer portal configuration, and any existing Paddle customers or subscriptions.

Required secret names are documented in [PADDLE_LIVE_BILLING.md](./PADDLE_LIVE_BILLING.md). Do not paste secrets into ChatGPT or commit them to GitHub.

## Production release order

1. Ensure GitHub Actions tests, Edge Function type-check, Vite build and production contract checks pass for the source PR.
2. Merge the source PR.
3. Apply only the reviewed migrations in order, after merge: `20270102060000_retire_inventory_api_access`, then `20270102070000_single_pro_offer`. Verify grants, RLS, account-entitlement labels, quota behavior and RPC privileges directly after application.
4. Deploy updated Edge Functions with exact shared dependencies; verify active versions and `verify_jwt` settings.
5. Confirm the production website serves the new one-plan pricing and marketing-only workspace.
6. Confirm the checkout endpoint returns the locked 503 response without calling Paddle's transaction endpoint.
7. Complete the external Paddle Live audit and controlled end-to-end tests.
8. Keep checkout locked until the owner separately approves activation. Any unlock must be a distinct reviewed source change and explicit environment change.

## Additional checks still open

- Valid website inquiry must be tested end-to-end through owner inbox delivery; an endpoint health check alone does not prove email delivery.
- Supabase Auth leaked-password protection was previously reported disabled; review its account-wide sign-up impact before changing it.
- The legacy Stripe webhook remains for historical event handling until the external Stripe account is audited. Do not delete it or cancel subscriptions without checking the external account.
- No email/SMS sending, social publishing, store synchronization, automated journeys or live revenue attribution is active.
- No verified customer revenue has been observed. The first revenue milestone remains the first genuine dollar received.

## Evidence and non-actions

A production migration ledger and direct table-grant checks are used for database verification. The source correction does not create Paddle products/prices, initiate transactions, change external subscriptions, send customer messages or activate checkout.
