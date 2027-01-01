# BUY SMART Privacy Policy

> **DRAFT FOR OWNER AND LEGAL REVIEW — NOT EFFECTIVE OR READY FOR PUBLICATION.**
>
> This draft is based on the current documented product architecture. It is not a completed data inventory or legal compliance certification. Verify actual production logs, analytics, cookies, subprocessors, retention, deletion, and account workflows before publishing.

**Proposed operator:** [OWNER'S VERIFIED LEGAL NAME], an individual sole trader operating BUY SMART (“Owner,” “we,” “us,” or “our”)  
**Service:** BUY SMART  
**Draft date:** January 1, 2027  
**Proposed effective date:** [DATE — OWNER TO APPROVE]  
**Privacy contact:** [PRIVACY EMAIL]  
**Mailing address:** [BUSINESS MAILING ADDRESS]

## 1. Scope

This Privacy Policy explains how the Owner may collect, use, disclose, and retain personal information when you visit the BUY SMART website, create an account, use the application, contact support, or otherwise interact with BUY SMART (the “Service”).

This draft applies to information processed by BUY SMART. Third-party websites and providers have their own privacy practices. Review their notices before connecting an account or completing payment.

## 2. Information we collect

The categories collected depend on the features you use and the systems actually enabled.

### A. Account and authentication information
- Email address and account identifier.
- Authentication and account-security events, such as sign-in timestamps and relevant session or diagnostic records.
- Account preferences and support communications.

Authentication is provided through the configured identity service. We do not ask you to send us your password or one-time authentication code through support.

### B. Business, offer, and campaign information
- Business or brand details, products, offers, pricing, audiences, buyer research, claims, proof, campaign drafts, landing-page copy, social and email drafts, launch plans, journey blueprints, and related files or notes you submit or save.
- Manual campaign scorecard values, costs, promotion assumptions, and other business measurements you enter.
- Saved assets and workspace records associated with your account.

### C. Customer/contact information you choose to enter
If you use CRM or inquiry features, you may submit names, email addresses, phone numbers, company details, source information, notes, tags, and follow-up dates about other people. You are responsible for providing required notices and having a lawful basis to submit this information. Do not upload sensitive personal information unless the Service expressly supports it and you have authority to do so.

### D. Payment and subscription information
Paddle is the planned payment provider. If checkout is activated, Paddle may process payment details, billing address, tax information, transaction records, and subscription information under its own privacy terms. BUY SMART may receive identifiers and subscription status needed to associate a payment with your account and provide or manage access.

The current implementation design keeps full payment-card details with the payment provider rather than BUY SMART. Verify this against the final live configuration before publication.

### E. Device, usage, and technical information
The hosting, authentication, security, and application systems may generate technical records such as IP address, browser/device characteristics, request timestamps, error reports, access logs, and feature usage needed to operate, secure, troubleshoot, and prevent abuse.

**Verification required:** confirm the actual fields, log sources, retention periods, analytics SDKs, cookies, local storage, and monitoring services in production. Do not publish a definitive cookie or analytics statement until that audit is complete.

### F. Support and communications
We collect information you choose to provide when you ask for help, report a problem, or communicate with us.

## 3. How we use information

Subject to applicable law, we may use information to:
- Create and authenticate accounts and provide the Service.
- Save, retrieve, and display your workspace and campaign materials.
- Generate and format campaign drafts and planning outputs from information you provide.
- Provide subscription access, process billing status, and support cancellation or account management through the payment provider.
- Respond to support requests and communicate important service, security, or policy notices.
- Protect accounts, enforce usage limits, detect abuse, investigate incidents, and maintain system reliability.
- Diagnose errors, maintain backups, and improve the Service.
- Comply with legal obligations and establish, exercise, or defend legal claims.

We do not use a CRM contact entry, website inquiry, or purchase alone as proof that a person consented to receive marketing messages. BUY SMART's current CRM does not yet implement the full channel-specific consent and suppression system described in its internal design specification.

## 4. How information is shared

We may share information with service providers that process it for us to host, authenticate, secure, support, or bill for the Service. The documented architecture includes:
- **Supabase** for database, authentication, and server-side functions.
- **Render** for application hosting and deployment.
- **Paddle**, if and when billing is activated, for payment and subscription services.

This list must be reconciled with the actual production subprocessor and infrastructure inventory before publication. Do not assume that a ChatGPT connector or development tool has access to BUY SMART customer data; such a connection is separate unless explicitly integrated into the deployed Service.

We may also disclose information:
- At your direction or with your authorization, such as when you connect a third-party provider.
- To comply with law, valid legal process, or lawful requests.
- To protect the rights, safety, and security of users, the Owner, or others.
- In connection with a merger, financing, acquisition, restructuring, or sale of assets, subject to applicable law.

We do not authorize service providers to use personal information for their own unrelated purposes. Actual provider terms and contractual restrictions must be confirmed.

## 5. Third-party integrations

A third-party account is not connected to BUY SMART merely because you connected that provider to ChatGPT, a browser, or a development tool. In-product integrations require a separate authorization flow and will be described in the interface when offered.

At present, the documented product inventory identifies email/SMS sending, social publishing, commerce/store synchronization, and paid-ad execution as not connected or not operational. Campaign drafts and journey blueprints do not themselves transmit data to those channels. Update this section before any such integration is enabled, including provider identity, data categories, scopes, purpose, retention, and disconnect behavior.

## 6. Cookies and similar technologies

The Service may use strictly necessary technologies for authentication, security, session continuity, and application operation. Analytics, advertising, or preference technologies must be identified here if they are deployed.

**Owner action required:** complete a production cookie and browser-storage audit; identify each technology, provider, purpose, duration, and consent requirement; implement any required consent controls; then replace this provisional section with the verified inventory. Do not claim that BUY SMART uses no cookies or tracking without evidence.

## 7. Data retention

We retain information for as long as reasonably necessary to provide the Service, maintain your account and saved materials, meet legal and accounting obligations, resolve disputes, enforce agreements, and protect security.

Different data types may have different retention periods. Billing and transaction records may need to be retained even after account closure. Security logs and backups may persist for a limited period after deletion from active systems.

**Owner action required:** define and publish concrete retention periods for account records, campaign assets, CRM contacts, inquiry records, support messages, application logs, billing references, backups, and deleted-account data. Do not promise immediate or complete deletion until backup and provider behavior have been verified.

## 8. Your choices and privacy rights

Depending on where you live and subject to applicable exceptions, you may have rights to request access to, correction of, deletion of, or a copy of personal information; to object to or restrict certain processing; or to withdraw consent where processing relies on consent.

You may submit a request to [PRIVACY EMAIL]. We may need to verify your identity and clarify the scope of your request. We will respond within the period required by applicable law. You may have a right to appeal a decision or contact your state or national data-protection authority.

If you entered information about another person into your workspace, that person may have rights in relation to their information. You are responsible for responding to requests concerning information you control and for using BUY SMART lawfully.

**Owner/legal action required:** identify which state privacy laws apply, whether the Owner meets their thresholds, whether the Service is a controller/business or processor/service provider for each processing activity, and the required request/appeal workflow. Add jurisdiction-specific notices and links where required. Do not claim that all statutory rights apply identically to every user.

## 9. Marketing communications

We may send account, billing, security, and service communications necessary to operate your account. Any optional promotional communications must have a lawful basis and include legally required opt-out mechanisms.

BUY SMART does not currently claim to send email or SMS campaigns on your behalf. Drafting a message or adding a contact to a CRM is not permission to send marketing. If outbound messaging is introduced, this Policy and the product's consent, suppression, unsubscribe, and provider controls must be updated before activation.

## 10. Security

We use technical and organizational safeguards intended to protect information, including authenticated access, account-scoped database controls, server-side handling of privileged credentials, and security monitoring appropriate to the Service.

No system can guarantee absolute security. You are responsible for using a strong, unique password where applicable, protecting your account, and notifying us promptly of suspected compromise.

**Owner action required:** verify the current production security controls, incident response process, encryption and backup configuration, access-review practices, and breach-notification obligations before making more specific security claims.

## 11. International processing

The Owner and its service providers may process information in countries other than the country where you live. Where required, we will use appropriate safeguards for international transfers and explain those safeguards in supplemental notices or contractual terms.

**Owner/legal action required:** confirm actual hosting, backup, support, and provider processing locations and applicable transfer mechanisms before publication.

## 12. Children

The Service is intended for adults and is not directed to children under 18. We do not knowingly seek to collect personal information from children under 18. If you believe a child has provided personal information, contact [PRIVACY EMAIL] so we can assess and take appropriate action.

## 13. Changes to this Policy

We may update this Policy as the Service, providers, or legal requirements change. We will post the revised version and update its effective date. We will provide additional notice where required by law.

## 14. Contact

Privacy questions or requests:

**[OWNER'S VERIFIED LEGAL NAME] / BUY SMART**  
Email: [PRIVACY EMAIL]  
Mail: [BUSINESS MAILING ADDRESS]

---

## Publication blockers and required verification

Before publishing:
1. Confirm the legal entity, address, privacy contact, effective date, and applicable jurisdictions.
2. Conduct a production data inventory covering Supabase, Render, Paddle, logs, cookies, analytics, backups, support, and every enabled integration.
3. Confirm controller/processor roles and execute required data-processing terms with providers.
4. Define retention and deletion periods and test account/data deletion, including backups and billing records.
5. Build and test privacy-request intake, identity verification, response, and appeal handling where required.
6. Review state privacy laws, Illinois requirements, federal consumer-protection obligations, and any other laws applicable to actual customers.
7. Update this Policy before enabling email/SMS, social, commerce, analytics, or advertising integrations.
8. Obtain qualified privacy counsel review.
