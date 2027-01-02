/**
 * SoldMargin agent economic-value reference.
 * BLS hourly medians are labor-equivalent comparators, not agent revenue,
 * service prices, guaranteed savings, or proof of replacement productivity.
 */
export const wageBenchmarks = {
  "deal-analyst": { occupation: "Buyers and purchasing agents", hourlyMedianUsd: 37.36, source: "BLS OEWS May 2025" },
  "inventory-manager": { occupation: "Shipping, receiving, and inventory clerks", hourlyMedianUsd: 21.76, source: "BLS OEWS May 2025" },
  "sourcing-scout": { occupation: "Buyers and purchasing agents", hourlyMedianUsd: 37.36, source: "BLS OEWS May 2025" },
  "pricing-analyst": { occupation: "Market research analysts and marketing specialists", hourlyMedianUsd: 37.87, source: "BLS OEWS May 2025" },
  "market-researcher": { occupation: "Market research analysts and marketing specialists", hourlyMedianUsd: 37.87, source: "BLS OEWS May 2025" },
  "billing-operator": { occupation: "Bookkeeping, accounting, and auditing clerks", hourlyMedianUsd: 24.36, source: "BLS OEWS May 2025" },
  "account-monitor": { occupation: "Business operations specialists, all other", hourlyMedianUsd: 39.93, source: "BLS OEWS May 2025" },
  "marketing-strategist": { occupation: "Market research analysts and marketing specialists", hourlyMedianUsd: 37.87, source: "BLS OEWS May 2025" },
  "content-creator": { occupation: "Market research analysts and marketing specialists (broad proxy)", hourlyMedianUsd: 37.87, source: "BLS OEWS May 2025" },
  "growth-analyst": { occupation: "Management analysts", hourlyMedianUsd: 48.97, source: "BLS OEWS May 2025" }
};

const finiteNonNegative = (value, field) => {
  const number = Number(value ?? 0);
  if (!Number.isFinite(number) || number < 0) throw new TypeError(`${field} must be a finite non-negative number`);
  return number;
};

export function calculateAgentEconomicValue(input) {
  const benchmark = wageBenchmarks[input?.agentId];
  if (!benchmark) throw new TypeError("Unknown agentId");
  const minutes = finiteNonNegative(input.minutesWorked, "minutesWorked");
  const revenue = finiteNonNegative(input.attributedCollectedRevenue, "attributedCollectedRevenue");
  const refunds = finiteNonNegative(input.refunds, "refunds");
  const variableCosts = finiteNonNegative(input.variableCosts, "variableCosts");
  const verifiedSavings = finiteNonNegative(input.verifiedSavings, "verifiedSavings");
  const distinctPreventedLoss = finiteNonNegative(input.distinctPreventedLoss, "distinctPreventedLoss");
  const workEquivalentUsd = Number((minutes / 60 * benchmark.hourlyMedianUsd).toFixed(2));
  const netContributionUsd = Number((revenue - refunds - variableCosts).toFixed(2));
  const verifiedBusinessImpactUsd = Number((netContributionUsd + verifiedSavings + distinctPreventedLoss).toFixed(2));
  return {
    agentId: input.agentId,
    laborBenchmark: benchmark,
    minutesWorked: minutes,
    workEquivalentUsd,
    attributedCollectedRevenue: revenue,
    refunds,
    variableCosts,
    netContributionUsd,
    verifiedSavings,
    distinctPreventedLoss,
    verifiedBusinessImpactUsd,
    status: input.evidenceVerified === true ? "EVIDENCE_RECORDED" : "UNVERIFIED_ESTIMATE",
    note: "Work-equivalent value is a wage proxy. Business impact is only decision-grade when revenue, costs, savings and loss avoidance are independently evidenced and not double-counted."
  };
}
