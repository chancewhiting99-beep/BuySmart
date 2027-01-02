# Consent and suppression foundation — implementation record

**Status: staged in a draft branch only. Not applied to production and not enabled for outbound messaging.**

## What is implemented

- Two owner-scoped evidence ledgers:
  - `crm_contact_consent_events` records channel- and purpose-specific grants and withdrawals.
  - `crm_contact_suppression_events` records channel/purpose/global suppression and separately documented manual releases.
- Email and SMS are separate scopes. Purposes are explicit: marketing, transactional and service update.
- A grant requires the exact disclosure text and a policy version.
- Consent and suppression evidence is append-only for application roles: authenticated users receive SELECT and INSERT only, with no UPDATE/DELETE grants or policies.
- Tenant ownership is checked on every read and insert; an event cannot be attached to another user's contact.
- Provider webhook source values cannot be fabricated by authenticated client inserts. Provider-scoped event IDs have unique constraints in both ledgers for future idempotent webhook ingestion.
- Event timestamps are stamped by a database trigger, not trusted from browser input.
- Deleting a CRM contact nulls the event's contact link rather than deleting its evidence.
- `src/consent-eligibility.js` provides a pure, read-only, fail-closed reference evaluator. A service-role-only SQL operation, `public.evaluate_crm_contact_eligibility(...)`, performs the corresponding database-backed decision and returns the contact-owned destination only when eligible. It rejects missing consent, wrong channel/purpose, revoked consent, active suppression, invalid evidence timestamps, incomplete grant evidence, tenant mismatch and missing destination details.
- Automated tests cover grants, no-consent cases, channel/purpose separation, revocation, timestamp ties, global suppression, unverified releases, manual releases, invalid evidence, tenant mismatch and migration access controls.

## Important limitations

- This is a recording and decision foundation, not legal certification that consent was validly obtained.
- A manually entered event is owner-recorded evidence, not independently verified recipient action. The source field is provenance metadata, not cryptographic proof.
- There is no provider webhook adapter, unsubscribe endpoint, email/SMS provider connection, segmentation engine, journey scheduler or send capability in this change.
- A suppression release does not by itself restore eligibility: both evaluators require a fresh, evidenced consent grant after the release. The SQL operation is not wired to a dispatch endpoint because no dispatch endpoint exists. No marketing message can be sent by this feature.
- The signed-in CRM now has owner-operated controls to append consent grants/withdrawals and suppression/release events, plus a read-only recent-history view. A grant requires the exact disclosure text and policy version; a release requires owner-recorded evidence. These entries are explicitly marked manual/owner-recorded, not independently verified recipient actions.
- The UI remains unavailable until the staged migration is safely deployed. The UI does not create customer-facing consent forms, provider-signed events, automatic eligibility decisions, or message dispatch.

## CRM capture controls

- `src/consent-ledger.js` validates browser payloads before inserts. Consent grants require exact disclosure text and a policy version; withdrawals append a separate event without changing prior evidence.
- `src/crm.js` provides separate consent and suppression forms for each selected CRM contact and a read-only merged history table. Forms never update or delete ledger records.
- Suppression releases require a documented evidence note and are marked as manual. The evaluator still requires a fresh consent grant after release.
- The CRM history queries are tenant-filtered by the signed-in user; RLS remains the authoritative isolation boundary. If the migration is absent, the UI displays a clear unavailable message rather than pretending the feature is active.
- The CRM records are manual owner assertions. Do not represent them as proof of an independently captured checkbox, verified sender identity, or provider webhook.

## Server-side eligibility gate

- `public.evaluate_crm_contact_eligibility(user_id, contact_id, channel, purpose)` is a read-only `SECURITY DEFINER` function with a fixed `pg_catalog` search path. Its EXECUTE privilege is revoked from `public`, `anon` and `authenticated`, and granted only to `service_role`.
- It verifies contact ownership, uses the stored email/phone destination, requires the latest exact channel/purpose consent grant, evaluates all applicable suppression scopes independently, and requires fresh consent after every manual release.
- It does not send, queue or schedule messages. A future sender must call it immediately before dispatch and still honor provider-side suppression/webhook events.

## Read-only production preflight — 2027-01-02

- Live `crm_contacts` schema has `id`, `user_id`, `email` and `phone`, matching the RPC's assumptions.
- RLS is enabled on `crm_contacts`; SELECT, INSERT, UPDATE and DELETE policies all enforce `auth.uid() = user_id`.
- The new ledgers and RPC are not deployed. This is not a two-tenant runtime test of the new ledgers; that remains a release gate after deployment to a disposable/test database.

## Database rollout gate

**Updated read-only check (2027-01-02):** production reports 35 applied migrations. The `main` branch now has an exact version-and-name match for all 35 applied entries, plus one additional staged index migration (`20270102020000_index_agent_outcomes_activity_fk.sql`) that is not applied. The current consent feature branch is behind `main`: it does not yet contain the applied Paddle lifecycle migration `20270102000000_paddle_subscription_lifecycle_events.sql` or the separately staged index migration. The live `growth_campaign_metrics` table still has only its original columns; none of the three Growth Scorecard migrations or this consent migration is applied, and neither consent/suppression ledger table exists in production. This migration remains staged only. Sync the feature branch with current `main`, review the staged migration set, and obtain explicit release approval before applying anything. Do not replay historical migrations or run an unrestricted `supabase db push`.

The migration is additive and does not modify existing contact records. It explicitly grants only SELECT/INSERT to authenticated users and service_role, enables RLS, and provides owner-scoped policies. It does not add any outbound messaging capability.

## Next acceptance gates

1. Rebase/sync the feature branch with current `main`, including the applied Paddle lifecycle migration and any separately reviewed staged migration.
2. Complete authenticated owner and cross-tenant RLS tests for the CRM controls before enabling them in production.
3. Add a server-only eligibility operation that reads both ledgers atomically immediately before any future dispatch.
4. Test RLS with two distinct authenticated tenants against the live schema in a controlled environment.
5. Add provider-signed unsubscribe/complaint/bounce ingestion with signature verification and idempotency.
6. Only then consider a provider adapter; require explicit provider selection, least-privilege scopes, cost review, and a separate approval before any live send.
