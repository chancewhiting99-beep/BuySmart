# BUY SMART Revenue Engine — Foundation 1

## Objective

Create a measurable, evidence-based sales operating system for BUY SMART itself. The first increment connects public website inquiries to the private CRM and preserves an auditable history of pipeline activity.

This is a foundation, not a claim that the entire sales engine is automated or that revenue has been generated.

## Existing systems reused

- Render hosts the BUY SMART application.
- Supabase Auth and Postgres remain the source of truth for account and CRM data.
- The existing `crm_contacts` table remains the sales pipeline.
- The existing durable `agent_work_items` queue is reserved for future server-side workflows after a real worker and operational controls are verified.
- Paddle remains the payment provider; this change does not alter billing, prices, products, entitlements or checkout.
- GitHub Actions runs the existing test/build pipeline.

No new provider, paid API, subscription or external automation platform is introduced.

## Included in Foundation 1

### 1. Website inquiry conversion

The owner can convert a public website inquiry into a CRM contact. Conversion preserves the source inquiry ID and is protected by a unique partial index, so the same inquiry cannot create multiple CRM contacts.

The conversion:
- creates a new lead in the `new` stage;
- preserves the inquiry name, email, business and message as CRM notes;
- records the source as `website inquiry`;
- does not mark the inquiry as contacted;
- does not send a message;
- does not infer email or SMS marketing consent.

### 2. Immutable CRM activity history

The `crm_contact_events` ledger records:
- contact creation;
- meaningful contact edits (field names only, never field values);
- pipeline stage changes;
- follow-up scheduling and clearing.

The database trigger writes events server-side. Signed-in users can read only their own events. Client roles cannot insert, update or delete ledger rows. The event payload is deliberately restricted to non-PII metadata.

### 3. Conversion helper and tests

A pure helper validates and normalizes inquiry data before CRM conversion. Tests cover normalization, invalid identity data and exact source-inquiry matching.

## Security and data integrity

- Tenant ownership is enforced by CRM RLS and the event ledger's owner policy.
- The event trigger rejects CRM owner changes.
- A unique source inquiry index prevents duplicate conversions, including concurrent attempts.
- Event history is append-only for client roles.
- Deleting a contact leaves non-PII audit history with a null contact reference; deleting the account removes its events.
- No contact data is sent to an AI model or third-party provider by this feature.

## Explicitly not included

- No outbound email, SMS, social post or direct message.
- No marketing consent capture or automated journey activation.
- No purchased lead list, contact enrichment, scraping or unsolicited outreach.
- No automatic lead scoring or claims of purchase intent.
- No paid advertising or new provider spend.
- No live Paddle catalog, price, checkout, API key or webhook changes.
- No production database migration or deployment.

## Next increments

1. Add funnel event collection for landing-page visits, account creation, activation, checkout attempts and provider-confirmed payments, with clear source/attribution and deduplication.
2. Add owner-controlled sales tasks and due/overdue workflow visibility.
3. Verify the existing queue's worker execution path before scheduling autonomous tasks.
4. Reconcile Paddle pricing and payment records; only provider-confirmed payment events count as revenue.
5. Add one messaging provider only after channel-specific consent, suppression, unsubscribe, approval and delivery receipt controls are implemented.
6. Add acquisition channels only with a measured budget and explicit approval for spend or publication.

## Acceptance criteria

- A website inquiry can be converted into one CRM contact.
- Repeated conversion attempts do not create duplicate contacts.
- New CRM contacts generate a creation event.
- Stage changes and follow-up changes create distinct history events.
- Event rows are tenant-scoped and not client-editable.
- No outbound communication or billing mutation occurs.
- Existing Node tests, Vite production build and Supabase Edge Function checks pass.

## Operational truth

A queued job is not a completed workflow. A generated asset is not a published campaign. A checkout attempt is not a payment. Revenue is counted only from reconciled provider-confirmed collections net of refunds and relevant variable costs.
