// Standard short-context API rates in USD per 1M tokens.
// Keep this table narrow: unknown models/tiers stay unpriced, never guessed.
const RATE_CARDS = {
  "gpt-6-luna:default": {
    input: 0.10,
    cachedInput: 0.01,
    output: 0.50,
    basis: "OpenAI API standard gpt-6-luna short-context rates; USD per 1M tokens; pricing checked 2026-12-30"
  }
};

export function calculateOpenAIUsageCost(model, serviceTier, usage) {
  const inputTokens = usage?.input_tokens;
  const outputTokens = usage?.output_tokens;
  const cachedInputTokens = usage?.input_tokens_details?.cached_tokens;
  const rate = RATE_CARDS[`${model}:${serviceTier}`];

  if (!rate ||
      !Number.isInteger(inputTokens) || inputTokens < 0 ||
      !Number.isInteger(outputTokens) || outputTokens < 0 ||
      !Number.isInteger(cachedInputTokens) || cachedInputTokens < 0 ||
      cachedInputTokens > inputTokens) {
    return { cachedInputTokens: Number.isInteger(cachedInputTokens) ? cachedInputTokens : null, providerCostUsd: null, pricingBasis: null };
  }

  const cost = (
    (inputTokens - cachedInputTokens) * rate.input +
    cachedInputTokens * rate.cachedInput +
    outputTokens * rate.output
  ) / 1_000_000;

  return {
    cachedInputTokens,
    providerCostUsd: Number(cost.toFixed(10)),
    pricingBasis: rate.basis
  };
}
