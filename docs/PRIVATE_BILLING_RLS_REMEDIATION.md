# Private billing table security remediation (prepared, not applied)

## Verified production state

Checked against Supabase project `tunexspwrroyssgdwaqs` on 2027-01-01.

- `private.billing_accounts`: RLS disabled; no policies.
- `private.stripe_webhook_events`: RLS disabled; no policies.
- The `private` schema grants USAGE to `authenticated`, but not `anon`.
- The only table-level grantees observed for both tables are `postgres` and `service_role`. Neither `anon` nor `authenticated` has table privileges.
- The existing `public.sync_billing_from_stripe(...)` function is SECURITY DEFINER and accesses these tables under its owner privileges.
- `service_role` is the intended backend-only operational role and bypasses RLS.

The earlier Supabase advisory wording that these tables are exposed to anon/authenticated overstates the observed table grants. The tables still need RLS as defense in depth, but the direct Data API exposure is not evidenced by the grants inspected.

## Intended access model

- No direct client read/write access for `anon` or `authenticated`.
- Backend-only access for `service_role`.
- Existing trusted database-owned SECURITY DEFINER functions continue to perform their narrowly scoped work.
- No permissive RLS policies are added. With RLS enabled and no policies, client roles are denied by default. Backend `service_role` bypasses RLS; database owner operations remain governed by PostgreSQL ownership rules.

## SQL prepared for controlled release

```sql
begin;

alter table private.billing_accounts enable row level security;
alter table private.stripe_webhook_events enable row level security;

revoke all on table private.billing_accounts from anon, authenticated, service_role;
revoke all on table private.stripe_webhook_events from anon, authenticated, service_role;

grant select, insert, update, delete on table private.billing_accounts to service_role;
grant select, insert, update, delete on table private.stripe_webhook_events to service_role;

commit;
```

The explicit service-role grants preserve ordinary backend DML while removing the previously observed TRUNCATE, REFERENCES and TRIGGER privileges. The client roles retain no direct table privileges. Existing database-owner SECURITY DEFINER functions continue to operate as their owner; do not add FORCE ROW LEVEL SECURITY because that could break those narrowly scoped functions.

## Release gate — do not run yet

The project currently has 30 applied migrations, while the repository's migration history is incomplete and mismatched. This SQL is therefore prepared as a release operation, not applied to production and not inserted into the current migration ledger. First reconcile the missing historical migration files and verify the complete DDL and function dependencies. Then create a reviewed, ordered migration, apply it once, and verify:

1. `relrowsecurity = true` for both tables.
2. No policies exist for either table.
3. `anon` and `authenticated` have no table privileges.
4. `service_role` retains SELECT/INSERT/UPDATE/DELETE.
5. Existing billing sync and webhook operations work using a controlled, non-customer test event.
6. Supabase security advisors are rerun.

Do not disable, drop, or otherwise modify the legacy Stripe function or tables as part of this change. Their retirement is a separate, later task after Paddle is proven and the owner explicitly approves it.


## Staged Paddle webhook ledger

The Paddle migration adds `private.paddle_webhook_events`. It will be created with RLS enabled, no policies, and no direct grants to `anon`, `authenticated`, or `service_role`. The webhook Edge Function calls the narrowly scoped `SECURITY DEFINER` RPC; it does not access the ledger through the Data API. The function is owned by `postgres`, and must not use `FORCE ROW LEVEL SECURITY`.

This staged behavior is not active in production because the Paddle migration has not been applied.
