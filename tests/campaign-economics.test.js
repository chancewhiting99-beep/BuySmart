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


test("separates first-purchase outcomes from repeat orders and revenue", () => {
  const result = calculateCampaignEconomics({
    ...base, new_customers: 8, first_time_orders: 8,
    first_time_gross_revenue: 800, first_time_discounts: 40, first_time_refunds: 20
  });
  assert.equal(result.firstTimeOrders, 8);
  assert.equal(result.firstTimeNetRevenue, 740);
  assert.equal(result.repeatOrders, 12);
  assert.equal(result.repeatNetRevenue, 1060);
  assert.equal(result.firstTimeRevenueShare, 740 / 1800);
});

test("keeps first-time and repeat revenue unknown until all first-order deductions are known", () => {
  const result = calculateCampaignEconomics({
    ...base, first_time_orders: 8, first_time_gross_revenue: 800,
    first_time_discounts: 40, first_time_refunds: null
  });
  assert.equal(result.firstTimeNetRevenue, null);
  assert.equal(result.repeatNetRevenue, null);
});

test("does not invent first-time order or revenue splits when fields are blank", () => {
  const result = calculateCampaignEconomics(base);
  assert.equal(result.firstTimeOrders, null);
  assert.equal(result.firstTimeNetRevenue, null);
  assert.equal(result.repeatOrders, null);
  assert.equal(result.repeatNetRevenue, null);
});

test("rejects invalid first-time buyer counts and monetary values", () => {
  const result = validateCampaignScorecard({
    ...base, first_time_orders: 1.5, first_time_gross_revenue: -10
  });
  assert.equal(result.valid, false);
  assert.ok(result.errors.some(x => /first_time_orders/.test(x)));
  assert.ok(result.errors.some(x => /first_time_gross_revenue/.test(x)));
});


test("does not derive repeat orders or revenue from an impossible first-time cohort", () => {
  const result = calculateCampaignEconomics({
    ...base, first_time_orders: 25,
    first_time_gross_revenue: 2500, first_time_discounts: 0, first_time_refunds: 0
  });
  assert.equal(result.repeatOrders, null);
  assert.equal(result.repeatNetRevenue, null);
  assert.equal(result.firstTimeRevenueShare, null);
});


test("calculates first-time cohort contribution only with complete first-order revenue and costs", () => {
  const result = calculateCampaignEconomics({
    ...base, new_customers: 8, first_time_orders: 8,
    first_time_gross_revenue: 800, first_time_discounts: 40, first_time_refunds: 20,
    first_time_product_cost: 280, first_time_fulfillment_cost: 48,
    first_time_platform_fees: 24, first_time_other_variable_costs: 16
  });
  assert.equal(result.firstTimeNetRevenue, 740);
  assert.equal(result.firstTimeVariableCosts, 368);
  assert.equal(result.firstTimeContributionBeforeMarketing, 372);
  assert.equal(result.firstTimeContributionAfterAcquisition, 72);
  assert.equal(result.firstTimeContributionPerNewCustomer, 9);
  assert.equal(result.cohortCountsReconcile, true);
});

test("does not report first-time cohort contribution when any cohort cost is unknown", () => {
  const result = calculateCampaignEconomics({
    ...base, new_customers: 8, first_time_orders: 8,
    first_time_gross_revenue: 800, first_time_discounts: 40, first_time_refunds: 20,
    first_time_product_cost: 280, first_time_fulfillment_cost: 48,
    first_time_platform_fees: 24, first_time_other_variable_costs: null
  });
  assert.equal(result.firstTimeContributionBeforeMarketing, null);
  assert.equal(result.firstTimeContributionAfterAcquisition, null);
});

test("does not allocate campaign spend to a mismatched first-time cohort", () => {
  const result = calculateCampaignEconomics({
    ...base, new_customers: 8, first_time_orders: 7,
    first_time_gross_revenue: 800, first_time_discounts: 40, first_time_refunds: 20,
    first_time_product_cost: 280, first_time_fulfillment_cost: 48,
    first_time_platform_fees: 24, first_time_other_variable_costs: 16
  });
  assert.equal(result.firstTimeContributionBeforeMarketing, 372);
  assert.equal(result.firstTimeContributionAfterAcquisition, null);
  assert.equal(result.firstTimeContributionPerNewCustomer, null);
});

test("rejects negative first-time cohort costs", () => {
  const result = validateCampaignScorecard({
    ...base, first_time_product_cost: -1
  });
  assert.equal(result.valid, false);
  assert.ok(result.errors.some(x => /first_time_product_cost/.test(x)));
});
