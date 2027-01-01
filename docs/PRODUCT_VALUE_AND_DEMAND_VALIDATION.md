# BUY SMART — product value and demand validation

**Working commercial thesis:** BUY SMART is a profit-aware ecommerce campaign operating workspace for owner-operated online businesses. It turns one product and one offer into usable marketing assets, first-order acquisition limits, a launch checklist, follow-up plans and a repeatable measurement/review loop.

## Initial ideal customer profile

Start narrowly with owner-operated ecommerce and digital-product businesses that:
- Already have at least one product and a live or near-live sales destination.
- Have limited time or no dedicated growth marketer.
- Run occasional promotions or campaigns and need help coordinating the work.
- Can supply approximate product, fulfillment, fee and refund economics.
- Want to avoid buying traffic or discounting without knowing the contribution consequences.

Do not optimize the first release for enterprise teams, agencies with complex approval structures, sellers who only want product sourcing, or businesses expecting BUY SMART to send/publish/run ads automatically.

## High-value recurring job

**Before each campaign:** decide whether the offer is clear, what claims are supportable, what first-order contribution remains after variable costs, how much customer acquisition can be afforded, which assets are needed, what follow-up should be prepared and what events should be measured.

**After each campaign:** record actual orders, revenue, refunds, costs and spend; inspect measurement quality; identify the largest observed funnel gap; choose one small next experiment.

This is a recurring job rather than a one-time AI copywriting prompt.

## Core customer promise

"Plan and improve ecommerce campaigns without guessing what you can afford to spend."

BUY SMART does not promise sales, guaranteed ROAS, automatic recovery revenue or verified market research. It must distinguish owner-entered assumptions, observed metrics, provider-verified events and estimates.

## Product capability sequence

1. **Free value:** offer clarity checks, promotion guardrail, first-order acquisition planner, campaign readiness/preflight, manual scorecard and exportable starter planning.
2. **Pro value ($19/month proposed):** full coordinated campaign kits, reusable private campaign library, richer saved planning, repeated campaign measurement and next-experiment guidance. When the merchant calculates acquisition limits before generating a kit, the first-order contribution, allowable CAC, ROAS targets and campaign spend ceiling are carried into the saved kit and Markdown export. The paid workflow must save meaningful time and produce usable outputs each month.
3. **Next high-value build:** a read-only commerce connection to one platform, with verified orders/refunds and event freshness, only after tenant isolation and integration gates pass.
4. **Then:** auditable consent/suppression records, read-only lifecycle provider data, and only later explicitly approved outbound execution.

## Why this problem area is promising — not yet validated demand

- The 2026 inTandem/vCita SMB survey reports 77% of respondents have at least one lead-generation challenge and 48% have no formal lead tracking process: https://intandem.vcita.com/content-hub/smb-lead-gen-statistics-2026
- Shopify's 2026 CAC discussion reports materially different median acquisition costs by category, supporting category- and unit-economics-aware planning rather than universal ROAS targets: https://www.shopify.com/blog/customer-acquisition-cost
- Klaviyo's 2026 analysis of more than 110,000 customers reports abandoned-cart flows as a leading lifecycle revenue opportunity: https://www.klaviyo.com/blog/abandoned-cart-benchmarks
- DHL's 2026 ecommerce trends report identifies delivery, returns, payment and checkout friction as important purchase barriers: https://www.dhl.com/content/dam/dhl/local/global/dhl-ecommerce/documents/pdf/g0-ec-trends-report-2026.pdf

These are directional category signals. They do not demonstrate willingness to pay for BUY SMART. Provider-published benchmark data is not a promise of results for an individual merchant.

## $19/month value test

A $19 subscription is credible only if a customer can repeatedly use BUY SMART to:
- Avoid one poorly considered promotion or acquisition decision.
- Save enough preparation/review time to justify the subscription.
- Produce and retain campaign assets they can actually deploy.
- Learn from measured results and improve the next campaign.

Illustrative value math, not a customer result: if a tool saves a merchant 30 minutes in a month and the merchant values that time at $40/hour, time value is $20. The product must actually save that time for the comparison to hold.

At $19/month, gross subscription revenue before payment fees, refunds, taxes and operating costs is $19 per active paid account. High gross margin depends on keeping core calculations deterministic, avoiding paid model/API calls by default, controlling storage/compute, and adding metered premium provider features only when their economics are clear.

## First-customer validation plan

Do not treat survey statistics, waitlist signups, free accounts or compliments as paid demand. Track the funnel:
1. Qualified merchant conversations.
2. A concrete painful campaign/planning problem confirmed.
3. Product walkthrough using the merchant's own numbers and product.
4. Merchant completes a real useful output.
5. Merchant accepts the $19/month offer and pays through verified Paddle Live checkout.
6. Merchant uses the product again before renewal and can name the recurring value.

Ask merchants to show their current workflow and recent campaign decisions rather than asking whether they "like the idea." Record objections, missing integrations, time-to-value, actual usage and reasons for non-purchase. Never fabricate interviews, quotes or validation.

## Revenue and margin integrity

- No revenue until a real Paddle payment is verified.
- No campaign ROAS or contribution claim unless the underlying period, data source and cost coverage are clear.
- Do not count gross revenue as profit.
- The acquisition planner uses a conservative first-order model and excludes lifetime value unless separately supported by cohort data.
- No paid API, provider subscription, ad spend or external customer communication without separate authorization.

## Release gates

- Core workflows tested and production build green.
- Customer terms, cancellation/refund details, support contact and account/data behavior complete.
- Paddle account verification and domain approval complete.
- Staged database migrations reviewed against live schema and applied only under approved change control.
- Legacy Stripe webhook isolated from shared entitlements.
- Signed Paddle webhook and subscription lifecycle tested in the actual live environment using a controlled owner-approved transaction.
- Explicit approval to open checkout.
