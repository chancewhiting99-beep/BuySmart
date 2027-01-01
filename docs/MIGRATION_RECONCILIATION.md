# BUY SMART production migration reconciliation

**Project:** `tunexspwrroyssgdwaqs` (BUY SMART, `us-east-2`)
**Checked:** 2027-01-01
**State:** read-only recovery completed from `supabase_migrations.schema_migrations`; no production migration or schema changes applied.

## Verified counts

- Supabase reports **30 applied migration versions**.
- On `feature/paddle-live-billing`, the repository now tracks **30 applied migration SQL files** plus **3 unapplied staged migrations** (`20270101160000_paddle_live_billing.sql`, `20270101170000_paddle_adjustment_events.sql`, and `20270101180000_private_billing_rls_hardening.sql`):
  - **22** tracked files have exact version matches in Supabase (the original **8** exact matches on `main` plus the **14** applied migrations recovered verbatim from `supabase_migrations.schema_migrations`).
  - **8** tracked migration names exist in Supabase with matching SQL bodies, but the version timestamp in the repository filename differs from the applied version.
- The 3 staged migrations (`20270101160000_paddle_live_billing.sql`, `20270101170000_paddle_adjustment_events.sql`, and `20270101180000_private_billing_rls_hardening.sql`) exist only on the feature branch and remain **unapplied**.

The counts reconcile: 22 exact matches + 8 timestamp mismatches = 30 applied production migrations.

## Fourteen applied migrations recovered from `supabase_migrations.schema_migrations`

All 14 applied migrations that were missing from repository history had their original SQL statements stored in `supabase_migrations.schema_migrations`. Each was exported read-only and added to `supabase/migrations/` under its exact applied version and name:

| Applied version | Applied migration name | Repository filename |
|---|---|---|
| `20261230234915` | `buysmart_initial_core_schema` | `20261230234915_buysmart_initial_core_schema.sql` |
| `20261230234925` | `protect_user_reported_evidence` | `20261230234925_protect_user_reported_evidence.sql` |
| `20261230234936` | `tighten_function_permissions_and_indexes` | `20261230234936_tighten_function_permissions_and_indexes.sql` |
| `20261230235300` | `deal_calculation_rate_limit` | `20261230235300_deal_calculation_rate_limit.sql` |
| `20261230235318` | `remove_unneeded_client_callable_quota_rpc` | `20261230235318_remove_unneeded_client_callable_quota_rpc.sql` |
| `20261231000145` | `least_privilege_client_table_grants` | `20261231000145_least_privilege_client_table_grants.sql` |
| `20261231000239` | `revoke_future_client_sequence_grants` | `20261231000239_revoke_future_client_sequence_grants.sql` |
| `20261231000519` | `protect_unverified_comparable_evidence` | `20261231000519_protect_unverified_comparable_evidence.sql` |
| `20261231000609` | `restrict_comparable_evidence_client_inserts` | `20261231000609_restrict_comparable_evidence_client_inserts.sql` |
| `20261231001012` | `restrict_trigger_helper_execution` | `20261231001012_restrict_trigger_helper_execution.sql` |
| `20261231010235` | `index_agent_hub_audit_and_verified_evidence` | `20261231010235_index_agent_hub_audit_and_verified_evidence.sql` |
| `20261231020037` | `add_agent_daily_usage_quota` | `20261231020037_add_agent_daily_usage_quota.sql` |
| `20261231020154` | `harden_agent_quota_as_invoker` | `20261231020154_harden_agent_quota_as_invoker.sql` |
| `20261231023337` | `grant_authenticated_comparable_sales_insert` | `20261231023337_grant_authenticated_comparable_sales_insert.sql` |

## Eight timestamp mismatches (SQL bodies verified against production)

Each of the 8 timestamp-mismatched files on `main` was compared read-only against its applied `statements` in `supabase_migrations.schema_migrations`. Seven are character-for-character identical, and `agent_queue_leasing_and_retry_functions` differs only in formatting/whitespace (semantically identical):

