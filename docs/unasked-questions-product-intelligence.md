# BUY SMART — the questions the product should answer before customers ask

**Purpose:** turn BUY SMART from a set of campaign utilities into a trustworthy ecommerce growth intelligence system. This is a product discovery and engineering specification, not a claim that these capabilities are already live.

## The central product promise

BUY SMART should help a business owner understand what is happening, why it is happening, what is likely to happen next, and what action is safest and most valuable. It must show the evidence behind every diagnosis and distinguish observed facts, owner-entered assumptions, estimates and hypotheses.

## The unasked questions

### 1. Is the business ready to scale this offer?
- Does the offer have enough proof, differentiation and a clear next action?
- Is the landing page consistent with the ad, email and product page?
- Are price, shipping, refunds, payment fees and fulfillment costs known well enough to estimate contribution?
- What assumptions are missing, and how much could they change the decision?
- What is the maximum affordable customer-acquisition cost at the target contribution?

### 2. Where is the customer journey leaking?
- Are visitors failing to reach product pages, add to cart, begin checkout or complete purchase?
- Is conversion weak because of traffic quality, offer clarity, price, trust, shipping, checkout friction or follow-up?
- Which step has the largest measured drop-off, and what is the sample size?
- Is a reported drop-off real, or just missing tracking?
- Which segment behaves differently, and is the sample large enough to act on?

### 3. Which customers should receive which message — and who must not?
- What did the customer explicitly consent to, on which channel and for what purpose?
- Has consent been revoked, or has a complaint, bounce or legal suppression occurred?
- Is the contact a lead, first-time buyer, repeat buyer, lapsed customer or VIP based on verified events?
- What is the next useful message, and what evidence supports its timing?
- Could this message be unwanted, duplicative, misleading or legally impermissible?

### 4. Is marketing actually profitable?
- What is contribution after refunds, discounts, product cost, fulfillment, payment fees and ad spend?
- Are ROAS and revenue hiding poor contribution?
- Are new customers profitable only after repeat purchases? If so, what is the payback period and confidence?
- Are discounts subsidizing purchases that would have happened anyway?
- Which campaigns create incremental demand versus merely claim credit for existing demand?

### 5. What changed, and what should happen next?
- Did conversion, average order value, repeat purchase, refund rate or acquisition cost change?
- Did the change begin after a price, creative, audience, channel or site update?
- Is there enough data to infer a cause, or only a correlation?
- What is the smallest reversible experiment that can test the leading explanation?
- What should be paused, fixed, tested or scaled, and what is the downside?

### 6. Is the data trustworthy enough to decide?
- Are events duplicated, delayed, missing, out of order or attributed to the wrong campaign?
- Do store orders and channel reports reconcile?
- Are refunds, cancellations, taxes and shipping treated consistently?
- Which values are live-connected, manually entered, modeled or unknown?
- What is the freshness, coverage and confidence of every metric?

### 7. Is the system safe to act?
- Is the provider connection healthy and authorized for the exact operation?
- Is the action inside budget, quota, rate and account limits?
- Is there a valid approval, idempotency key and rollback/stop path?
- Will an unsubscribe, refund, inventory outage or provider disconnect stop the right automation?
- Can the system explain and audit every action it took?

## Intelligence engine: five layers

1. **Evidence layer:** normalized store, campaign, customer and provider events; source, timestamps, IDs, consent, freshness and provenance.
2. **Metric layer:** explicit definitions for conversion, CAC, AOV, repeat rate, refund rate, contribution, payback and attribution. No silent metric substitutions.
3. **Diagnosis layer:** rule-based checks first; identify gaps and anomalies with sample-size and confidence warnings. Do not imply causal certainty from correlation.
4. **Recommendation layer:** rank actions by expected upside, confidence, cost, reversibility, risk and effort. State what evidence would change the recommendation.
5. **Execution layer:** preview, approval, eligibility checks, idempotent execution, monitoring, audit and stop controls. Drafting is never treated as execution.

## First intelligence features to build without paid services

### A. Growth Readiness Check
A guided assessment of offer clarity, funnel tracking, unit economics, customer proof, consent readiness and operational capacity. Output: readiness gaps, evidence required, and prioritized fixes. Missing data must be shown as unknown, not scored as failure or success.

### B. Campaign Preflight
Before launch, check message/offer consistency, audience definition, proof/claim support, CTA, landing destination, tracking plan, spend assumptions and consent requirements. Return blocking issues, warnings and optional improvements.

### C. Contribution Reality Check
Use owner-entered assumptions initially. Calculate contribution after variable costs and show sensitivity ranges. Never call manual assumptions verified financial data.

### D. Journey Safety Preview
Simulate sample contacts through journey rules. Explain why each contact would qualify or be excluded. No sending, publishing or provider calls in preview mode.

### E. Measurement Integrity Monitor
Detect missing campaign IDs, duplicate events, stale syncs, unmatched orders, inconsistent time zones and gaps between store and channel totals once data connections exist.

### F. Next Best Experiment
Propose one small, reversible experiment with hypothesis, target segment, primary metric, guardrail metric, minimum observation window and stop condition. Do not automatically change live campaigns.

## Priority order and dependencies

| Priority | Capability | Why it comes first | Dependency |
|---|---|---|---|
| P0 | Data provenance and metric definitions | Prevents false confidence and misleading dashboards | Current manual data labels |
| P0 | Campaign Preflight and Growth Readiness Check | Useful immediately with existing inputs; no paid integration | Existing campaign-kit and promotion inputs |
| P0 | Legacy API surface and security review | Hidden navigation does not retire old APIs or data | Migration/source reconciliation |
| P1 | Consent/suppression ledgers and journey preview | Makes CRM automation safe before sending | Reproducible DB baseline |
| P1 | Campaign versioning and approvals | Connects assets to outcomes and accountability | Canonical campaign model |
| P2 | Store/event ingestion and reconciliation | Enables actual funnel and contribution diagnostics | Approved provider connection |
| P2 | Next Best Experiment | Turns measurement into disciplined action | Reliable event data and sample sizes |
| P3 | Provider execution and automation | Operational leverage after safety gates | Explicit owner approval, scopes, cost review |

## Non-negotiable truth labels

Every metric and recommendation must identify its basis:
- **Connected:** retrieved from a live provider, with last-sync time.
- **Manual:** entered by the account owner.
- **Estimated:** calculated from stated assumptions.
- **Inferred:** a hypothesis derived from evidence, with confidence and caveats.
- **Unavailable:** no trustworthy data exists.

## Acceptance criteria

- A missing metric never silently becomes zero.
- Every recommendation links to its supporting inputs and assumptions.
- No diagnosis claims causation without an appropriate experiment or evidence.
- Small samples trigger uncertainty warnings.
- No marketing contact is considered eligible without exact channel/purpose consent and no applicable suppression.
- Preview mode cannot send, publish, spend or mutate provider state.
- Every live action has explicit approval, an idempotency key, an audit record and a stop path.
- Disconnected or stale providers are visibly marked; no fabricated continuity.
- All new data remains tenant-isolated and is tested against cross-tenant access.

## Immediate discovery finding

The current product has useful foundations but does not yet possess the event data needed to answer many high-value questions. Therefore, the right next move is not to invent an AI dashboard. Build trustworthy preflight/readiness tools using existing inputs, complete the database source-of-truth work, and only then add live event intelligence and automation.
