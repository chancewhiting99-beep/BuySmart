import test from "node:test";
import assert from "node:assert/strict";
import { calculateAcquisitionGuardrail, formatAcquisitionGuardrail } from "../src/acquisition-economics.js";

const base = {
  averageOrderValue: 80,
  productCost: 25,
  fulfillmentCost: 8,
  paymentFeeRate: 0.03,
  returnAllowance: 4,
  otherVariableCosts: 2,
  targetContribution: 15
};

test("calculates break-even and target acquisition ceilings from explicit costs", () => {
  const result = calculateAcquisitionGuardrail({ ...base, plannedCAC: 20, expectedOrders: 10 });
  assert.equal(result.contributionBeforeMarketing, 38.6);
  assert.equal(result.breakEvenCAC, 38.6);
  assert.equal(result.maxAllowableCAC, 23.6);
  assert.equal(result.plannedCACWithinTarget, true);
  assert.equal(result.contributionAfterPlannedCAC, 18.6);
  assert.equal(result.maximumCampaignBudget, 236);
  assert.ok(Math.abs(result.breakEvenROAS - (80 / 38.6)) < 1e-12);
  assert.ok(Math.abs(result.targetROAS - (80 / 23.6)) < 1e-12);
});

test("flags a planned CAC above the target ceiling without claiming negative contribution", () => {
  const result = calculateAcquisitionGuardrail({ ...base, plannedCAC: 25 });
  assert.equal(result.plannedCACWithinTarget, false);
  assert.equal(result.contributionAfterPlannedCAC, 13.6);
});

test("does not recommend ad spend when the target contribution is impossible", () => {
  const result = calculateAcquisitionGuardrail({ ...base, targetContribution: 50, expectedOrders: 5 });
  assert.equal(result.viableAtTarget, false);
  assert.equal(result.maxAllowableCAC, 0);
  assert.equal(result.maximumCampaignBudget, 0);
  assert.equal(result.targetShortfall, 11.4);
  assert.equal(result.targetROAS, null);
});

test("requires explicit known values and rejects invalid rates and costs", () => {
  assert.throws(() => calculateAcquisitionGuardrail({ ...base, productCost: "" }), /Complete every required/);
  assert.throws(() => calculateAcquisitionGuardrail({ ...base, paymentFeeRate: 1 }), /payment fee/);
  assert.throws(() => calculateAcquisitionGuardrail({ ...base, productCost: -1 }), /non-negative/);
  assert.throws(() => calculateAcquisitionGuardrail({ ...base, plannedCAC: -1 }), /Planned customer/);
  assert.throws(() => calculateAcquisitionGuardrail({ ...base, expectedOrders: 1.5 }), /whole number/);
});

test("keeps optional CAC and order budget unknown rather than inventing values", () => {
  const result = calculateAcquisitionGuardrail(base);
  const formatted = formatAcquisitionGuardrail(result);
  assert.equal(result.plannedCACWithinTarget, null);
  assert.equal(result.maximumCampaignBudget, null);
  assert.equal(formatted.maximumCampaignBudget, "Enter expected orders to calculate");
});