| Applied version | Applied migration name | Repository filename | SQL comparison |
|---|---|---|---|
| `20261231035510` | `agent_queue_leasing_and_retry_functions` | `20261231035520_agent_queue_leasing_and_retry_functions.sql` | Semantically identical (whitespace only) |
| `20261231040203` | `free_plan_inventory_limit` | `20261231040200_free_plan_inventory_limit.sql` | Identical |
| `20261231040322` | `harden_free_inventory_limit` | `20261231040330_harden_free_inventory_limit.sql` | Identical |
| `20261231040422` | `use_invoker_for_inventory_guard` | `20261231040420_use_invoker_for_inventory_guard.sql` | Identical |
| `20261231043905` | `create_private_crm_contacts` | `20261231050000_create_private_crm_contacts.sql` | Identical |
| `20261231045043` | `create_private_website_inquiries` | `20261231051000_create_private_website_inquiries.sql` | Identical |
| `20261231045135` | `optimize_website_inquiry_owner_policies` | `20261231051100_optimize_website_inquiry_owner_policies.sql` | Identical |
| `20261231045151` | `cache_owner_jwt_inquiry_policies` | `20261231051200_cache_owner_jwt_inquiry_policies.sql` | Identical |

Similarly, the 8 exact-version files on `main` were verified against `supabase_migrations.schema_migrations`: 5 are character-for-character identical and 3 (`agent_activity_ledger`, `agent_activity_cost_precision`, `persistent_agent_queue_and_scheduler`) differ only in comments/whitespace.

These 8 filename timestamp mismatches remain untouched on this branch; do not run `supabase db push` without first aligning those 8 filenames or marking them repaired in the CLI migration history.

## Live schema observations relevant to Paddle

- The Supabase project is `ACTIVE_HEALTHY`.
- `private.billing_accounts` exists with `user_id` as its primary key and legacy Stripe customer/subscription/price columns.
- `private.billing_accounts` and `private.stripe_webhook_events` currently have RLS disabled and no RLS policies.
- The observed direct table grantees for those two private tables are only `postgres` and `service_role`; no direct `anon` or `authenticated` table privileges were returned by the privilege query. The Supabase table-inspection advisory flags RLS disabled as critical, but its claim of direct client table access is not supported by the grants observed. RLS should still be enabled as defense in depth.
- The deployed legacy `public.sync_billing_from_stripe(...)` function is `SECURITY DEFINER`, owned by `postgres`, and accesses the private tables. Do not use `FORCE ROW LEVEL SECURITY` without a separate dependency review.
- `public.account_entitlements` permits plan values `free`, `pro`, `power` and statuses `active`, `trialing`, `past_due`, `canceled`, `inactive`.

## Remaining pre-cutover steps

1. Decide whether to align the 8 timestamp-mismatched filenames with their applied version numbers before using Supabase CLI migration commands against production.
2. Set Paddle secrets in Supabase and Render (`PADDLE_API_KEY`, `PADDLE_WEBHOOK_SECRET`, `PADDLE_PRICE_PRO`, `PADDLE_BILLING_ENABLED`, and frontend `VITE_PADDLE_CLIENT_TOKEN` / `VITE_PADDLE_PRICE_PRO` as configured).
3. Apply the 3 staged migrations (`20270101160000_paddle_live_billing.sql`, `20270101170000_paddle_adjustment_events.sql`, and `20270101180000_private_billing_rls_hardening.sql`) in a controlled order after review.
4. Verify the live schema, function ownership and grants, duplicate/out-of-order webhook handling, tenant isolation, and customer portal ownership before deploying Paddle Edge Functions.

## Explicit non-actions

No migration was applied, renamed, repaired, replayed, or marked as resolved in production. No production table, policy, grant, index, function, or column was changed.
