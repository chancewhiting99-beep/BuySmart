# BUY SMART production schema inventory

**Supabase project:** `tunexspwrroyssgdwaqs`  
**Region:** `us-east-2`  
**Inspection date:** 2027-01-01  
**Method:** read-only PostgreSQL catalog queries and Supabase metadata tools.

## Scope and limitations

This is a concise inventory of application-schema structure and security metadata. The inspection queried application table relations, columns and defaults, constraints, indexes, RLS flags, policies, triggers, table grants, function owners, security-definer flags and function definitions.

It is **not** a full schema dump, a backup, or a replacement for a verified `pg_dump --schema-only` artifact. It contains no customer row data or secrets. No DDL or data-changing SQL was run.

## Migration alignment

- Remote migration ledger: **30 applied versions**.
- Feature branch: **30 repository migration files matching those applied versions**, plus **3 staged Paddle/RLS migrations that remain unapplied**.
- Fourteen original applied SQL statements were recovered read-only from `supabase_migrations.schema_migrations`.
- Eight existing filename timestamps were aligned to the remote applied versions after SQL-body comparison: seven exact matches and one whitespace-only difference.
- The repository rename did not edit the remote migration ledger or production schema.

See [MIGRATION_RECONCILIATION.md](MIGRATION_RECONCILIATION.md) for the version-by-version evidence.

## Application relations

The inspected application schemas contain 19 tables:

### `public` — 16 tables

- `account_entitlements`
- `agent_activity`
- `agent_outcomes`
- `agent_work_items`
- `agent_worker_heartbeats`
- `comparable_sales`
- `crm_contacts`
- `evidence_verification_events`
- `growth_assets`
- `growth_campaign_metrics`
- `inventory_items`
- `marketplace_listings`
- `marketplace_search_audit`
- `profiles`
- `sourcing_opportunities`
- `website_inquiries`

All 16 public application tables reported RLS enabled.

### `private` — 3 tables

| Table | RLS | Policies | Observed direct table grantees |
|---|---|---|---|
| `agent_daily_usage` | Enabled | Owner-scoped select/insert/update | postgres, service_role, authenticated |
| `billing_accounts` | Disabled | None | postgres, service_role |
| `stripe_webhook_events` | Disabled | None | postgres, service_role |

No direct `anon` or `authenticated` table privileges were observed on the two legacy billing tables. The private schema grants USAGE to authenticated; that alone does not grant table access. Enabling RLS on the two legacy billing tables remains a defense-in-depth remediation staged in `20270101180000_private_billing_rls_hardening.sql`; it has not been applied.

## Billing and entitlement observations

- `public.account_entitlements` uses `user_id` as its primary key and contains `plan`, `status`, `current_period_end` and `updated_at`.
- Allowed plan values observed: `free`, `pro`, `power`.
- Allowed status values observed: `active`, `trialing`, `past_due`, `canceled`, `inactive`.
- `private.billing_accounts` still contains legacy Stripe customer, subscription and price columns.
- `public.sync_billing_from_stripe(...)` remains deployed as a postgres-owned SECURITY DEFINER function and writes to the shared entitlement table. Its active webhook configuration was not inspected here; do not assume it is inactive.
- No Paddle migration, webhook ledger, Paddle Edge Function or live checkout configuration was applied by this inspection.

## Advisor findings and policy cross-check

The Supabase issue report currently lists:
1. Leaked-password protection disabled.
2. Three performance warnings for owner-only `public.website_inquiries` policies.

A direct query of `pg_policies` showed each of the three owner-only policy expressions wrapping `auth.jwt()` in a scalar `SELECT`. That conflicts with the warning's description of per-row re-evaluation. Do not change these policies based only on that warning; rerun the advisor and inspect its current finding before proposing a change.

Leaked-password protection is an Auth configuration setting, not a database migration. It should be reviewed and enabled through a separately approved Auth configuration change.

## Next controlled steps

1. Review the three staged Paddle/RLS migrations against the current production schema and verify their function signatures, grants, ownership, event semantics and recovery plan.
2. Obtain the required Paddle account/domain approval and owner approval before creating live catalog entities or setting billing secrets.
3. Apply staged migrations only in an explicitly approved controlled release. Do not run an unrestricted `supabase db push` while the three unapplied migrations are present.
4. Validate signed webhook handling, event deduplication and ordering, entitlement transitions, customer portal ownership, and tenant isolation before enabling checkout.
5. Obtain and retain a proper schema-only backup through an approved export path before any production DDL.

## Refund cancellation follow-up

A fourth staged, unapplied migration, `20270101190000_paddle_refund_cancellations.sql`, records automatic subscription cancellations after approved full refunds. Apply it after the three earlier staged migrations and before deploying `paddle-webhook`.
