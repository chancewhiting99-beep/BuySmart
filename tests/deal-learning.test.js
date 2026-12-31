import test from "node:test";
import assert from "node:assert/strict";
import { summarizeDealLearning } from "../src/deal-learning.js";

test("compares expected and actual contribution for complete sold records", () => {
  const result = summarizeDealLearning([{
    status: "sold", purchase_cost: 40, expected_sale_price: 100, fee_rate: 0.1325,
    shipping_cost: 8, packaging_cost: 1, promotion_cost: 2, return_allowance: 3,
    actual_sale_price: 95, actual_fees: 12, actual_other_costs: 11
  }]);
  assert.deepEqual(result, {
    completedSales: 1, incompleteSales: 0,
    expectedProfit: 32.75, actualProfit: 32, variance: -0.75
  });
});

test("excludes incomplete sold records instead of inventing missing costs", () => {
  const result = summarizeDealLearning([
    { status: "sold", purchase_cost: 10, expected_sale_price: 20, actual_sale_price: 19, actual_fees: 2 },
    { status: "researching", purchase_cost: 5, expected_sale_price: 10 }
  ]);
  assert.deepEqual(result, {
    completedSales: 0, incompleteSales: 1,
    expectedProfit: 0, actualProfit: 0, variance: 0
  });
});

test("returns zero totals when there are no sales", () => {
  assert.deepEqual(summarizeDealLearning([]), {
    completedSales: 0, incompleteSales: 0,
    expectedProfit: 0, actualProfit: 0, variance: 0
  });
});
