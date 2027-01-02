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
- `src/consent-eligibility.js` provides a pure, read-only, fail-closed eligibility evaluator. It rejects missing consent, wrong channel/purpose, revoked consent, active suppression, invalid evidence timestamps, incomplete grant evidence, tenant mismatch and missing destination details.
- Automated tests cover grants, no-consent cases, channel/purpose separation, revocation, timestamp ties, global suppression, unverified releases, manual releases, invalid evidence, tenant mismatch and migration access controls.

## Important limitations

- This is a recording and decision foundation, not legal certification that consent was validly obtained.
- A manually entered event is owner-recorded evidence, not independently verified recipient action. The source field is provenance metadata, not cryptographic proof.
- There is no provider webhook adapter, unsubscribe endpoint, email/SMS provider connection, segmentation engine, journey scheduler or send capability in this change.
- A suppression release does not by itself restore eligibility: the evaluator requires a fresh, evidenced consent grant after the release. The eligibility evaluator is not yet wired to a dispatch endpoint because no dispatch endpoint exists. No marketing message can be sent by this feature.
- CRM UI capture and customer-facing consent forms remain a follow-on step. Until that UI exists and the schema is safely deployed, this is not a complete customer workflow.

## Database rollout gate

The production Supabase migration history is unreconciled (30 applied entries versus 16 tracked historical files, with missing historical SQL and timestamp mismatches). This new migration is intentionally staged only. Do not apply it, replay historical migrations, or run `supabase db push` until a reproducible baseline and a reviewed release plan exist.

The migration is additive and does not modify existing contact records. It explicitly grants only SELECT/INSERT to authenticated users and service_role, enables RLS, and provides owner-scoped policies. It does not add any outbound messaging capability.

## Next acceptance gates

1. Reconcile or formally baseline production migration history.
2. Add tested CRM controls for recording grants, withdrawals, suppressions and documented releases.
3. Add a server-only eligibility operation that reads both ledgers atomically immediately before any future dispatch.
4. Test RLS with two distinct authenticated tenants against the live schema in a controlled environment.
5. Add provider-signed unsubscribe/complaint/bounce ingestion with signature verification and idempotency.
6. Only then consider a provider adapter; require explicit provider selection, least-privilege scopes, cost review, and a separate approval before any live send.
