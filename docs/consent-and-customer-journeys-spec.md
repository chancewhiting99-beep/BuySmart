# BUY SMART consent, suppression and customer-journey specification

**Status: design specification only. Not deployed.** The production CRM currently stores contact details and reminder dates, but it does not have channel-specific consent or suppression records. No automated customer messaging may be activated until this specification is implemented, reviewed and tested.

## Product behavior

A CRM contact is not automatically a marketing subscriber. A public website inquiry is not marketing consent. A prior purchase is not blanket consent for every channel or purpose. Each outbound action must pass a fresh eligibility check immediately before dispatch.

Supported channels are initially `email` and `sms`. Supported purposes must be explicit (for example `marketing`, `transactional`, or `service_update`) and must never be inferred from a contact stage or source.

## Data model

### 1. Consent event ledger — `crm_contact_consent_events`

Append-only evidence of a person's channel- and purpose-specific permission.

| Field | Requirement |
|---|---|
| `id` | UUID primary key |
| `user_id` | Authenticated account owner; required |
| `contact_id` | FK to `crm_contacts`; same owner enforced |
| `channel` | `email` or `sms` |
| `purpose` | Controlled purpose key |
| `action` | `granted` or `revoked` |
| `source` | Controlled capture source: form, checkout, import, manual, provider_webhook |
| `consent_text` | Exact disclosure shown when consent was captured; required for grants |
| `policy_version` | Version of the disclosure and policy; required for grants |
| `occurred_at` | Timestamp of the action, captured server-side |
| `evidence` | Restricted JSON metadata such as form/version/provider event ID; never store unnecessary sensitive content |

Events are immutable. A withdrawal creates a new `revoked` event; it does not overwrite the original grant. A new grant after revocation must be a fresh affirmative action with new evidence.

### 2. Suppression event ledger — `crm_contact_suppression_events`

Append-only record of delivery restrictions.

- Owner and contact foreign keys.
- Channel and purpose scope.
- Action: `suppressed` or `released`.
- Reason: `unsubscribe`, `complaint`, `hard_bounce`, `manual_request`, `legal_requirement`, or `provider_block`.
- Source, provider event ID, and server timestamp.
- Unique provider event identity for webhook idempotency where available.

A complaint, hard bounce or legal block must not be silently cleared by importing a contact or creating a new campaign. Release is a separately audited action with reason and evidence. A channel-level global suppression overrides campaign membership.

### 3. Journey definitions and executions

Journey definitions are versioned and owner-scoped. Each version records:
- Trigger and event schema.
- Eligibility rules and required consent scopes.
- Wait steps and timezone behavior.
- Conditions and explicit exit criteria.
- Allowed action type and provider connection.
- Human approval requirement and active/pause status.

Executions record the journey version, contact, current step, state, scheduled time, idempotency key, attempts, provider message ID, and audit timestamps. State transitions are constrained: `queued → eligible_check → awaiting_approval → dispatching → sent`, with terminal `suppressed`, `cancelled`, `failed`, and `completed` outcomes. Retries must not create duplicate sends.

## Send-time authorization rule

Immediately before every email or SMS dispatch, the server must verify all of the following in one trusted backend operation:

1. Contact and journey belong to the same authenticated tenant.
2. The contact has a current, evidenced grant for the exact channel and purpose.
3. The latest relevant consent event is `granted`.
4. No active suppression applies at the channel, purpose, or contact-wide scope.
5. The contact has a deliverable address/number and has not been deleted.
6. The provider connection is active and authorized for this action.
7. The journey version is active, within its send window, and not paused.
8. Required human approval exists and is still valid.
9. Idempotency key has not already been dispatched.
10. Account-level quota and provider limits permit the action.

If any check is missing, ambiguous, stale or unavailable, fail closed and do not send. The UI must say why a contact is ineligible without exposing other tenants' information.

## Security and database rules

- RLS enabled on every new table.
- Tenant policies use `(select auth.uid()) = user_id` and verify the referenced contact belongs to the same user.
- Authenticated users may read their own records and append allowed events; no client UPDATE/DELETE on immutable evidence ledgers.
- Server-only provider credentials and webhook verification secrets.
- Verify webhook signatures, timestamp/replay windows, and provider event IDs.
- Never use user-editable JWT user metadata for authorization.
- No broad `SECURITY DEFINER` shortcut. Any privileged function must have a fixed search path, minimal grants, explicit tenant checks and reviewed advisor output.
- Provider adapters declare scopes, capabilities, cost implications, rate limits and disconnect behavior.
- Disconnecting a provider pauses journeys that depend on it; it must not silently fall back to another provider.

## Acceptance and security tests

1. A website inquiry alone is ineligible for marketing email and SMS.
2. A CRM contact with no consent event is ineligible.
3. Email consent does not authorize SMS; marketing consent does not authorize transactional or service messages.
4. A revoked consent blocks dispatch immediately, including queued journeys.
5. An unsubscribe webhook creates a suppression event idempotently.
6. A complaint or hard bounce blocks dispatch even if a later import marks the contact active.
7. Another tenant cannot read, append, modify or infer consent/suppression records.
8. A user cannot attach another tenant's contact to their consent event or journey.
9. Duplicate webhook deliveries do not duplicate events or outbound messages.
10. Provider timeout, missing connection, expired credentials, unknown consent state or unavailable suppression check all fail closed.
11. A paused journey cannot dispatch; a resumed journey rechecks consent at send time.
12. Audit history preserves the exact disclosure text/version and the event that changed eligibility.

## Implementation order

1. Finish the production schema/migration reconciliation and establish a reproducible baseline.
2. Implement and test immutable consent and suppression ledgers.
3. Implement server-side send-eligibility checks without any provider send capability.
4. Build journey definitions, preview mode and test contacts.
5. Add one provider adapter only after the owner selects it and its cost/permissions are reviewed.
6. Activate outbound sending only after explicit approval, test evidence, unsubscribe handling and production monitoring are in place.
