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
