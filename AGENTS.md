# BUY SMART — project operating instructions

## Product direction and customer promise
- BUY SMART is an ecommerce marketing product, not a reseller sourcing or profit workspace.
- Build a real, useful customer product. Paid customers must receive complete, usable deliverables—not empty templates, outline-only assets, fabricated research, demo analytics presented as real, or claims about integrations that have not been verified.
- Treat the proposed Pro offer as USD $19/month unless the owner explicitly changes it. Do not change published pricing or create a Paddle product/price without explicit owner approval.
- Design for merchants who may not yet have a store. Do not make a store purchase a prerequisite for useful planning work.
- Clearly label assumptions, illustrative examples, unknowns, and customer-supplied claims. Never invent proof, performance, customer results, product attributes, or legal compliance.

## Paddle integration — BUY SMART owner-approved live-only direction
- The owner explicitly directed a live/production-first Paddle integration and said not to use Paddle sandbox. Do not silently switch this project to sandbox or create sandbox resources. Explain material validation limitations caused by this choice.
- Before any Paddle code or account action, consult the current official Paddle documentation using the `paddle-docs` MCP server. Do not rely on stale SDK/API assumptions.
- Use the official Paddle SDK where it is supported by the actual runtime. BUY SMART uses Supabase Edge Functions (Deno/TypeScript) and a browser Vite application; do not install or import the Node SDK into a Deno function unless current official docs explicitly confirm compatibility. Prefer documented server-side API calls where no supported SDK exists.
- Use `paddle-live` only for the explicitly approved live integration. Confirm the target environment in the plan before any account operation.
- Never expose API keys, webhook secrets, access tokens, OAuth tokens, customer payment data, or private account identifiers in source, logs, commits, browser code, chat, or generated deliverables. Use server-side environment variables / Supabase secrets only.
- Verify webhook signatures against the unmodified raw request body using Paddle's current recommended verifier/helper before trusting or acting on any event. Reject invalid signatures, stale timestamps, duplicate events, and out-of-order state changes safely.
- Provision or revoke entitlements only from verified, deduplicated, authoritative subscription lifecycle events. Never grant paid access based on a browser redirect, query parameter, client-side claim, or unverified checkout completion.
- Make all billing operations idempotent. Handle renewals, past-due, paused, canceled, refunded, disputed, and access-expiry states according to current Paddle documentation and the agreed customer terms.
- The checkout kill switch `PADDLE_BILLING_ENABLED` must remain false until the owner explicitly approves activation after all release gates pass.
- Never create or modify live products/prices, subscriptions, transactions, refunds, discounts, customer records, notification destinations, or other live Paddle account resources without explicit, action-specific owner approval. Read-only inspection is preferred until then. A general request to build the integration is not blanket approval for financial or destructive account operations.
- Require explicit confirmation immediately before destructive or financially consequential live operations, including changing prices, archiving products, canceling subscriptions, issuing refunds, or initiating charges.
- Never use Stripe. Do not revive or add Stripe checkout dependencies.

## Billing, data, and migration safety
- Do not apply, replay, rename, repair, or rewrite production database migrations until the existing migration history is reconciled and the exact resulting schema has been reviewed.
- Inspect full table definitions, indexes, constraints, grants, RLS policies, and dependent functions before proposing billing schema changes.
- Keep privileged billing tables inaccessible to browser roles. Use narrowly scoped server-side functions and service-role access only where necessary.
- Enforce Pro entitlements on the server for every paid operation, export, and data access path. Hiding a UI control is not authorization.
- Do not claim billing, webhook delivery, entitlement provisioning, or customer access is operational until each has been tested and verified in the actual target environment.

## Customer deliverables and release quality
- Build the actual post-payment customer experience: onboarding, complete editable assets, practical instructions, reusable worksheets, exports, save/reopen, versioning where appropriate, and a clear support path.
- Distinguish generated first drafts from verified research or published/live campaign activity.
- Do not send emails/SMS, publish social posts, launch ads, alter a store, or trigger customer-facing automations without separate explicit approval and verified consent/suppression controls.
- Do not invent analytics or attribution. Use real connected-provider events or label metrics as estimates/illustrations.
- Add tests for entitlement boundaries, cross-user isolation, webhook signature failures, replay/deduplication, lifecycle transitions, export integrity, and customer-visible workflows.
- Run the relevant tests, browser syntax checks, and production build after changes. Inspect failures and fix root causes; do not weaken tests merely to make CI green.
- Keep production checkout disabled until the paid feature set is genuinely deliverable, server-side access is enforced, customer terms and support routes are present, the live account/domain is approved, webhook handling is deployed and verified, and the owner gives explicit activation approval.
