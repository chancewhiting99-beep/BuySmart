# BUY SMART — ecommerce growth operations direction

## Customer and expensive problem

Primary customer: an independent ecommerce or digital-product seller with an existing offer and some demand signal, but inconsistent campaign execution, uncertain promotion economics, missed follow-up and limited visibility into contribution after variable costs.

BUY SMART is an ecommerce marketing workspace. It is not a reseller sourcing, inventory or arbitrage product.

## Core promise

Help a seller make a safer campaign decision, turn one product and buyer into a coordinated campaign plan, and review what happened before deciding what to improve next.

## Product pillars

1. Diagnose the buyer, expensive problem, offer, proof, fit boundaries and conversion bottleneck.
2. Calculate the maximum safe promotion discount from price, product cost, channel fees, fulfillment, other variable costs and target contribution.
3. Calculate first-order break-even CAC, maximum allowable CAC and paid-media ROAS equivalents from explicit per-order assumptions.
4. Create a coordinated campaign kit: landing-page copy, social posts, email drafts, buyer action guide and seven-day launch calendar.
5. Map consent-aware customer follow-up, including eligibility, suppression, purchase-stop and exit conditions.
6. Measure visits, leads, clicks, orders, refunds, discounts, fulfillment, fees and marketing spend, then choose a small next experiment from available evidence.

## Current implementation and release truth

- Growth Studio creates campaign drafts from local playbooks without paid AI API calls.
- The Pro campaign-kit generator is server-side and checks the signed-in user's verified Pro entitlement.
- Campaign kits include positioning, landing-page copy, three social posts, three emails, a digital-product or lead-magnet outline, a seven-day calendar, a follow-up blueprint and a measurement checklist.
- The Margin-Safe Promotion Planner estimates the maximum discount and tests a planned discount against owner-entered costs and target contribution.
- Growth Readiness, Campaign Preflight and Offer-to-Audience Alignment checks use owner-entered information. They do not establish independent market demand, legal compliance or conversion probability.
- The Growth Scorecard records manually entered visits, leads, clicks, orders, gross revenue, refunds, discounts, fulfillment, fees, campaign spend, product cost and new customers. Optional first-purchase cohort fields separate new-buyer revenue and variable costs from repeat purchases. Cohort contribution after campaign spend is displayed only when first-order revenue/cost inputs are complete and first-time order count matches distinct new customers; the full campaign spend is conservatively assigned to that cohort. Attribution remains owner-entered and unverified. Contribution is not net profit.
- The rule-based next-experiment suggestion uses owner-entered counts and heuristics. It is not causal proof or live customer intelligence.
- The Sprint 1 branch adds a first-order Customer Acquisition Economics calculator for break-even CAC, maximum allowable CAC, break-even / target ROAS and an optional campaign budget ceiling. It is staged in draft PR #21 and is not yet deployed.
- The follow-up sequence is a blueprint only. No email, SMS, social post or ad is sent or published.
- Store synchronization, automatic attribution, behavior-triggered journeys and provider execution are not active.
- AI refinement is optional and must remain gated behind provider credentials and an explicitly approved budget.

## Commercial offer to validate

**Free workspace**
- Offer and buyer planning.
- Growth readiness and campaign preflight.
- Margin-safe promotion and customer-acquisition planning tools.
- Manual campaign scorecard and rule-based next-experiment guidance.

**BUY SMART Pro — planned USD $19/month**
- Everything in Free.
- Server-generated buyer- and offer-led campaign kit.
- Private campaign library to save and reopen assets.
- Complete Markdown campaign export and measurement / UTM plan.

The intended recurring value is a repeatable monthly campaign cycle: diagnose, protect the economics, prepare the campaign, review results and choose the next experiment. The $19 price and willingness to pay are not validated. Checkout is not open. Do not describe the offer as purchasable until Paddle Live, legal, deployment and end-to-end release gates are complete.

No done-for-you agency service or managed setup is included in the current $19 offer.

## Guardrails

- $0 monthly owner-funded AI and advertising budget unless separately approved.
- No paid AI API calls until customer-funded budget is separately approved.
- Never fabricate customer results, testimonials, conversion lifts, research, or sales attribution.
- No customer outreach, email sending, social publishing, ads, provider writes or spend without explicit approval of the exact action.
- Use consent-based email/SMS workflows and stop promotional follow-up when a purchase or unsubscribe occurs.
- Report actual revenue separately from pipeline, clicks, signups, and projected value.
- Do not treat owner-entered assumptions as connected or verified data.

## Validation gates

1. Five qualified sellers describe a real recent campaign and their current acquisition / promotion decision process.
2. Three sellers complete a walkthrough using their own cost assumptions.
3. At least two make a real $19/month purchase after checkout is verified.
4. At least one customer returns for a second campaign cycle.
5. Track actual customer-reported implementation and verified campaign outcomes before investing in integrations.
