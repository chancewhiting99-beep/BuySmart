# Supabase migration and legacy-data status

**Status: production migration applied and independently verified.**

The connected production project now has **38 applied migration entries**. The repository has 38 tracked SQL migrations after this follow-up is merged. The retirement migration is recorded by Supabase as:

- Version: `20270102015729`
- Name: `retire_reseller_api_access`

The existing versions `20270102020000` and `20270102030000` had already been applied before the retirement change. Supabase recorded the new migration at `20270102015729`, so it appears between those existing versions when the ledger is sorted by version. The repository filename must match the exact applied version. Do not rename or replay the applied migration, and do not rewrite historical migrations or run a blanket `supabase db push`.

The earlier report of 30 applied entries, 16 tracked files, 14 missing migrations and eight timestamp mismatches was based on an older repository snapshot and is withdrawn. The 37 prior applied version/name pairs matched the 37 tracked files before this migration.

## Non-destructive reseller API retirement

The product is an ecommerce marketing workspace, not a reseller sourcing/inventory product. The customer frontend, agent hub and provider endpoints have been corrected accordingly.

Migration `20270102015729_retire_reseller_api_access` revokes `PUBLIC`, `anon` and `authenticated` privileges on these six legacy tables:

- `inventory_items`
- `marketplace_listings`
- `marketplace_search_audit`
- `sourcing_opportunities`
- `comparable_sales`
- `evidence_verification_events`

It deliberately does **not** drop tables, delete rows, truncate data, remove RLS policies, or revoke `service_role` access. Tables remain available for audit/rollback, but the Supabase Data API no longer exposes these reseller workflows to customers.

### Post-migration verification

Direct production queries after application confirmed:

- **Zero rows** in all six legacy tables.
- No table privileges for `PUBLIC`, `anon` or `authenticated` on any of the six tables.
- `service_role` retains its table privileges.
- RLS remains enabled on all six tables.
- Existing RLS policy counts remain: four each on `inventory_items`, `marketplace_listings`, `sourcing_opportunities` and `comparable_sales`; one each on `marketplace_search_audit` and `evidence_verification_events`.

The only database function found referencing these table names was the inventory-limit trigger function attached to `inventory_items`; the trigger and function are retained. The public legacy buy-smart-app endpoint is being retired with HTTP 410 instead of serving its embedded reseller application. The old Stripe checkout, Keepa and deal-calculator endpoints also return HTTP 410. The Stripe webhook remains as a legacy event receiver until the external Stripe account can be audited; the connected database contains no Stripe-specific tables and no account-entitlement rows.

No table or customer row was deleted by this migration.

## Current production billing facts

Read-only checks of the connected Supabase project found:

- No rows in `account_entitlements`.
- No rows in the private billing-account table.
- No rows in the Paddle webhook-event table.
- The applied migration ledger includes `20270102030000_paddle_three_tier_plans`; this historical schema change remains in migration history. The corrected application and Edge Functions use one new Pro offer, with old subscription price IDs accepted only for pre-cutover legacy webhooks.
- These database facts do **not** prove the external Paddle or Stripe accounts have no customers or subscriptions.

BUY SMART's intended new paid offer is one plan: **Pro, USD $19/month**. New checkout requires both `PADDLE_BILLING_ENABLED=true` and `PADDLE_PRO_LIVE_CHECKOUT_APPROVED=true`, plus a verified Live price. The second gate is a separate owner-controlled release flag and is not part of the old configuration. Do not enable either gate until the Live catalog, client token, webhook destination, server secrets, domain approval, localized price preview and authenticated checkout-to-entitlement flow are independently verified and the owner separately approves activation. No Paddle products or prices are created, changed, canceled or deleted by this source correction.

## Other outstanding production controls

- Supabase Auth leaked-password protection was reported disabled in the latest available advisor review. Enable only after reviewing project-wide sign-up impact.
- The public website-inquiry endpoint passed its automated availability check, but a controlled valid inquiry-to-owner-inbox end-to-end test remains outstanding.
- The public inquiry rate limit remains count-then-insert and relies on the trusted proxy interpretation of `x-forwarded-for`; harden only after verifying the proxy contract.
- CRM follow-up dates are reminders, not marketing consent. No outbound email/SMS, social publishing, commerce synchronization or automated customer journey is active.
- The CRM owner-inbox authorization is owner-specific; team access needs a separately designed role/permission model.

## Follow-up

1. Keep both checkout gates closed.
2. Deploy and verify the source-controlled Supabase Edge Functions, including the public legacy app retirement endpoint.
3. Confirm the Render deployment and production website checks remain green.
4. Audit the external Paddle and Stripe accounts before any billing activation or legacy cancellation.
