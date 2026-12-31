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
