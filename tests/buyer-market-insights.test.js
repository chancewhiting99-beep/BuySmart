import test from "node:test";
import assert from "node:assert/strict";
import { buildBuyerMarketInsights } from "../src/buyer-market-insights.js";
import { buildGrowthPack, formatGrowthPack } from "../src/growth-studio.js";

const base = {
  business: "Northstar Goods",
  product: "Checkout Recovery Kit",
  audience: "small ecommerce stores",
  problem: "visitors abandon checkout before paying",
  offer: "A practical checkout review workflow"
};

test("organizes buyer attributes and labels customer-derived inputs as owner-reported evidence", () => {
  const report = buildBuyerMarketInsights({
    buyerContext: "Owner of a small online home-goods store",
    buyingTrigger: "Checkout completion has fallen after a site redesign",
    desiredOutcome: "Understand where buyers abandon checkout",
    decisionCriteria: "Works with current store and is easy to maintain",
    researchBasis: "customer_interviews",
    researchSampleSize: "12"
  });
  assert.equal(report.coverage.score, 4);
  assert.equal(report.coverage.total, 8);
  assert.equal(report.evidence.label, "Customer interviews or conversations");
  assert.equal(report.evidence.sampleSize, 12);
  assert.equal(report.attributes.find(x => x.key === "buyingTrigger").status, "owner_reported_customer_evidence");
  assert.match(report.evidence.note, /not independently checked/);
  assert.match(report.coverage.disclaimer, /does not measure market size/);
});

test("keeps owner hypotheses separate from customer evidence", () => {
  const report = buildBuyerMarketInsights({
    buyerContext: "Independent digital product creators",
    desiredOutcome: "A clearer product launch",
    researchBasis: "owner_hypothesis",
    researchSampleSize: "20"
  });
  assert.equal(report.evidence.status, "owner_hypothesis");
  assert.equal(report.evidence.sampleSize, null);
  assert.ok(report.attributes.filter(x => x.value).every(x => x.status === "owner_hypothesis"));
  assert.match(report.evidence.note, /not customer-validated/);
});

test("unknown or unsupported evidence sources never become verified research", () => {
  const report = buildBuyerMarketInsights({
    buyerContext: "Small ecommerce teams",
    buyingTrigger: "A seasonal promotion",
    researchBasis: "mystery_database",
    researchSampleSize: "400"
  });
  assert.equal(report.evidence.status, "unknown_or_unverified");
  assert.equal(report.evidence.sampleSize, null);
  assert.ok(report.attributes.filter(x => x.value).every(x => x.status === "unverified_owner_input"));
});

test("missing buyer attributes stay explicitly unknown and coverage means completeness only", () => {
  const report = buildBuyerMarketInsights({});
  assert.equal(report.coverage.score, 0);
  assert.equal(report.coverage.percentage, 0);
  assert.equal(report.unknowns.length, 8);
  assert.ok(report.attributes.every(x => x.status === "unknown" && x.value === null));
  assert.match(report.coverage.disclaimer, /does not measure.*offer-market fit/);
});

test("does not ingest or infer sensitive demographic attributes", () => {
  const report = buildBuyerMarketInsights({
    buyerContext: "Owners of small online shops",
    age: "25-34",
    gender: "not supplied",
    healthCondition: "not supplied",
    religion: "not supplied"
  });
  const serialized = JSON.stringify(report);
  assert.doesNotMatch(serialized, /25-34|healthCondition|religion|gender/);
  assert.match(report.privacyNote, /Do not infer demographics or personal traits/);
});

test("campaign packs and exports include the buyer market profile without inventing missing attributes", () => {
  const pack = buildGrowthPack({
    ...base,
    buyerContext: "Owner of a small online home-goods store",
    buyingTrigger: "Checkout completion has dropped after a redesign",
    desiredOutcome: "Find friction in the checkout journey",
    decisionCriteria: "Compatibility with the current store",
    currentAlternative: "Manual review of analytics",
    buyerConstraints: "Limited time and no dedicated developer",
    fitBoundary: "Stores needing a full checkout replacement",
    researchBasis: "owner_hypothesis"
  });
  assert.equal(pack.buyerInsights.attributes.find(x => x.key === "buyerContext").value, "Owner of a small online home-goods store");
  assert.equal(pack.buyerInsights.attributes.find(x => x.key === "fitBoundary").value, "Stores needing a full checkout replacement");
  const output = formatGrowthPack(pack);
  assert.match(output, /Buyer market insight profile/);
  assert.match(output, /Owner hypothesis — not customer-validated/);
  assert.match(output, /Stores needing a full checkout replacement/);
  assert.match(output, /Do not enter customer names/);
});
