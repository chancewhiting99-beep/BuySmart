import test from "node:test";
import assert from "node:assert/strict";
import { calculatePurchaseCeiling } from "../src/purchase-ceiling.js";

test("calculates maximum buy price after fees, costs and target profit", () => {
  const result = calculatePurchaseCeiling({salePrice:100,feeRate:.1325,shippingCost:8,otherCosts:3,targetProfit:20});
  assert.equal(result.maximumBuyPrice,55.75);
  assert.equal(result.downsideSalePrice,85);
  assert.equal(result.downsideMaximumBuyPrice,42.76);
});

test("returns no positive purchase budget when target profit exceeds proceeds", () => {
  const result = calculatePurchaseCeiling({salePrice:20,feeRate:.15,shippingCost:8,otherCosts:4,targetProfit:10});
  assert.ok(result.maximumBuyPrice < 0);
  assert.ok(result.downsideMaximumBuyPrice < 0);
});

test("rejects invalid sale price and fee rate", () => {
  assert.throws(() => calculatePurchaseCeiling({salePrice:0,feeRate:.1,shippingCost:1,otherCosts:1,targetProfit:1}), /greater than zero/);
  assert.throws(() => calculatePurchaseCeiling({salePrice:10,feeRate:1,shippingCost:1,otherCosts:1,targetProfit:1}), /below 100%/);
});
