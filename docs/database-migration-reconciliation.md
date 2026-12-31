# Supabase migration source-of-truth status

**Status: reconciliation required — do not run `supabase db push` or replay migrations yet.**

This repository currently contains 16 SQL migration files, while the connected Supabase project reports 30 applied migration-history entries. The current local files cover only the later portion of the history. Fourteen applied migrations are absent from the repository:

| Applied remote version | Applied migration name | Repository status |
|---|---|---|
| 20261230234915 | buysmart_initial_core_schema | Missing |
| 20261230234925 | protect_user_reported_evidence | Missing |
| 20261230234936 | tighten_function_permissions_and_indexes | Missing |
| 20261230235300 | deal_calculation_rate_limit | Missing |
| 20261230235318 | remove_unneeded_client_callable_quota_rpc | Missing |
| 20261231000145 | least_privilege_client_table_grants | Missing |
| 20261231000239 | revoke_future_client_sequence_grants | Missing |
| 20261231000519 | protect_unverified_comparable_evidence | Missing |
| 20261231000609 | restrict_comparable_evidence_client_inserts | Missing |
| 20261231001012 | restrict_trigger_helper_execution | Missing |
| 20261231010235 | index_agent_hub_audit_and_verified_evidence | Missing |
| 20261231020037 | add_agent_daily_usage_quota | Missing |
| 20261231020154 | harden_agent_quota_as_invoker | Missing |
| 20261231023337 | grant_authenticated_comparable_sales_insert | Missing |

Eight local filenames have timestamps that differ from the versions recorded as applied remotely. Their descriptive names correspond, but names alone are not proof that the SQL bodies are identical:

| Local filename timestamp | Applied remote version | Migration name |
|---|---|---|
| 20261231035520 | 20261231035510 | agent_queue_leasing_and_retry_functions |
| 20261231040200 | 20261231040203 | free_plan_inventory_limit |
| 20261231040330 | 20261231040322 | harden_free_inventory_limit |
| 20261231040420 | 20261231040422 | use_invoker_for_inventory_guard |
| 20261231050000 | 20261231043905 | create_private_crm_contacts |
| 20261231051000 | 20261231045043 | create_private_website_inquiries |
| 20261231051100 | 20261231045135 | optimize_website_inquiry_owner_policies |
| 20261231051200 | 20261231045151 | cache_owner_jwt_inquiry_policies |

## Required reconciliation procedure

1. Preserve the remote migration history as the record of what has already run.
2. Retrieve or reconstruct the SQL for each missing migration from trustworthy source history or verified schema/function definitions. Do not invent historical SQL.
3. Compare every timestamp-mismatched local SQL body against the live database objects and the intended applied change before renaming it.
4. Capture a reviewed schema baseline for new environments, separately from the historical migration ledger. A baseline must not be presented as the original historical migrations.
5. Validate a clean local database build from that baseline plus subsequent migrations, then verify the resulting schema, policies, grants, triggers and function definitions against production.
6. Only after reconciliation should a controlled migration workflow be enabled for future changes.

## Current safety rule

No migration replay, timestamp renaming, destructive schema operation, or automated database push is authorized by this status report. The production database remains the live authority until a verified, reproducible source history has been assembled.

## Follow-up audit — 2026-12-31

A fresh read-only inspection of the connected production project and the repository confirms the mismatch is not just a stale file listing:

- Production migration ledger: **30 applied versions**.
- Tracked `supabase/migrations` directory on `main`: **16 SQL files**.
- The repository's Git commit history for that directory contains 18 migration-file commits. It contains no tracked migration commits for the 14 missing versions listed above. The original SQL bodies therefore cannot currently be recovered from this repository's path history.
- The eight timestamp mismatches remain unresolved. Descriptive filenames are not enough to rewrite the migration ledger.

### What the live database currently confirms

Read-only catalog inspection found that the live definitions for the agent queue lease/retry functions and the free-inventory trigger function correspond to the behavior in the tracked local SQL files. This is useful evidence about current behavior, but it does not establish the exact historical SQL bytes or justify renaming migration files.

The live schemas for these four ecommerce-marketing foundation tables are present:

