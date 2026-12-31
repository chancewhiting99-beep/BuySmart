import test from "node:test";
import assert from "node:assert/strict";
import { calculateDeal } from "../supabase/functions/calculate-deal/calculator.js";

const base = {
  purchaseCost: 40,
  salePrice: 100,
  feeRate: 0.13,
  shippingCost: 8,
  packagingCost: 1,
  promotionCost: 0,
  returnAllowance: 2,
  targetProfit: 15,
  targetRoi: 0.2
};

test("profitable deal meeting both targets is BUY", () => {
  const result = calculateDeal(base);
  assert.equal(result.decision, "BUY");
  assert.equal(result.estimatedProfit, 36);
  assert.equal(result.estimatedRoi, 0.9);
  assert.equal(result.fees, 13);
  assert.equal(result.totalCosts, 64);
  assert.equal(result.breakEvenSalePrice, 58.62);
  assert.equal(result.maximumBuyPrice, 61);
});

test("positive deal missing profit target is REVIEW", () => {
  const result = calculateDeal({ ...base, targetProfit: 40 });
  assert.equal(result.decision, "REVIEW");
  assert.equal(result.estimatedProfit, 36);
});

test("loss-making deal is PASS", () => {
  const result = calculateDeal({ ...base, salePrice: 50 });
  assert.equal(result.decision, "PASS");
  assert.equal(result.estimatedProfit, -7.5);
});

test("zero purchase cost does not divide by zero", () => {
  const result = calculateDeal({
    ...base,
    purchaseCost: 0,
    salePrice: 50,
    shippingCost: 2,
    packagingCost: 0,
    returnAllowance: 0,
    targetProfit: 10,
    targetRoi: 0
  });
  assert.equal(result.decision, "BUY");
  assert.equal(result.estimatedRoi, 0);
  assert.equal(result.estimatedProfit, 41.5);
});

test("promotion and return allowances are included in costs", () => {
  const result = calculateDeal({
    ...base,
    promotionCost: 3,
    returnAllowance: 4
  });
  assert.equal(result.totalCosts, 69);
  assert.equal(result.estimatedProfit, 31);
});

test("ROI target can cause REVIEW even when profit target is met", () => {
  const result = calculateDeal({ ...base, targetRoi: 1 });
  assert.equal(result.decision, "REVIEW");
});
