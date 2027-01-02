import test from "node:test";
import assert from "node:assert/strict";
import { assessGrowthReadiness, preflightCampaign, inspectCampaignMetrics } from "../src/growth-intelligence.js";

const campaign = {
  business: "Northstar Goods", product: "Checkout Recovery Kit",
  audience: "small ecommerce stores", problem: "checkout abandonment",
  offer: "A practical recovery workflow", proof: "A real product demonstration",
  cta: "See the workflow", destination: "https://example.com/product",
  tracking: "verified", channel: "onsite", consent: "not_applicable",
  economicsKnown: true
};

test("readiness identifies missing foundations and does not pretend the score predicts sales", () => {
  const result = assessGrowthReadiness({ business: "Store" });
  assert.ok(result.blockers.length >= 4);
  assert.match(result.summary, /not a prediction of sales/);
  assert.ok(result.score < 100);
});

test("readiness rewards evidence without concealing unknowns", () => {
  const result = assessGrowthReadiness(campaign);
  assert.equal(result.blockers.length, 0);
  assert.equal(result.warnings.length, 0);
  assert.equal(result.score, 100);
});

test("preflight blocks invalid destination and unknown tracking", () => {
  const result = preflightCampaign({ ...campaign, destination: "http://example.com", tracking: "unknown" });
  assert.equal(result.ready, false);
  assert.ok(result.blockers.some(x => /HTTPS/.test(x)));
  assert.ok(result.blockers.some(x => /Tracking status/.test(x)));
});

test("preflight fails closed for email when consent is not verified", () => {
  const result = preflightCampaign({ ...campaign, channel: "email", consent: "unknown" });
  assert.equal(result.ready, false);
  assert.ok(result.blockers.some(x => /consent is not verified/.test(x)));
});

test("preflight allows verified consent and tracks warnings separately", () => {
  const result = preflightCampaign({ ...campaign, channel: "sms", consent: "verified", proof: "" });
  assert.equal(result.ready, true);
  assert.ok(result.warnings.some(x => /proof/.test(x)));
});

test("metric integrity flags impossible counts and missing traffic denominator", () => {
  const result = inspectCampaignMetrics({ landing_visits: 0, leads: 3, clicks: 2, orders: 1 });
  assert.ok(result.warnings.some(x => /exceed landing visits/.test(x)));
  assert.ok(result.warnings.some(x => /zero recorded visits/.test(x)));
});

test("metric integrity accepts consistent non-negative metrics", () => {
  const result = inspectCampaignMetrics({ landing_visits: 100, leads: 10, clicks: 20, orders: 4, gross_revenue: 400, refunds: 0, discounts: 20, fulfillment_cost: 30, platform_fees: 12, marketing_spend: 50 });
  assert.deepEqual(result.warnings, []);
});


test("metric integrity checks optional economics fields and sales deductions", () => {
  const result = inspectCampaignMetrics({
    landing_visits: 100, leads: 5, clicks: 10, orders: 4,
    gross_revenue: 100, refunds: 80, discounts: 30,
    fulfillment_cost: 5, platform_fees: 3, marketing_spend: 10,
    product_cost: -2, other_variable_costs: 0, new_customers: 1.5
  });
  assert.ok(result.warnings.some(x => /product cost/.test(x)));
  assert.ok(result.warnings.some(x => /new customers/i.test(x)));
  assert.ok(result.warnings.some(x => /Refunds and discounts exceed gross revenue/.test(x)));
});


test("metric integrity flags first-purchase counts and revenue outside total campaign scope", () => {
  const result = inspectCampaignMetrics({
    landing_visits: 100, leads: 5, clicks: 10, orders: 4,
    gross_revenue: 100, refunds: 0, discounts: 0,
    fulfillment_cost: 5, platform_fees: 3, marketing_spend: 10,
    first_time_orders: 5, first_time_gross_revenue: 120
  });
  assert.ok(result.warnings.some(x => /First-purchase orders exceed total orders/.test(x)));
  assert.ok(result.warnings.some(x => /First-purchase gross revenue exceeds total gross revenue/.test(x)));
});


test("metric integrity flags inconsistent first-time deductions and customer counts", () => {
  const result = inspectCampaignMetrics({
    landing_visits: 100, leads: 5, clicks: 10, orders: 8,
    gross_revenue: 1000, refunds: 20, discounts: 30,
    fulfillment_cost: 50, platform_fees: 30, marketing_spend: 100,
    new_customers: 6, first_time_orders: 5,
    first_time_gross_revenue: 400, first_time_discounts: 250, first_time_refunds: 200
  });
  assert.ok(result.warnings.some(x => /differs from distinct new customers/.test(x)));
  assert.ok(result.warnings.some(x => /exceed first-purchase gross revenue/.test(x)));
});


test("metric integrity warns when first-purchase costs exceed campaign-wide costs", () => {
  const result = inspectCampaignMetrics({
    landing_visits: 100, leads: 5, clicks: 10, orders: 8,
    gross_revenue: 1000, refunds: 20, discounts: 30,
    fulfillment_cost: 50, platform_fees: 30, marketing_spend: 100,
    product_cost: 400, other_variable_costs: 20,
    first_time_product_cost: 450, first_time_fulfillment_cost: 55
  });
  assert.ok(result.warnings.some(x => /First-purchase product cost exceeds total product cost/.test(x)));
  assert.ok(result.warnings.some(x => /First-purchase fulfillment cost exceeds total fulfillment cost/.test(x)));
});
