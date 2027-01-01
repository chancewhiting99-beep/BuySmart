# BUY SMART production migration reconciliation

**Project:** `tunexspwrroyssgdwaqs` (BUY SMART, `us-east-2`)
**Checked:** 2027-01-01
**State:** read-only inventory only; no migration or schema changes applied.

## Verified counts

- Supabase reports **30 applied migration versions**.
- The repository's `main` branch contains **16 migration SQL files**.
- **8** tracked files have exact version matches in Supabase.
- **8** tracked migration names exist in Supabase, but the version timestamp in the filename differs from the applied version.
- **14** applied migrations have no matching source file in the repository.
- The Paddle Live migration `20270101160000_paddle_live_billing.sql` exists only on the feature branch and is **not applied**.

The counts reconcile: 8 exact matches + 8 timestamp mismatches = 16 tracked files; 8 exact matches + 8 timestamp mismatches + 14 source-missing applied migrations = 30 applied versions.

## Eight timestamp mismatches

| Applied version | Applied migration name | Repository filename |
|---|---|---|
| `20261231035510` | `agent_queue_leasing_and_retry_functions` | `20261231035520_agent_queue_leasing_and_retry_functions.sql` |
| `20261231040203` | `free_plan_inventory_limit` | `20261231040200_free_plan_inventory_limit.sql` |
| `20261231040322` | `harden_free_inventory_limit` | `20261231040330_harden_free_inventory_limit.sql` |
| `20261231040422` | `use_invoker_for_inventory_guard` | `20261231040420_use_invoker_for_inventory_guard.sql` |
| `20261231043905` | `create_private_crm_contacts` | `20261231050000_create_private_crm_contacts.sql` |
| `20261231045043` | `create_private_website_inquiries` | `20261231051000_create_private_website_inquiries.sql` |
| `20261231045135` | `optimize_website_inquiry_owner_policies` | `20261231051100_optimize_website_inquiry_owner_policies.sql` |
| `20261231045151` | `cache_owner_jwt_inquiry_policies` | `20261231051200_cache_owner_jwt_inquiry_policies.sql` |

These are version mismatches, not evidence that the migrations are unapplied. Do not rename the files or mark versions repaired without first verifying their SQL bodies and resulting schema.

## Fourteen applied migrations with no matching repository source

| Applied version | Applied migration name |
|---|---|
| `20261230234915` | `buysmart_initial_core_schema` |
| `20261230234925` | `protect_user_reported_evidence` |
| `20261230234936` | `tighten_function_permissions_and_indexes` |
| `20261230235300` | `deal_calculation_rate_limit` |
| `20261230235318` | `remove_unneeded_client_callable_quota_rpc` |
| `20261231000145` | `least_privilege_client_table_grants` |
| `20261231000239` | `revoke_future_client_sequence_grants` |
| `20261231000519` | `protect_unverified_comparable_evidence` |
| `20261231000609` | `restrict_comparable_evidence_client_inserts` |
| `20261231001012` | `restrict_trigger_helper_execution` |
| `20261231010235` | `index_agent_hub_audit_and_verified_evidence` |
| `20261231020037` | `add_agent_daily_usage_quota` |
| `20261231020154` | `harden_agent_quota_as_invoker` |
| `20261231023337` | `grant_authenticated_comparable_sales_insert` |

## Live schema observations relevant to Paddle

- The Supabase project is `ACTIVE_HEALTHY`.
- `private.billing_accounts` exists with `user_id` as its primary key and legacy Stripe customer/subscription/price columns.
- `private.billing_accounts` and `private.stripe_webhook_events` currently have RLS disabled and no RLS policies.
- The observed direct table grantees for those two private tables are only `postgres` and `service_role`; no direct `anon` or `authenticated` table privileges were returned by the privilege query. The Supabase table-inspection advisory flags RLS disabled as critical, but its claim of direct client table access is not supported by the grants observed. RLS should still be enabled as defense in depth.
- The deployed legacy `public.sync_billing_from_stripe(...)` function is `SECURITY DEFINER`, owned by `postgres`, and accesses the private tables. Do not use `FORCE ROW LEVEL SECURITY` without a separate dependency review.
- `public.account_entitlements` permits plan values `free`, `pro`, `power` and statuses `active`, `trialing`, `past_due`, `canceled`, `inactive`.

## Safe reconciliation plan

1. Preserve the current production migration ledger exactly as it is. Do not replay or rename migrations, edit the migration ledger manually, or run `supabase db push`.
2. Search repository history, deployment artifacts, backups, and prior working copies for the 14 missing SQL files and the original bodies of all 30 applied migrations.
3. For each of the eight timestamp mismatches, compare the repository SQL with the live schema and any recoverable applied SQL. Establish why the filename version differs before deciding how to represent it.
4. Generate a schema-only snapshot from the live database using an approved read-only export path, then compare it with a clean local reconstruction. Include tables, columns, defaults, constraints, indexes, triggers, functions, grants, RLS, policies, extensions, and sequences.
5. Have a database reviewer approve a baseline/reconciliation strategy. If original migration bodies cannot be recovered, document that limitation and use a reviewed baseline without pretending missing historical SQL was replayed.
6. Only after reconciliation, add and apply the staged Paddle migration and the prepared private-billing RLS remediation in a controlled order.
7. Verify the live schema, function ownership and grants, duplicate/out-of-order webhook handling, tenant isolation, and customer portal ownership before deploying Paddle Edge Functions.

## Explicit non-actions

No migration was applied, renamed, repaired, replayed, or marked as resolved. No production table, policy, grant, index, function, or column was changed by this inventory.


## Repository history search — 2027-01-01

Every branch and pull-request head in the GitHub repository was searched for migration files. The only migration files that have ever been committed are the 16 currently tracked on `main`, one superseded copy of `agent_activity_cost_precision` (`20261231034500`), and the staged Paddle migration. None of the 14 applied migrations listed above as missing source has ever existed in repository history, and no earlier version of the 8 timestamp-mismatched files used the applied version numbers.

Result: the missing SQL cannot be recovered from Git. Reconciliation still requires either the original SQL from another source (deployment artifacts, backups, or prior working copies) or a reviewed schema-only baseline exported read-only from the live database. Until then the staged Paddle migrations, including `20270101170000_paddle_adjustment_events.sql`, remain unapplied.
