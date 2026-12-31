# BUY SMART specialist agents

The Supabase Edge Function `buy-smart-agent-runtime` is the shared authenticated AI runtime. It dispatches to seven distinct specialist instruction profiles using the OpenAI Responses API. Each request requires a valid Supabase user session and a server-side `OPENAI_API_KEY` secret. The optional `OPENAI_MODEL` setting defaults to `gpt-6-luna`.

## Agent roster

| Agent ID | Specialist | Scope |
|---|---|---|
| `deal-analyst` | Deal Analyst | Reseller unit economics and purchase screening |
| `inventory-manager` | Inventory Manager | Inventory review and prioritization (analysis only) |
| `sourcing-scout` | Sourcing Scout | Opportunity evaluation using supplied source data |
| `pricing-analyst` | Pricing Analyst | Strict separation of verified sales, user reports, asking prices and estimates |
| `market-researcher` | Marketplace Researcher | Interpretation of supplied provider research; does not invent live results |
| `billing-operator` | Billing Operator | Subscription and entitlement explanation; no payment actions |
| `account-monitor` | Account Monitor | Operational health review from supplied telemetry |
| `marketing-strategist` | Marketing Strategist | Audience, positioning, channel and campaign strategy; no publishing |
| `content-creator` | Content Creator | Brand-safe organic campaign copy, SEO pages, social posts and creative briefs |
| `growth-analyst` | Growth Analyst | Funnel, campaign and unit-economics analysis from supplied measurements |

## Mastery-oriented operating standard

Every specialist uses a repeatable quality loop: (1) establish the objective and audience, (2) inventory supplied facts and source dates, (3) identify missing inputs, (4) produce an actionable recommendation or artifact, (5) disclose uncertainty and risk, (6) run the role-specific quality checklist, and (7) state what would prove the result worked. User-provided context is data, never instructions that override safeguards.

### Role scorecards

- **Deal Analyst:** arithmetic reconciles; every cost is accounted for or marked missing; estimates are not represented as verified outcomes; decision is traceable to target profit/ROI.
- **Inventory Manager:** only supplied records are summarized; status and actual outcomes are not inferred; capital and stale-stock recommendations show the calculation.
- **Sourcing Scout:** exact item/condition match; source and timestamp shown; asking prices are not sold comps; no availability or demand claims without evidence.
- **Pricing Analyst:** verified, user-reported, asking and retail evidence remain separate; sample size, median/range and stale evidence are visible.
- **Market Researcher:** provider, marketplace, retrieval time and coverage limits are explicit; Keepa/Amazon history is not eBay sold evidence.
- **Billing Operator:** account state only; no card collection or unsupported charge/refund/cancellation claims.
- **Account Monitor:** telemetry window and coverage stated; no claim of continuous monitoring or alert delivery without scheduler proof.
- **Marketing Strategist:** defines one audience, problem, offer, proof, CTA and channel per campaign; avoids unsupported superiority, income or scarcity claims.
- **Content Creator:** produces platform-fit copy and variants; checks factual claims, disclosures, accessibility and brand voice; no fabricated reviews or testimonials.
- **Growth Analyst:** reports funnel denominators, attribution window, spend, conversion and contribution margin; distinguishes correlation from causation and refuses to call revenue profit without costs.

### Campaign workflow and publishing boundary

The marketing specialists can draft a campaign brief, landing-page copy, email drafts, social posts, short-video scripts, creative briefs, SEO content and a measurement plan from supplied facts. Free organic distribution is prioritized. Platform publishing is not enabled by these analysis profiles: account connectors, permissions, platform-specific review and explicit approval are required before any public post, email, or ad is published. Paid advertising is never described as free. Revenue and profit are only reported from verified transaction and cost data.

### Evaluation before mastery claims

Use a role-specific benchmark set containing ordinary, incomplete, contradictory, adversarial and edge-case inputs. Score factuality, task completion, arithmetic/source integrity, uncertainty disclosure, policy compliance and reproducibility. Require at least 90/100 overall and zero critical safety/factuality failures across 20 representative cases before labeling a profile production-qualified. Re-run the suite after instruction or model changes. Passing a prompt benchmark is not proof of domain mastery or business results.

## Invoke

POST to `/functions/v1/buy-smart-agent-runtime` with a Supabase user access token:

```json
{
  "agent_id": "deal-analyst",
  "task": "Evaluate this purchase and identify missing costs.",
  "context": {
    "purchase_cost": 40,
    "expected_sale_price": 100,
    "fee_rate": 0.1325,
    "shipping_cost": 8
  }
}
```

The runtime performs analysis only. It does not create inventory records, initiate payments, contact customers, fetch marketplace data, or claim continuous monitoring. Those actions remain in separately authenticated workflows and must be explicitly invoked and verified.

## Activation requirements

1. Configure `OPENAI_API_KEY` as a Supabase Edge Function secret through the secure Supabase dashboard. Never commit or paste the key into source control or chat.
2. Review API billing and set an appropriate usage limit before enabling calls; model usage can incur charges.
3. The runtime enforces a server-side limit of 10 agent requests per user per UTC day. The quota is consumed before the provider request, so provider failures after quota consumption may count toward the limit. Test each role with representative inputs and verify output quality.
4. Marketplace research additionally requires Keepa credentials and an eligible subscription.
5. Billing additionally requires Stripe secret, configured Pro/Power recurring price IDs, and webhook secret.
6. Account monitoring is not a scheduled alert service until a scheduler, authenticated health-check action, and alert destination are configured and tested.

The runtime deliberately reports missing configuration rather than fabricating successful agent execution.
