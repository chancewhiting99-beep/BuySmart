import test from "node:test";
import assert from "node:assert/strict";
import { calculateAgentEconomicValue, wageBenchmarks } from "../src/agent-economic-value.js";

test("all ten BUY SMART agents have explicit labor comparators", () => {
  assert.equal(Object.keys(wageBenchmarks).length, 10);
  for (const row of Object.values(wageBenchmarks)) {
    assert.ok(row.hourlyMedianUsd > 0);
    assert.equal(row.source, "BLS OEWS May 2025");
  }
});

test("economic value separates labor proxy from evidenced business impact", () => {
  const result = calculateAgentEconomicValue({
    agentId: "deal-analyst", minutesWorked: 30,
    attributedCollectedRevenue: 120, refunds: 10, variableCosts: 15,
    verifiedSavings: 20, distinctPreventedLoss: 5, evidenceVerified: true
  });
  assert.equal(result.workEquivalentUsd, 18.68);
  assert.equal(result.netContributionUsd, 95);
  assert.equal(result.verifiedBusinessImpactUsd, 120);
  assert.equal(result.status, "EVIDENCE_RECORDED");
});

test("unverified activity is not presented as realized business value", () => {
  const result = calculateAgentEconomicValue({
    agentId: "content-creator", minutesWorked: 60,
    attributedCollectedRevenue: 0, evidenceVerified: false
  });
  assert.equal(result.workEquivalentUsd, 37.87);
  assert.equal(result.verifiedBusinessImpactUsd, 0);
  assert.equal(result.status, "UNVERIFIED_ESTIMATE");
});

test("rejects invalid agent ids and negative or non-finite amounts", () => {
  assert.throws(() => calculateAgentEconomicValue({ agentId: "unknown" }), /Unknown agentId/);
  assert.throws(() => calculateAgentEconomicValue({ agentId: "deal-analyst", minutesWorked: -1 }), /minutesWorked/);
  assert.throws(() => calculateAgentEconomicValue({ agentId: "deal-analyst", variableCosts: Infinity }), /variableCosts/);
});
