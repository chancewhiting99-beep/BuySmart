# Growth Sprint 1 — Margin-aware customer acquisition

## Customer job

For an independent ecommerce seller with an existing product and some demand:

> Before I launch or scale a promotion, tell me how much I can afford to spend to acquire an order while still keeping the contribution I need.

This is a more consequential job than generating generic copy. It links product economics to campaign decisions and gives the seller a reason to revisit BUY SMART for each campaign cycle.

## Shipped in this sprint branch

- A pure, dependency-free acquisition-economics calculator.
- A Growth Studio panel for average order value, product cost, fulfillment, payment/marketplace fees, returns allowance, other variable costs, target contribution, planned CAC and expected new-customer count.
- A scorecard extension for owner-entered product cost, other variable costs and attributed new customers, with blank values preserved as unknown.
- Actual CAC calculated as campaign spend divided by attributed new customers—not total orders—and contribution after listed variable costs only when both additional cost categories are known.
- A staged database migration adding nullable fields to preserve historical scorecards without inventing zero values.
- Calculated contribution before marketing, break-even CAC, maximum allowable CAC, break-even ROAS, target ROAS, planned-CAC comparison and optional maximum acquisition budget.
- Explicit unknown handling: required costs cannot silently default to zero; planned CAC and expected new-customer count remain optional.
- Automated tests for the core formula, an above-target CAC, an impossible target, invalid input and unknown optional values.

## Formula and assumptions

Let AOV be average order value after discounts and before sales tax; COGS be product cost per order; F be fulfillment and shipping; r be the payment / marketplace fee rate applied to AOV; R be expected returns/refund allowance; V be other variable costs; T be target contribution; and CAC be planned customer-acquisition cost.

- Payment fees = AOV × r
- Contribution before marketing = AOV − payment fees − COGS − F − R − V
- Break-even CAC = max(0, contribution before marketing)
- Maximum allowable CAC = max(0, contribution before marketing − T)
- Break-even ROAS equivalent = AOV ÷ contribution before marketing, only when contribution before marketing is positive. Treat this as a paid-media ROAS threshold only when the acquisition-cost input represents paid media alone.
- Target ROAS equivalent = AOV ÷ maximum allowable CAC, only when maximum allowable CAC is positive. It is not a blended-CAC ROAS target if sales labor, software, content, agency fees or other acquisition costs are included in CAC.
- Maximum acquisition budget = maximum allowable CAC × expected new customers, only when expected new customers are supplied.

The first-order comparison assumes one initial order per newly acquired customer. It does not include repeat-purchase lifetime value; do not use an unverified future value to justify a CAC above the first-order ceiling.

These are planning estimates from owner-entered assumptions. CAC can include more than ad spend: include allocated sales labor, marketing software, content, agency fees and other acquisition costs when setting a blended CAC ceiling. Do not compare a blended CAC directly with platform-reported ROAS; the ROAS equivalents shown are paid-media proxies only when paid media is the full acquisition cost. They are not net profit: fixed overhead, income taxes, financing costs and any omitted costs are excluded. The fee model assumes fees are a percentage of AOV. Sellers must not count sales tax collected as revenue and should include all relevant variable costs. The result is not a guarantee of ad-platform performance.

## Acceptance criteria

- All required costs are explicit; blank is not treated as zero.
- Reject negative costs, invalid fee rates, non-finite values and fractional expected new-customer counts.
- Optional planned CAC and order volume remain unknown when blank.
- Never return a positive allowable CAC when the target contribution is impossible or first-order contribution is already negative.
- Never describe break-even ROAS or target ROAS as platform-reported metrics.
- Input changes invalidate the previous displayed result.
- Existing promotion guardrail, campaign generation and saved assets remain intact. Historical scorecards retain unknown product cost, other variable costs and new-customer counts until owners provide them.
- Tests run through the repository's normal Node test suite and production build.

## Example calculation

Illustrative owner-entered assumptions only:

| Input | Amount |
|---|---:|
| AOV after discounts | $80.00 |
| Product cost | $25.00 |
| Fulfillment | $8.00 |
| Fee rate | 3% |
| Returns allowance | $4.00 |
| Other variable costs | $2.00 |
| Target contribution | $15.00 |

This produces $38.60 contribution before marketing, a $38.60 break-even CAC, a $23.60 maximum allowable CAC, approximately 2.07x break-even ROAS and approximately 3.39x target ROAS. At 10 expected new customers, the maximum acquisition budget consistent with the target is $236.00. These figures are a worked example, not a customer result or market benchmark.

## $19/month offer

BUY SMART Pro should be sold as a repeatable monthly campaign operating workflow, not unlimited AI copy:

1. Diagnose one product, buyer and offer.
2. Check promotion economics and acquisition limits.
3. Generate a coordinated campaign kit.
4. Review the seven-day plan, customer follow-up blueprint and measurement definitions.
5. Enter actual period results in the scorecard.
6. Use the next-experiment suggestion to choose the next small test.

The calculator, expanded scorecard and draft workflow have no per-use AI API cost. The current campaign generator uses local playbooks and server-side entitlement checks. This keeps marginal software cost low, but it does not establish willingness to pay or customer demand.

## Validation plan — not yet validated

