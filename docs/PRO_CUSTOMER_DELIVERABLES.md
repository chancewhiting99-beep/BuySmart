# BUY SMART Pro — customer deliverables and product acceptance specification

## Product promise

BUY SMART Pro is an ecommerce marketing operating workspace. It turns a real product/offer and buyer context into a complete, editable campaign package, helps the seller plan consent-aware follow-up, checks promotion economics, and records campaign performance. It is not a reseller sourcing tool, does not guarantee revenue, and does not silently send, publish, or spend.

## Paid customer deliverables

Every Pro customer must be able to create, save, reopen, edit, copy, and export the following for each campaign. Deliverables must be populated from the customer's actual inputs; unknowns must remain clearly marked rather than invented.

### 1. Buyer and offer brief
- Buyer segment, role/context, triggering event, problem, desired outcome, decision criteria, alternatives, constraints and exclusion criteria.
- Research provenance (interviews, surveys, support conversations, reviews, observed behavior or owner hypothesis), sample size when known, and confidence/unknowns.
- Positioning statement, value proposition, offer scope, differentiator, objection/answer and proof register.
- Clear separation between verified facts, owner-supplied claims, assumptions and missing information.

### 2. Conversion landing-page package
- Page title/meta description, hero headline/subhead, problem framing, benefits, deliverables/scope, how it works, proof placement (only supplied and permissioned), objections/FAQ, CTA, trust/terms placeholders and final pre-publish checklist.
- Copy must not fabricate reviews, certifications, guarantees, case studies, savings, performance metrics or product capabilities.
- CTA and destination remain editable; no page is published automatically.

### 3. Social campaign package
- At least 3 distinct post drafts with audience/intent, hook, body, CTA, channel adaptation and suggested creative direction.
- A reusable creative brief and alt-text suggestions.
- No publishing or scheduling without a separately authorized integration/action.

### 4. Email lifecycle package
- Welcome, education/value, offer, objection-handling, abandoned-interest (only where lawful and technically supported), purchase confirmation/next-step, and post-purchase follow-up drafts.
- Each message includes purpose, subject, preheader, body, CTA, timing, eligibility/trigger, consent basis required, suppression/stop conditions and personalization fields.
- No marketing send without channel-specific consent, unsubscribe/suppression checks and provider verification. Transactional messages must be clearly distinguished from marketing.

### 5. Seven-day launch plan
- Day-by-day actions, asset, channel, owner, dependency, intended learning, metric and completion checkbox.
- Distinguish organic, owned and paid actions. Paid media remains a draft plan; no budget is spent.

### 6. Customer journey and follow-up blueprint
- Entry trigger, segmentation, wait period, message/action, branch condition, success event, exit condition and suppression rule.
- Human approval checkpoints and exception handling.
- Clearly labeled blueprint, not a live automation.

### 7. Lead magnet / digital product
- A genuinely written, usable first-version asset—not just a title and outline. Include a finished quick-start guide, worksheet/checklist or mini-playbook selected for the offer, with instructions, examples, fillable prompts and next action.
- Asset must be original, useful without the seller inventing missing facts, and editable/exportable.
- If the customer's offer does not support a meaningful lead magnet, say so and produce a suitable buyer resource instead.

### 8. Promotion and unit-economics worksheet
- Price, product cost, platform/payment fee, shipping/fulfillment, other variable costs, refund/return allowance, planned discount and target contribution.
- Maximum safe discount and contribution at planned discount, with explicit assumptions and exclusions.
- No guarantee of profitability; missing inputs block a confident recommendation.

### 9. Measurement and experiment pack
- Event/UTM naming plan, funnel definitions, campaign scorecard, revenue/refund/discount/fulfillment/fee/spend inputs, contribution calculations, data-quality warnings and next-test hypothesis.
- Distinguish manual owner-entered values from verified provider data. Do not label contribution before product cost as net profit.
- Experiment includes hypothesis, smallest test, primary metric, guardrail, minimum observation window and stop condition.

### 10. Customer handoff and export bundle
- Campaign summary and launch checklist.
- Editable in-app documents plus copyable Markdown/plain text and downloadable files.
- Version/date, campaign name, input assumptions, missing items and disclaimer.
- Customer can reopen and revise saved versions.

## Current implementation assessment

The Growth Studio currently creates a useful starter kit: positioning, buyer snapshot, buyer insight coverage, offer clarity, claim keyword screen, landing headline/subhead/bullets, three social drafts, three email drafts, seven-day calendar, follow-up blueprint, a digital asset outline, metrics, review checklist and a promotion guardrail. It saves JSON drafts and manual scorecards.

The following paid deliverables are incomplete or not yet evidenced:
- Fully written lead magnet/digital product (currently an outline only).
- Complete landing page structure including metadata, proof placement, FAQ and trust/terms sections.
- Full lifecycle email set, including post-purchase and suppression/consent metadata for each message.
- Per-channel social variants and a usable creative brief.
- Explicit journey branches, exit conditions and exception handling.
- Exportable customer handoff bundle / file downloads.
- Server-side Pro entitlement enforcement on actual paid features and data operations.
- A clear, tested Free-versus-Pro product boundary and usage limits.

## Acceptance gates before taking payment

1. All ten deliverable groups above are implemented or the advertised offer is narrowed to exactly what is delivered.
2. Paid feature authorization is enforced server-side, not only by hiding UI.
3. Free users cannot call paid endpoints or access paid-only data by manipulating requests.
4. A paid user can create, save, reopen, revise and export a complete campaign bundle.
5. All outputs preserve provenance and never invent evidence or claim unsupported results.
6. Email/SMS outputs are drafts only until consent, suppression, unsubscribe and provider authorization controls exist.
7. No live sending, publishing, ad spend, store mutation or additional paid API is enabled by default.
8. Paddle webhook lifecycle, entitlement grant/revoke, duplicate-event handling and billing UI are tested before the $19/month checkout kill switch is enabled.
9. Checkout wording, terms, privacy, refund/cancellation terms and actual deliverables match.
10. The owner approves release after reviewing the actual customer-facing product.

## Implementation order

1. Complete security/migration reconciliation and billing correctness.
2. Define and implement the Free/Pro entitlement matrix and server-side checks.
3. Expand Growth Studio to produce the complete deliverable bundle above.
4. Add versioned save/reopen/edit/export workflows and quality checks.
5. Add controlled tests for authorization, customer isolation, output integrity, exports and billing lifecycle.
6. Only then consider enabling Paddle Live checkout.
