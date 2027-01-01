import test from "node:test";
import assert from "node:assert/strict";
import { calculateCampaignEconomics, validateCampaignScorecard } from "../src/campaign-economics.js";

const base = {
  landing_visits: 500, leads: 40, clicks: 120, orders: 20,
  gross_revenue: 2000, refunds: 100, discounts: 100,
  fulfillment_cost: 120, platform_fees: 60, marketing_spend: 300
};

test("keeps contribution explicitly incomplete when product and other variable costs are unknown", () => {
  const result = calculateCampaignEconomics(base);
  assert.equal(result.status, "calculated");
  assert.equal(result.contributionAfterListedVariableCosts, null);
  assert.equal(result.contributionCoverage, "product_and_other_variable_costs_unknown");
  assert.equal(result.actualCAC, null);
});

test("calculates contribution only when both additional variable-cost categories are known", () => {
  const result = calculateCampaignEconomics({ ...base, product_cost: 700, other_variable_costs: 40 });
  assert.equal(result.contributionBeforeProductAndOtherCosts, 1320);
  assert.equal(result.contributionAfterListedVariableCosts, 580);
  assert.equal(result.contributionCoverage, "complete_for_entered_variable_cost_categories");
});

test("calculates actual CAC using new customers rather than orders", () => {
  const result = calculateCampaignEconomics({
    ...base, product_cost: 700, other_variable_costs: 40, new_customers: 12
  });
  assert.equal(result.actualCAC, 25);
  assert.notEqual(result.actualCAC, base.marketing_spend / base.orders);
});

test("does not divide CAC by zero new customers", () => {
  const result = calculateCampaignEconomics({ ...base, new_customers: 0 });
  assert.equal(result.actualCAC, null);
  assert.equal(result.newCustomers, 0);
});

test("does not treat blank optional costs or customer count as zero", () => {
  const result = calculateCampaignEconomics({
    ...base, product_cost: "", other_variable_costs: null, new_customers: ""
  });
  assert.equal(result.contributionAfterListedVariableCosts, null);
  assert.equal(result.actualCAC, null);
});

test("computes AOV after discounts and before refunds", () => {
  const result = calculateCampaignEconomics({ ...base, new_customers: 12 });
  assert.equal(result.averageOrderValueAfterDiscounts, 95);
});

test("rejects fractional new customer counts and negative costs", () => {
  const result = validateCampaignScorecard({
    ...base, product_cost: -1, new_customers: 2.5
  });
  assert.equal(result.valid, false);
  assert.ok(result.errors.some(x => /product_cost/.test(x)));
  assert.ok(result.errors.some(x => /new_customers/.test(x)));
});

test("distinguishes a partial variable-cost record from a complete one", () => {
  const result = calculateCampaignEconomics({ ...base, product_cost: 700 });
  assert.equal(result.contributionAfterListedVariableCosts, null);
  assert.equal(result.contributionCoverage, "partial_variable_cost_data");
});
