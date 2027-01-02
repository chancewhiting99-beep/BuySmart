const clean = value => String(value ?? "").replace(/[\u0000-\u001f\u007f]/g, " ").replace(/\s+/g, " ").trim();

const EVIDENCE_SOURCES = {
  customer_interviews: "Customer interviews or conversations",
  surveys: "Customer surveys",
  support_conversations: "Customer support conversations",
  reviews: "Customer reviews or feedback",
  observed_behavior: "Observed customer behavior",
  owner_hypothesis: "Owner hypothesis or market assumption",
  unknown: "Not specified"
};

const EVIDENCE_BACKED = new Set([
  "customer_interviews", "surveys", "support_conversations", "reviews", "observed_behavior"
]);

const ATTRIBUTE_DEFINITIONS = [
  ["buyerContext", "Buyer context or role", "Describe the kind of business, role or situation. Avoid sensitive personal traits."],
  ["buyingTrigger", "Buying trigger or moment", "What event or situation causes this buyer to look for a solution?"],
  ["desiredOutcome", "Desired outcome", "What practical change does the buyer want? Do not promise the product will deliver it unless supported."],
  ["decisionCriteria", "Decision criteria", "What does the buyer compare: price, fit, setup, compatibility, service, quality or something else?"],
  ["currentAlternative", "Current alternative or workaround", "What do they use, do or tolerate today?"],
  ["buyerConstraints", "Constraints or trade-offs", "What limits the decision: time, budget, skills, stock, compatibility or internal approval?"],
  ["buyerObjection", "Main concern or objection", "What concern has a real buyer raised, or what assumption needs validation?"],
  ["fitBoundary", "Who is not a fit", "Which situations, needs or requirements make this offer unsuitable?"]
];

export function buildBuyerMarketInsights(input = {}) {
  const basis = Object.hasOwn(EVIDENCE_SOURCES, input.researchBasis)
    ? input.researchBasis
    : "unknown";
  const sampleRaw = Number(input.researchSampleSize);
  const sampleSize = Number.isInteger(sampleRaw) && sampleRaw > 0 && sampleRaw <= 1000000
    ? sampleRaw
    : null;
  const evidenceBacked = EVIDENCE_BACKED.has(basis);
  const evidenceLabel = EVIDENCE_SOURCES[basis];
  const attributes = ATTRIBUTE_DEFINITIONS.map(([key, label, prompt]) => {
    const value = clean(input[key]);
    const status = !value
      ? "unknown"
      : evidenceBacked
        ? "owner_reported_customer_evidence"
        : basis === "owner_hypothesis"
          ? "owner_hypothesis"
          : "unverified_owner_input";
    return {
      key, label, value: value || null, prompt, status,
      statusLabel: status === "unknown"
        ? "Unknown — research needed"
        : status === "owner_reported_customer_evidence"
          ? "Owner-reported customer evidence — source not independently verified"
          : status === "owner_hypothesis"
            ? "Owner hypothesis — not customer-validated"
            : "Owner-supplied input — evidence basis not specified"
    };
  });
  const supplied = attributes.filter(item => item.value);
  const missing = attributes.filter(item => !item.value);
  const coverage = {
    score: supplied.length,
    total: attributes.length,
    percentage: Math.round(supplied.length / attributes.length * 100),
    disclaimer: "This measures how many buyer-context fields were supplied. It does not measure market size, customer truth, offer-market fit, demand or likelihood of purchase."
  };
  const evidence = {
    basis,
    label: evidenceLabel,
    sampleSize: evidenceBacked ? sampleSize : null,
    status: evidenceBacked
      ? "owner_reported_customer_evidence"
      : basis === "owner_hypothesis"
        ? "owner_hypothesis"
        : "unknown_or_unverified",
    note: evidenceBacked
      ? "The business owner identified this as customer-derived information. SoldMargin has not independently checked the source, sample, representativeness or accuracy."
      : basis === "owner_hypothesis"
        ? "Treat these details as hypotheses to test in customer conversations; they are not customer-validated or established market facts."
        : "The evidence basis is not specified. Do not present these details as verified customer research."
  };
  const messageGuidance = [
    ["Start with the real buying moment", input.buyingTrigger],
    ["Connect to the buyer's stated outcome", input.desiredOutcome],
    ["Help the buyer compare using their criteria", input.decisionCriteria],
    ["Acknowledge the current alternative", input.currentAlternative],
    ["Address the real constraint", input.buyerConstraints],
    ["Answer the stated concern with verified facts", input.buyerObjection],
    ["Let unsuitable buyers self-select out", input.fitBoundary]
  ].filter(([, value]) => clean(value)).map(([purpose, value]) => ({ purpose, detail: clean(value) }));
  return {
    attributes,
    coverage,
    evidence,
    messageGuidance,
    unknowns: missing.map(item => item.label),
    privacyNote: "Use business context and relevant buying behavior only. Do not enter customer names, contact details, precise location, or sensitive/protected personal attributes. Do not infer demographics or personal traits from behavior."
  };
}