- Conduct five interviews with sellers who already have a product, orders or meaningful product-page traffic.
- Ask about their last promotion, how they calculated allowable CAC, what costs were omitted, and what decision they made.
- Have three sellers run their own real inputs through the calculator and review whether the result changes a decision.
- Offer a paid founding pilot only after payment, refund and support processes are verified.
- Require two real paid pilots before calling willingness-to-pay validated.
- Track whether at least one seller returns for a second campaign cycle.
- Record actual paid revenue only from a verified payment-provider event.

Do not buy ads, scrape prospects, send unsolicited bulk messages, claim customer outcomes or activate live billing as part of this sprint.


## Sprint 2 — close the measurement gap

The previous scorecard calculated contribution before product cost and divided marketing spend by total orders. Those figures were not sufficient to describe true contribution after product cost or customer-acquisition cost.

The staged Sprint 2 change adds three nullable database fields:
- `product_cost`: total cost of goods for the reporting period.
- `other_variable_costs`: other variable costs not already included in fulfillment or platform fees.
- `new_customers`: campaign-attributed first-time customers, not total orders.

The interface keeps these fields optional. Blank means unknown; it is never silently converted to zero. Contribution after listed variable costs is unavailable until both cost categories are supplied. Actual CAC is unavailable until a positive new-customer count is supplied. Historical records are not backfilled with invented values.

Contribution calculation:
`gross revenue − discounts − refunds − fulfillment − platform fees − product cost − other variable costs − marketing spend`.

Actual CAC:
`campaign marketing spend ÷ campaign-attributed new customers`.

The scorecard remains manual and owner-entered. It does not independently verify order, customer or channel attribution. A seller must use a consistent attribution method and avoid double-counting customers across campaigns. The contribution metric excludes fixed overhead, taxes, financing and omitted costs; it is not net profit.

The migration is staged and has not been applied to production. The updated UI requires that migration before deployment.


## Sprint 3 — separate first-time buyer outcomes from repeat purchases

The scorecard now has optional, separate inputs for first-purchase order count, first-purchase gross sales, discounts on first-purchase orders and refunds on first-purchase orders. Existing campaign totals continue to include both first-time and repeat purchases.

- First-purchase net revenue is calculated only when first-purchase gross sales, discounts and refunds are all supplied.
- Repeat order count is derived as total orders minus first-purchase orders only when the first-purchase order count is known.
- Repeat net revenue is derived as total net revenue after refunds minus first-purchase net revenue only when first-purchase revenue inputs are complete.
- Actual CAC continues to use the owner-entered distinct new-customer count, never total orders.
- A mismatch between new-customer count and first-purchase order count is surfaced for review; the system does not silently force them to match.
- Counts and revenue are checked for obvious scope contradictions, including first-purchase orders exceeding total orders, a mismatch between first-time orders and distinct new customers, first-purchase deductions exceeding first-purchase gross revenue, or first-purchase gross revenue exceeding total gross revenue. Impossible repeat-order or repeat-revenue splits remain unavailable rather than being shown as negative values.

All new fields are nullable. Blank means unknown, not zero. These are owner-entered attribution figures, not verified store data. Derived first-time and repeat revenue are revenue measures, not contribution or profit: this sprint does not allocate COGS, fulfillment, payment fees or other variable costs separately to the first-purchase cohort. Do not compare first-time revenue per customer with CAC as if it were profit. Do not claim acquisition success from revenue alone. A valid first-order contribution comparison requires first-order-specific variable costs and consistent customer-level attribution.

The new migration is staged only and must be reviewed and applied before this UI can be deployed. No production data has been changed.


## Sprint 4 — first-time cohort contribution

The scorecard now collects four additional nullable cost categories for first-purchase orders only:
- First-purchase product cost / COGS.
- First-purchase shipping and fulfillment.
- First-purchase payment / marketplace fees.
- Other first-purchase variable costs, excluding amounts already counted.

The cohort calculation follows these rules:

1. First-time net revenue is first-purchase gross sales minus first-purchase discounts and refunds.
2. First-time contribution before acquisition is first-time net revenue minus all four first-purchase variable-cost categories. It remains unavailable unless every revenue deduction and every cost category is known.
3. First-time cohort contribution after campaign spend subtracts the full campaign spend from that first-time contribution. It is shown only when first-time order count equals the distinct new-customer count and that count is positive.
4. First-time contribution per new customer divides that cohort-level result by the reconciled new-customer count.

This is deliberately conservative: the full campaign spend is assigned to the first-time acquisition cohort. It is not proof that every dollar of spend caused a first-time purchase, and it is not a per-order attribution model. A mismatch between first-time orders and distinct new customers prevents the post-acquisition cohort result from displaying. The scorecard still shows first-time contribution before acquisition when its cost data is complete, because that is a separate descriptive measure.

All four fields are nullable; blank means unknown, not zero. The UI and migration do not backfill historic values. Cost categories should use the same reporting period and non-overlapping definitions. The integrity check flags cohort cost values greater than their campaign-wide equivalents when both are supplied.

The result is contribution, not net profit. Fixed overhead, taxes, financing, unrecorded returns and omitted variable costs remain excluded. Inputs are manually entered and attribution is owner-reported, not independently verified. Do not use this metric as a guarantee or as a substitute for a reconciled store accounting report.

The Sprint 4 migration is staged only. It must be reviewed and applied after the Sprint 2 and Sprint 3 migrations and before this UI can be deployed.
