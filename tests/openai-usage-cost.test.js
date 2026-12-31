import test from "node:test";
import assert from "node:assert/strict";
import { calculateOpenAIUsageCost } from "../supabase/functions/buy-smart-agent-runtime/openai-usage-cost.js";

test("prices gpt-6-luna default tier using uncached, cached, and output rates", () => {
  const result = calculateOpenAIUsageCost("gpt-6-luna", "default", {
    input_tokens: 10000,
    input_tokens_details: { cached_tokens: 2000 },
    output_tokens: 1000
  });
  assert.equal(result.cachedInputTokens, 2000);
  assert.equal(result.providerCostUsd, 0.0000016);
  assert.match(result.pricingBasis, /gpt-6-luna/);
});

test("unknown models and service tiers remain unpriced", () => {
  for (const [model, tier] of [["gpt-6.3-astra", "default"], ["gpt-6-luna", "scale"], ["gpt-6-luna", "fast"]]) {
    const result = calculateOpenAIUsageCost(model, tier, {
      input_tokens: 100, input_tokens_details: { cached_tokens: 0 }, output_tokens: 50
    });
    assert.equal(result.providerCostUsd, null);
    assert.equal(result.pricingBasis, null);
  }
});

test("missing or invalid usage details remain unpriced", () => {
  assert.equal(calculateOpenAIUsageCost("gpt-6-luna", "default", {}).providerCostUsd, null);
  assert.equal(calculateOpenAIUsageCost("gpt-6-luna", "default", {
    input_tokens: 10, input_tokens_details: { cached_tokens: 11 }, output_tokens: 1
  }).providerCostUsd, null);
});
