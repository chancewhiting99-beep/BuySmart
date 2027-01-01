# BUY SMART legal and policy publication checklist

**Status:** Internal release checklist. The three customer-facing documents in this directory are drafts only. No customer has accepted them and they are not effective.

## Required owner decisions

- [ ] Confirm the contracting seller is the owner's individual sole-trader identity and use the owner's verified legal personal name. Do not identify SavageDeals LLC or SIRRAVEX LLC as seller unless the owner later explicitly changes this instruction.
- [ ] Confirm business mailing address and customer support email.
- [ ] Confirm governing law and dispute venue with counsel.
- [ ] Approve policy effective date and versioning process.
- [ ] Approve refund approach, including whether a first-purchase refund window will be offered.
- [ ] Confirm cancellation method and support escalation route.
- [ ] Confirm whether customer-owned saved deliverables remain exportable after cancellation and define retention/deletion behavior.
- [ ] Confirm age eligibility and geographic availability.
- [ ] Confirm whether the Owner will permit user-submitted contact data and define the Owner's role as a controller/business, processor, or service provider for each applicable data flow.

## Product and operational verification

- [ ] Compare every feature statement in the Terms with the exact deployed production build.
- [ ] Confirm email/SMS remains draft-only until consent, suppression, unsubscribe, provider authorization, and send approval are implemented.
- [ ] Confirm social publishing, paid advertising, and store mutation are not represented as live capabilities.
- [ ] Confirm the CRM's current limitations are accurately disclosed; a contact record or inquiry is not marketing consent.
- [ ] Audit all data collected by Supabase Auth, database tables, Edge Functions, Render, application logs, monitoring, backups, and support.
- [ ] Inventory cookies, browser storage, analytics, pixels, and other tracking technologies.
- [ ] Inventory every production subprocessor, provider, processing purpose, data category, location, and retention period.
- [ ] Define and test account deletion, customer data export, retention exceptions, and backup expiration.
- [ ] Implement privacy-request intake, identity verification, response tracking, and appeals where required.
- [ ] Confirm security incident response and legal notification process.
- [ ] Verify Paddle's seller/merchant-of-record arrangement, required terms, customer disclosures, refund workflow, and privacy disclosures.
- [ ] Test cancellation, renewal, payment failure, past-due recovery, pause, cancellation, refund, dispute, and entitlement changes.
- [ ] Review and test the staged Paddle adjustment/refund/chargeback webhook handling before live checkout. The current code creates a persistent Pro-access suspension for approved full refunds, chargebacks, and chargeback warnings; partial refunds and reversals do not automatically change access, and no reinstatement workflow exists yet. Confirm this matches the approved customer refund policy and Paddle's actual event payloads.
- [ ] Ensure the checkout price, billing interval, cancellation language, and refund policy are identical across product UI, Paddle checkout, receipts, and policy pages.
- [ ] Ensure the live checkout remains disabled until all release gates pass and the owner separately approves activation.

## Legal review

Ask qualified counsel to review:
- Terms enforceability, consumer protection, warranty disclaimers, liability limits, indemnity, governing law, and venue.
- Privacy obligations under applicable federal, Illinois, other U.S. state, and international laws based on actual customer geography and processing.
- Controller/business versus processor/service-provider roles and data-processing agreements.
- Marketing, email/SMS, cookie/tracking, and contact-data requirements.
- Subscription auto-renewal, cancellation, refund, tax, and payment-provider disclosures.
- Accessibility, online consumer disclosures, and any industry-specific obligations based on the actual customer base.

## Publication process

1. Resolve every bracketed placeholder and every owner decision.
2. Complete the product, provider, cookie, data, retention, and billing audits.
3. Obtain legal review and record the approved policy versions.
4. Publish accessible Terms, Privacy, and Cancellation & Refund pages at stable public URLs.
5. Add links beside account creation, checkout, and billing controls; capture the accepted terms/policy version and timestamp where appropriate.
6. Ensure checkout consent language is clear and not preselected where affirmative consent is required.
7. Test the links and policy text on mobile and desktop.
8. Re-review policies whenever data collection, providers, pricing, billing, features, or jurisdictions materially change.

**Do not merge this checklist as evidence that the policies are legally approved. Do not enable Paddle checkout solely because these drafts exist.**