| Table | Current observed purpose | Tenant/access model |
|---|---|---|
| `growth_assets` | Saved campaign assets and campaign brief fields | RLS by `auth.uid() = user_id`; authenticated CRUD |
| `growth_campaign_metrics` | Campaign-period scorecard values and costs | RLS by owner; insert/update also verify the linked asset belongs to the same user |
| `crm_contacts` | Private contact list and manual follow-up dates | RLS by `auth.uid() = user_id`; authenticated CRUD |
| `website_inquiries` | Public contact form submissions | no anonymous table access; authenticated read/update/delete restricted to the BUY SMART owner; server function inserts |

The CRM currently has **no consent or suppression data model**. Its follow-up date is only a reminder; it is not an automated marketing permission. A website inquiry is not marketing opt-in. The proposed data model, send-time eligibility rules, failure-closed behavior and acceptance tests are specified in [consent and customer journeys](./consent-and-customer-journeys-spec.md). Consent-aware journeys must not be enabled until that design is implemented and tested.

The public inquiry form currently inserts through the service-role Edge Function. Its production implementation still has a count-then-insert rate limit and trusts `x-forwarded-for`; this remains a separate hardening item. CORS origin checks are not authentication.

### Current Supabase advisor findings

The direct advisor response currently reports:
- **Warning:** leaked-password protection is disabled in Supabase Auth. Enable it in the Supabase Auth security settings after reviewing the project-wide sign-up impact.
- **Informational:** RLS is enabled with no policies on `agent_work_items` and `agent_worker_heartbeats`. The tables have no `anon` or `authenticated` table grants and are intended for service-role worker access only; retain this isolation and verify grants whenever the worker design changes.

The general issue feed also returned three inquiry-policy initialization-plan warnings, but direct catalog inspection shows all three deployed policies use a scalar `select auth.jwt()` lookup, and the direct advisor output did not repeat those warnings. Treat them as stale/inconsistent issue-feed results, not as a confirmed current defect.

### Safe next steps

1. Preserve production as the authority while producing a complete, reviewed schema-and-security inventory.
2. Recover missing historical SQL only from a trustworthy backup, artifact, or external Git source. If unrecoverable, label the reconstructed schema as a new baseline; never manufacture old migration contents.
3. Reconcile the eight timestamp mismatches by reviewing the exact tracked SQL against live function/table/policy/trigger definitions and any available backups. Do not update migration history just because the current object appears similar.
4. Add the consent/suppression model as a new, separately reviewed migration only after a reproducible baseline path exists.
5. Test tenant isolation, consent enforcement, unsubscribe precedence, webhook idempotency and provider-disconnect behavior before any marketing send capability is activated.

**No production DDL, data mutation, migration replay, or migration-history edit was performed during this audit.**


## Fresh advisor review — 2026-12-31 23:55 UTC

A new direct advisor run surfaced additional findings and corrects the earlier interpretation that the inquiry policy warnings were stale:

- **Security warning:** leaked-password protection is disabled. This is an Auth project setting, not a database migration. It should be enabled after reviewing sign-up impact and current Supabase guidance.
- **Security informational:** `agent_work_items` and `agent_worker_heartbeats` have RLS enabled and no policies. Catalog review confirms neither table grants `anon` or `authenticated` access; service-role-only access is intentional. Do not add client policies merely to silence the lint.
- **Performance warning:** the advisor currently reports three `website_inquiries` policies (SELECT, UPDATE, DELETE) as re-evaluating auth/current-setting expressions per row. The previous statement that these findings were stale/inconsistent is withdrawn. Inspect exact live policy expressions and verify the advisor after any safe correction.
- **Performance informational:** `agent_outcomes_agent_activity_id_fkey` has no covering index. Existing `agent_outcomes` indexes cover other columns, not the foreign key. Assess join/delete patterns and add a narrow index only through a reconciled, reviewed migration.
- **Performance informational:** 12 indexes are currently reported unused. This is not proof they are unnecessary: low traffic, recent creation, or unexercised features can produce zero usage. Do not drop indexes based solely on this lint.
- **Legacy API exposure:** authenticated table grants and owner-scoped RLS remain on legacy reseller tables `inventory_items`, `marketplace_listings`, and `sourcing_opportunities`; `marketplace_search_audit` is also authenticated-readable under its owner policy. Their UI navigation is hidden, but their APIs are not decommissioned. Review dependencies, user-data retention and migration history before revoking grants or deleting anything.

These findings are observational only. No production schema, grant, policy, index, Auth setting or data was changed by this review.
