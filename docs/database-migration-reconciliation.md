# Supabase migration and legacy-data status

**Status: historical migration ledger reconciled by version and name; one new reviewed migration is pending.**

A fresh read-only comparison on 2027-01-01 found:

- Connected production Supabase migration ledger: **37 applied entries**.
- Repository `supabase/migrations` on `main`: **37 SQL files**.
- All 37 applied versions and migration names match the 37 tracked filenames on `main`.
- The earlier report of 30 applied entries, 16 tracked files, 14 missing migrations and eight timestamp mismatches was based on an older repository snapshot and is withdrawn.
- This branch adds `20270102040000_retire_reseller_api_access.sql` as the next migration. It is not applied yet.

Version/name parity does not prove that every historical SQL file's bytes are identical to the SQL originally applied. Do not rewrite historical migrations, replay them, or use a blanket `supabase db push` as part of this product correction. Apply only the new migration through the reviewed migration workflow after the source PR passes CI and is merged.

## New migration: non-destructive reseller API retirement

The product is an ecommerce marketing workspace, not a reseller sourcing/inventory product. The customer frontend, agent hub and provider endpoints are being corrected accordingly.

The new migration revokes `PUBLIC`, `anon` and `authenticated` privileges on these six legacy tables:

- `inventory_items`
- `marketplace_listings`
- `marketplace_search_audit`
- `sourcing_opportunities`
- `comparable_sales`
- `evidence_verification_events`

It deliberately does **not** drop tables, delete rows, truncate data, remove RLS policies, or revoke `service_role` access. Tables and data remain available for audit/rollback, but the Supabase Data API will no longer expose these reseller workflows to customers.

Read-only production checks before this migration found **zero rows in all six tables**. The tables had owner-scoped RLS policies and authenticated grants. The only database function found referencing these table names was the inventory-limit trigger function attached to `inventory_items`; the trigger and function are retained but cannot be invoked by a customer through direct table access once grants are revoked. The legacy public buy-smart-app endpoint returns HTTP 410 instead of serving its embedded reseller application; the old Stripe checkout, Keepa and deal-calculator endpoints also return HTTP 410. The agent hub no longer calls them. The Stripe webhook remains as a legacy event receiver until the external Stripe account can be audited; the connected database contains no Stripe-specific tables and no account-entitlement rows.

The migration is idempotent with respect to grants and is non-destructive. After it is applied, verify the grants again and confirm that `service_role` retains the intended access.

## Current production billing facts

Read-only checks of the connected Supabase project found:

- No rows in `account_entitlements`.
- No rows in the private billing-account table.
- No rows in the Paddle webhook-event table.
- The applied migration ledger includes `20270102030000_paddle_three_tier_plans`; this historical schema change remains in migration history. The corrected application and Edge Functions use only Pro.
- These database facts do **not** prove the external Paddle account has no customers or subscriptions. No connected Paddle account was available for that audit.

BUY SMART's intended paid offer is one plan: **Pro, USD $19/month**. Paddle Live checkout must remain disabled until the actual Live price, client token, webhook destination, server secrets, domain approval, localized price preview and authenticated checkout-to-entitlement flow are independently verified, and the owner separately approves activation. No Paddle products or prices are created, changed, canceled or deleted by this source correction.

## Other outstanding production controls

- Supabase Auth leaked-password protection was reported disabled in the latest available advisor review. Enable only after reviewing project-wide sign-up impact.
- The public website-inquiry endpoint still needs a controlled valid inquiry-to-owner-inbox end-to-end test.
- The public inquiry rate limit remains count-then-insert and relies on the trusted proxy interpretation of `x-forwarded-for`; harden only after verifying the proxy contract.
- CRM follow-up dates are reminders, not marketing consent. No outbound email/SMS, social publishing, commerce synchronization or automated customer journey is active.
- The CRM owner-inbox authorization is owner-specific; team access needs a separately designed role/permission model.

## Safe application procedure

1. Merge the source PR only after all GitHub checks pass.
2. Confirm the merged migration file is exactly `20270102040000_retire_reseller_api_access.sql`.
3. Apply that migration alone to the connected production project; do not replay earlier migrations.
4. Re-query grants for the six tables. Confirm no `PUBLIC`, `anon` or `authenticated` table privileges remain and `service_role` access is preserved.
5. Re-query row counts to confirm no data was deleted or changed.
6. Deploy the updated Edge Functions only after Supabase type-check and source tests pass.
7. Verify the public site, authenticated app, retired API 410 responses, campaign generation and Pro entitlement denial/allow paths. Keep Paddle checkout disabled.

**No production DDL or data mutation has been performed by this review.**
