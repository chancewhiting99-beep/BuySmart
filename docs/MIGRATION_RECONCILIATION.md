# BUY SMART production migration reconciliation

**Project:** `tunexspwrroyssgdwaqs` (BUY SMART, `us-east-2`)
**Checked:** 2027-01-01
**State:** read-only recovery completed from `supabase_migrations.schema_migrations`; no production migration or schema changes applied.

## Initial recovery snapshot (historical; superseded by the live follow-up below)

The first read-only recovery snapshot reported **30 applied migration versions**. At that point, `feature/paddle-live-billing` tracked 30 applied migration SQL files plus three staged Paddle migrations. This historical snapshot is retained for audit context; use the later live follow-up section below for the current production count and deployment state.
  - **22** tracked files have exact version matches in Supabase (the original **8** exact matches on `main` plus the **14** applied migrations recovered verbatim from `supabase_migrations.schema_migrations`).
  - **8** tracked migration names exist in Supabase with matching SQL bodies, but the version timestamp in the repository filename differs from the applied version.
- At the time of that initial snapshot, the three Paddle foundation migrations listed above were staged and **unapplied**. The live follow-up below records their later application.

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

**Repository alignment completed on 2027-01-01:** all 8 files were renamed in Git to their exact applied version timestamps after their SQL bodies were compared with the production migration ledger. Seven were character-for-character identical; the queue-leasing file differed only in whitespace. The renamed files retain the same Git blob contents. This was a repository-only change; no production migration ledger entry was edited.

## Live schema observations relevant to Paddle

- The Supabase project is `ACTIVE_HEALTHY`.
- `private.billing_accounts` exists with `user_id` as its primary key and legacy Stripe customer/subscription/price columns.
- `private.billing_accounts` and `private.stripe_webhook_events` currently have RLS disabled and no RLS policies.
- The observed direct table grantees for those two private tables are only `postgres` and `service_role`; no direct `anon` or `authenticated` table privileges were returned by the privilege query. The Supabase table-inspection advisory flags RLS disabled as critical, but its claim of direct client table access is not supported by the grants observed. RLS should still be enabled as defense in depth.
- The deployed legacy `public.sync_billing_from_stripe(...)` function is `SECURITY DEFINER`, owned by `postgres`, and accesses the private tables. Do not use `FORCE ROW LEVEL SECURITY` without a separate dependency review.
- `public.account_entitlements` permits plan values `free`, `pro`, `power` and statuses `active`, `trialing`, `past_due`, `canceled`, `inactive`.

## Remaining pre-cutover steps

1. Review the three staged Paddle/RLS migrations against the current production schema and verify their SQL, function signatures, grants, ownership and rollback/recovery plan.
2. Complete Paddle business verification and domain approval; do not create live catalog entities or configure secrets until the release plan and owner approvals are complete.
3. Apply the three staged migrations (`20270101160000_paddle_live_billing.sql`, `20270101170000_paddle_adjustment_events.sql`, and `20270101180000_private_billing_rls_hardening.sql`) only in an explicitly approved, controlled release. Do not use an unrestricted `supabase db push` while these migrations are staged.
4. Deploy and verify the Paddle Edge Functions, webhook destination, customer portal ownership, duplicate/out-of-order event handling, tenant isolation and end-to-end billing with a controlled test before enabling checkout.

## Explicit non-actions

No migration was applied, renamed, repaired, replayed, or marked as resolved in production. No production table, policy, grant, index, function, or column was changed.


## Follow-up production catalog inventory — 2027-01-01

A second read-only catalog inspection was completed after the 14 missing migration statements were recovered. The remote migration ledger still reports 30 applied versions; the feature branch now contains exactly 30 matching applied-version migration filenames plus 3 staged, unapplied migrations. No migration was applied by this inspection.

The inspected application schemas contain 19 application tables: 16 in `public` and 3 in `private`. All 16 public application tables have RLS enabled. In the private schema, `agent_daily_usage` has RLS enabled; legacy `billing_accounts` and `stripe_webhook_events` remain RLS-disabled with no policies. Their observed direct table grants remain limited to `postgres` and `service_role`; no `anon` or `authenticated` table grants were observed. The staged hardening migration only enables RLS on those two legacy billing tables and has not been applied.

The read-only inventory covered application-table columns/defaults, primary and foreign keys/check constraints, indexes, policies, triggers, table grants, function ownership/security-definer flags and function definitions. This is a catalog inspection, not a downloadable `pg_dump` or a replacement for a fully reproducible schema backup.

Supabase's current issue report lists leaked-password protection as disabled and three performance warnings for owner-only `website_inquiries` policies. A direct `pg_policies` query shows the `auth.jwt()` expression already wrapped in a scalar `SELECT` in all three policies. Do not rewrite these policies based only on the warning; re-run the advisor and compare its current output before changing them. Enabling leaked-password protection is an Auth configuration change and remains a separate owner-approved security task.

## Refund cancellation follow-up

A fourth staged, unapplied migration, `20270101190000_paddle_refund_cancellations.sql`, records automatic subscription cancellations after approved full refunds. Apply it after the three earlier staged migrations and before deploying `paddle-webhook`.



## Live follow-up verification — 2027-01-01 (after the original inventory)

A fresh Supabase migration-ledger read reports **35 applied migrations**. The four Paddle foundation migrations and the subscription-lifecycle migration `20270102000000_paddle_subscription_lifecycle_events.sql` are applied in production:

- `20270101160000_paddle_live_billing`
- `20270101170000_paddle_adjustment_events`
- `20270101180000_private_billing_rls_hardening`
- `20270101190000_paddle_refund_cancellations`

The next migration, `20270102010000_paddle_three_tier_plans.sql`, is staged on `integration/paddle-three-tier-pricing-v2` and is not applied. It adds Starter/Advanced entitlement values and the server-side campaign-kit quota ledger while preserving the lifecycle and refund-suspension rules already applied in production. Apply it only after explicit release approval and review of the exact migration file.

A fresh Edge Function inventory shows 13 active functions. The deployed Paddle checkout, webhook, portal-session and campaign-generation functions are the original single-Pro foundation versions. They are not the new six-price Starter/Pro/Advanced implementation. The new public `paddle-pricing-config` function is not deployed. The legacy Stripe checkout and webhook functions also remain active; do not remove them without a separate migration/cutover plan.


## Current feature staging snapshot — 2027-01-02

Production has 35 applied versions, all matched exactly on current main. Main has one staged index migration (20270102020000). PR #36 adds five further migrations, versioned 20270102030000 through 20270102070000, all staged only and unapplied. Live growth schema and consent ledgers remain unchanged. CRM contact RLS and the id/email/phone columns were verified read-only.
