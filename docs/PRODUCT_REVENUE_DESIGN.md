# BUY SMART product and revenue design

Status: commercial design proposal; payment activation and price testing are not complete.

## The product buyers should pay for

BUY SMART should be positioned as a **reseller buy-decision and outcome-learning workspace**. The core job is not merely calculating profit. It is helping a reseller decide what to pay, understand the quality of the evidence behind the estimate, and learn from actual recorded outcomes.

The repeatable product loop:

1. **Set the ceiling:** work backward from expected resale price, fees, shipping, other costs and target profit.
2. **Stress-test:** see how the maximum buy price changes under a lower sale-price scenario.
3. **Grade evidence:** keep verified completed sales, user-reported sales, asking prices and retail references distinct.
4. **Decide:** apply explainable BUY / REVIEW / PASS rules and a transparent deal-risk score.
5. **Track reality:** save the opportunity, record the eventual sale and actual costs.
6. **Learn:** compare expected contribution with recorded actual contribution and show the dollar variance. Incomplete sales are excluded rather than guessed.

The sixth step is the new retention feature in the application: the private **Forecast vs. Reality** panel. It uses existing inventory fields and adds no paid API dependency. It is a user-entered learning aid, not independent verification of transactions.

## Recommended launch offer

Keep the public quick check free and usable without an account. Let the free account prove the workflow before asking for payment.

| Offer | Proposed scope | Price decision |
|---|---|---|
| Free | Public maximum-buy-price calculator and 15% downside scenario; up to five active inventory items; mark an item sold to make room | $0 |
| Pro | Unlimited active inventory and eligible marketplace research when provider credentials are configured; continue to receive the same transparent decision and outcome-learning workflow | **Test $9.99/month** |
| Power | Do not sell yet. Consider only after multi-user workflows, higher-volume data capacity and provider costs are implemented and verified | Not priced |

The $9.99 Pro amount is a **pricing hypothesis**, not an approved live Stripe price or a proven willingness-to-pay result. It is intentionally below the observed prices of several broader reseller platforms because BUY SMART does not currently have a verified eBay sold-comps feed, crosslisting, auto-delisting or a configured AI service. Do not advertise or charge for those capabilities.

## Public competitive context

Public competitor pages reviewed on 2026-12-30 show a broad range:
- ResellReady lists Basic at $19.99/month and Pro at $49.99/month: https://resell-ready.com/for-resellers
- VaultXL lists Starter from $29/month and E-Com from $79/month: https://vaultxlshop.com/pages/software-for-resellers
- Retayle lists plans at $49, $119, $249 and $599/month after its trial: https://retayle.com/inventory-management-for-resellers
- ItemIQ lists a free tier and Pro at $45 per seat/month with a two-seat minimum: https://itemiq.ai/

These are public list prices, not proof of comparable feature parity, customer willingness to pay, or BUY SMART's value. The $9.99 proposal should be tested with actual buyers, not justified by competitor pricing alone.

## Unit economics and the $0 owner-cost rule

- Owner-funded AI budget: **$0/month**.
- Do not enable OpenAI API calls, Keepa searches, paid advertising or any other metered service before customer cash has been collected and the cost is covered by a strict, visible cap.
- Use deterministic calculations, existing database workflows and organic distribution first.
- Do not use customer subscription revenue as an excuse for uncapped AI usage.
- Once subscriptions exist, calculate contribution as collected subscription revenue minus refunds, payment processing, hosting, provider usage and other directly attributable costs.
- Initially cap any paid variable AI usage at 10% of collected subscription revenue after refunds and payment processing, with a hard monthly dollar ceiling and a kill switch. If revenue is zero, AI spend remains zero.
- Do not count signups, free trials, impressions, clicks, projected conversions or unverified outcomes as revenue.

## Conversion funnel to measure

1. Landing visitor.
2. Visitor changes a calculator input.
3. Visitor completes a useful deal check.
4. Visitor creates an account.
5. Visitor saves and evaluates three real opportunities.
6. Visitor records a completed sale and sees the forecast-vs-reality comparison.
7. Visitor chooses Pro after encountering a clear, working paid limit or paid-only value.

Track each stage with privacy-respecting events and explicit consent where required. Do not invent analytics counts. The initial optimization priorities are calculator completion, account activation, saved-deal activation, first completed sale, paid conversion, refunds and 30/60-day retention.

## Required before accepting subscription payments

- Server-enforced Free/Pro entitlements are now in place for active inventory: Free accounts are limited to five active items; active/trialing Pro or Power accounts are not limited. Keepa remains separately entitlement- and credential-gated. The UI is not the security boundary; the database trigger is.
- Before launch, decide whether to gate any further features. Do not retroactively remove users' data.
- Configure Stripe test-mode products/prices and webhook secrets, then test successful checkout, renewal, failed payment, cancellation and entitlement changes.
- Publish clear billing terms, cancellation instructions, privacy policy and support contact.
- Only after owner approval, complete a separate live-mode payment launch.
- Confirm that the live Pro experience actually contains the advertised value. Until then, show no live price and do not claim checkout is ready.

## Ethical acquisition

Lead with a real demonstration of the free calculator. Publish educational content about buy ceilings, hidden costs, downside scenarios and the difference between sold and asking prices. Disclose ownership in communities, follow each community's promotion rules, and never use fake testimonials, fabricated comps, guaranteed-profit language, spam DMs or unapproved paid ads.

## Success criteria

A revenue claim requires a real successful Stripe payment and reconciliation to the provider event. A profit claim requires collected revenue minus refunds and attributable costs. Product-market fit requires repeated paid conversions and retention across a meaningful sample, not one sale. No revenue is guaranteed.
