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
  const result = calculateAcquisitionGuardrail({ ...base, plannedCAC: 20, expectedCustomers: 10 });
  assert.ok(Math.abs(result.contributionBeforeMarketing - 38.6) < 1e-9);
  assert.ok(Math.abs(result.breakEvenCAC - 38.6) < 1e-9);
  assert.ok(Math.abs(result.maxAllowableCAC - 23.6) < 1e-9);
  assert.equal(result.plannedCACWithinTarget, true);
  assert.ok(Math.abs(result.contributionAfterPlannedCAC - 18.6) < 1e-9);
  assert.ok(Math.abs(result.maximumAcquisitionBudget - 236) < 1e-9);
  assert.ok(Math.abs(result.breakEvenROAS - (80 / 38.6)) < 1e-12);
  assert.ok(Math.abs(result.targetROAS - (80 / 23.6)) < 1e-12);
});

test("flags a planned CAC above the target ceiling without claiming negative contribution", () => {
  const result = calculateAcquisitionGuardrail({ ...base, plannedCAC: 25 });
  assert.equal(result.plannedCACWithinTarget, false);
  assert.ok(Math.abs(result.contributionAfterPlannedCAC - 13.6) < 1e-9);
});

test("does not recommend ad spend when the target contribution is impossible", () => {
  const result = calculateAcquisitionGuardrail({ ...base, targetContribution: 50, expectedCustomers: 5 });
  assert.equal(result.viableAtTarget, false);
  assert.equal(result.maxAllowableCAC, 0);
  assert.equal(result.maximumAcquisitionBudget, 0);
  assert.ok(Math.abs(result.targetShortfall - 11.4) < 1e-9);
  assert.equal(result.targetROAS, null);
});

test("does not show a positive break-even CAC when first-order contribution is already negative", () => {
  const result = calculateAcquisitionGuardrail({ ...base, productCost: 70 });
  assert.ok(result.contributionBeforeMarketing < 0);
  assert.equal(result.breakEvenCAC, null);
  assert.equal(result.maxAllowableCAC, 0);
  assert.equal(result.breakEvenROAS, null);
  assert.equal(formatAcquisitionGuardrail(result).breakEvenCAC, "No positive CAC");
});

test("requires explicit known values and rejects invalid rates and costs", () => {
  assert.throws(() => calculateAcquisitionGuardrail({ ...base, productCost: "" }), /Complete every required/);
  assert.throws(() => calculateAcquisitionGuardrail({ ...base, paymentFeeRate: "" }), /Complete every required/);
  assert.throws(() => calculateAcquisitionGuardrail({ ...base, paymentFeeRate: 1 }), /payment fee/);
  assert.throws(() => calculateAcquisitionGuardrail({ ...base, productCost: -1 }), /non-negative/);
  assert.throws(() => calculateAcquisitionGuardrail({ ...base, plannedCAC: -1 }), /Planned customer/);
  assert.throws(() => calculateAcquisitionGuardrail({ ...base, expectedCustomers: 1.5 }), /whole number/);
});

test("keeps optional CAC and order budget unknown rather than inventing values", () => {
  const result = calculateAcquisitionGuardrail(base);
  const formatted = formatAcquisitionGuardrail(result);
  assert.equal(result.plannedCACWithinTarget, null);
  assert.equal(result.maximumAcquisitionBudget, null);
  assert.equal(formatted.maximumAcquisitionBudget, "Enter expected new customers to calculate");
});
