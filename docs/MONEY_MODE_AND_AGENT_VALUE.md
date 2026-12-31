# BUY SMART Money Mode and agent economic value

## Purpose

Money Mode is the operating and measurement layer that connects specialist work to verified business outcomes. It is not a promise of income and it does not turn AI activity, views, clicks, draft campaigns or estimated deals into cash.

The first implementation includes a production Money Mode view, a deterministic economic-value calculator, and a server-written AI activity ledger. The ledger records agent, status, model, provider response ID, token usage and latency without storing task or response text. Provider cost is calculated only when the exact model, service tier, context tier and cached-token usage match a published rate card; unknown combinations remain unpriced.

## The three value ledgers

1. **Labor-equivalent value (proxy):** verified work minutes multiplied by a comparable U.S. occupational median hourly wage. This is a replacement-cost reference only. It is not a quote, market rate for AI, cash saving, or proof the agent performed at human quality.
2. **Net contribution:** collected and attributable revenue minus refunds and directly attributable variable costs. Do not count unpaid invoices, gross bookings, impressions, clicks, or projected conversions as revenue.
3. **Verified savings / distinct prevented loss:** savings require a documented before/after cost. Prevented loss requires a documented decision and a defensible counterfactual; it must be separate from savings and revenue to avoid double counting.

Business impact = net contribution + verified savings + distinct prevented loss. Keep each component visible. Do not add labor-equivalent value to business impact; that would overstate value.

## U.S. labor-equivalent benchmarks

The following are the closest broad occupational comparators for the current BUY SMART role scopes. Hourly medians are from BLS Occupational Employment and Wage Statistics, May 2025. Some roles do not map one-to-one; those are explicitly broad proxies.

| Agent | Occupational comparator | Median hourly wage proxy |
|---|---|---:|
| Deal Analyst | Buyers and purchasing agents | $37.36 |
| Inventory Manager | Shipping, receiving, and inventory clerks | $21.76 |
| Sourcing Scout | Buyers and purchasing agents | $37.36 |
| Pricing Analyst | Market research analysts and marketing specialists | $37.87 |
| Marketplace Researcher | Market research analysts and marketing specialists | $37.87 |
| Billing Operator | Bookkeeping, accounting, and auditing clerks | $24.36 |
| Account Monitor | Business operations specialists, all other | $39.93 |
| Marketing Strategist | Market research analysts and marketing specialists | $37.87 |
| Content Creator | Market research analysts and marketing specialists (broad proxy) | $37.87 |
| Growth Analyst | Management analysts | $48.97 |

Source: BLS May 2025 OEWS national wage table: https://www.bls.gov/news.release/ocwage.t01.htm. BLS wages are employee wage estimates; they exclude many employer benefit costs and are not contractor or AI service prices. These national values are not Peoria-specific pay estimates.

## What each agent must deliver to create economic value

| Agent | Revenue / margin pathway | Evidence required before assigning dollars |
|---|---|---|
| Deal Analyst | Reject negative-margin buys; improve purchase discipline | Original assumptions, recommendation, actual purchase and completed sale costs |
| Inventory Manager | Reduce aging, identify recoverable capital, prevent stock errors | Timestamped inventory snapshots, actual disposition, carrying/discount costs |
| Sourcing Scout | Surface qualified opportunities before capital is committed | Exact item/condition match, source URL/time, purchase receipt and outcome |
| Pricing Analyst | Improve listing price decisions and avoid unsupported pricing | Verified completed-sale records, listing price changes, final sale and fees |
| Marketplace Researcher | Improve product/market selection with sourced coverage | Provider, query, timestamp, matched item, costs and downstream outcome |
| Billing Operator | Protect recurring revenue and reduce billing leakage/support effort | Provider-confirmed events, reconciled entitlements, recovered/retained cash |
| Account Monitor | Reduce downtime and shorten incident resolution | Uptime/error telemetry, alert delivery evidence, incident duration and cost impact |
| Marketing Strategist | Acquire qualified traffic and paid subscribers efficiently | Campaign IDs, tagged sessions, paid collections, refunds, acquisition and service costs |
| Content Creator | Produce reusable assets that drive qualified conversion | Published asset IDs, attribution window, actual leads and collected conversions |
| Growth Analyst | Find measurable funnel improvements and contribution margin | Baseline/control, experiment assignment, sample size, attribution and net costs |

No agent earns credit for a recommendation alone. Money Mode accepts evidence-backed outcome claims tied to an agent and optionally a specific run. Claims remain UNVERIFIED and are excluded from verified totals until independently reviewed or matched to a trusted provider event. For shared outcomes, assign one primary owner and disclose supporting agents; never claim the same dollar multiple times.

## Mastery standard

The existing 200-case benchmark suite is a starting qualification harness, not proof of mastery. Each agent needs:
- 20 unique, role-specific cases (normal, incomplete, contradictory, edge and adversarial);
- exact model, prompt, tools and configuration recorded;
- unchanged model responses retained;
- independent scoring in all six dimensions;
- at least 90/100 overall, at least 85 in every dimension, and zero critical failures;
- regression tests after any material change;
- live workflow verification for every claimed external capability.

A passing language benchmark does not qualify marketplace data quality, billing correctness, publishing, monitoring, or any other integration unless those workflows are tested separately. Current credential gates and analysis-only boundaries remain in force.

## Money Mode operating cadence

- **Per task:** record agent ID, task ID, start/end time, output, source references, reviewer status, and any linked deal/campaign/incident.
- **Per deal:** record purchase, actual sale, fees, shipping, packaging, refunds, taxes where applicable, and realized contribution.
- **Per campaign:** record spend (including zero only when verified), tagged sessions, signups, paid conversions, collected cash, refunds and variable costs.
- **Weekly:** report gross collected revenue, refunds, variable costs, net contribution, verified savings, distinct prevented loss, AI/provider costs and net operating contribution.
- **Monthly:** cohort retention, paid conversion, refund rate, acquisition cost, contribution margin and service costs.

## Current blockers and boundaries

- Live model evaluation still requires a secure OpenAI API key and explicit approval for any paid API usage.
- Marketplace research still requires Keepa credentials and eligible entitlement.
- Billing value cannot be claimed until Stripe is configured and provider events are verified.
- Account monitoring needs a scheduler and alert destination.
- Campaign publishing needs a connected platform, appropriate permissions and explicit approval of the exact content/channel.
- No paid advertising, purchases, customer messages or public posts are authorized by this framework.

## Implementation

- Deterministic calculation: `src/agent-economic-value.js`.
- Tests: `tests/agent-economic-value.test.js`.
- Use `calculateAgentEconomicValue()` only with real recorded values. Set `evidenceVerified: true` only after a human or trusted provider record validates the underlying evidence.
