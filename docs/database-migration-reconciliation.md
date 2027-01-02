# Supabase migration and legacy-data status

**Production was rechecked on 2027-01-01.** The connected BUY SMART project has **39 applied migration entries**. The repository correction branch adds two ordered, not-yet-applied migrations.

## Applied migration history

The applied ledger includes:

- `20270102015729_retire_reseller_api_access`
- `20270102020000_index_agent_outcomes_activity_fk`
- `20270102030000_paddle_three_tier_plans`
- `20270102050000_restore_inventory_api_access`

The temporary `restore_inventory_api_access` migration re-granted SELECT, INSERT, UPDATE and DELETE on `public.inventory_items` to `authenticated`. This is why the earlier report that all six reseller tables remained inaccessible became stale. The current production grants were rechecked directly: `authenticated` has those four privileges on `inventory_items`; no `PUBLIC`, `anon` or `authenticated` grants were returned for the other five legacy reseller tables. The six tables each currently contain zero rows.

Do not rename, edit or replay applied migrations. The correction branch adds:

1. `20270102060000_retire_inventory_api_access.sql` — re-revokes client privileges on `inventory_items` after the temporary restoration.
2. `20270102070000_single_pro_offer.sql` — normalizes paid entitlements to Pro, enforces the single Pro plan constraint and 25-kit UTC monthly quota, and restricts the Paddle sync RPC to Pro.

These migrations are **not yet applied**. Merge the source correction only after CI passes, then apply the two migrations in version order. Do not run an unrestricted `supabase db push`.

## Non-destructive reseller data retirement

BUY SMART is an ecommerce marketing workspace, not a reseller sourcing/inventory product. The customer UI is being reduced to Growth Studio, CRM & Leads, and Plans & Billing. The customer application no longer needs the inventory table.

The first retirement migration revoked client access on six tables, but migration `20270102050000_restore_inventory_api_access` restored authenticated access to `inventory_items`. The new `20270102060000` migration corrects that final state.

The intended post-migration grants are:

- No `PUBLIC`, `anon` or `authenticated` privileges on `inventory_items`, `marketplace_listings`, `marketplace_search_audit`, `sourcing_opportunities`, `comparable_sales` or `evidence_verification_events`.
- Preserve `service_role` privileges for audit/rollback.
- Preserve all six tables, rows, RLS settings and policies.
- No data deletion or table drops.

The old public reseller app, Keepa search, deal calculator and Stripe checkout source endpoints return HTTP 410. The legacy Stripe webhook remains available for historical events until the external Stripe account is audited. Do not cancel external subscriptions or remove provider configuration without inspecting the relevant external account.

## Current production billing facts

Direct production queries currently return:

| Table | Rows |
|---|---:|
| `public.account_entitlements` | 0 |
| `private.billing_accounts` | 0 |
| `private.paddle_webhook_events` | 0 |

The production migration ledger includes `20270102030000_paddle_three_tier_plans`; it remains part of applied history and is superseded by the new single-Pro migration. The current product offer is one intended plan: **Pro, USD $19/month, 25 complete campaign kits per UTC calendar month**.

The correction branch changes new checkout to accept only Pro monthly. All known legacy Starter, Pro annual and Advanced price environment names remain optional webhook aliases, and any recognized legacy subscription is normalized to Pro so existing customers are not downgraded. The migration also normalizes any old Starter, Advanced or Power entitlement rows to Pro without changing subscription status or period end.

New checkout remains locked by a source-level constant and additionally requires both `PADDLE_BILLING_ENABLED=true` and `PADDLE_PRO_LIVE_CHECKOUT_APPROVED=true`. The external Paddle account has not been inspected through a dedicated connector in this session. Live catalog status, business verification, domain approval, API scopes, secrets, notification destination, customer portal and any external customer/subscription inventory remain unverified. No Paddle products/prices were created or changed, and no transaction was initiated.

## Other outstanding production controls

- Supabase Auth leaked-password protection was previously reported disabled. Review project-wide sign-up impact before changing it.
- The public website-inquiry endpoint passed an automated availability check, but a valid inquiry-to-owner-inbox end-to-end delivery test remains outstanding.
- The public inquiry rate limit remains count-then-insert and relies on the trusted proxy interpretation of `x-forwarded-for`; harden only after verifying the proxy contract.
- CRM follow-up dates are reminders, not marketing consent. No outbound email/SMS, social publishing, commerce synchronization or automated customer journey is active.
- CRM owner-inbox authorization is owner-specific; team access needs a separately designed role/permission model.

## Required next verification

1. Pass CI for the source correction.
2. Merge the correction.
3. Apply `20270102060000`, then `20270102070000` only after reviewing their SQL and release order.
4. Re-query table grants, row counts, RLS, account-entitlement constraints, quota RPC output and function execute grants.
5. Deploy updated Edge Functions with exact dependencies and verify deployed versions/auth modes.
6. Keep Paddle checkout locked until the external Live account and full lifecycle are independently verified and the owner separately approves activation.
