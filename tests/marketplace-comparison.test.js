import test from "node:test";
import assert from "node:assert/strict";
import { compareMarketplaceScenarios } from "../src/marketplace-comparison.js";

const base = { buy: 40, sale: 100, pack: 1, promo: 0, returns: 2, target: 15 };

test("ranks scenarios by estimated profit after each fee and shipping assumption", () => {
  const result = compareMarketplaceScenarios(base, [
    { name: "Higher fee", fee: 15, shipping: 8 },
    { name: "Lower fee", fee: 10, shipping: 6 }
  ]);
  assert.equal(result[0].name, "Lower fee");
  assert.equal(result[0].profit, 41);
  assert.equal(result[1].profit, 34);
});

test("calculates ROI, break-even and screening status", () => {
  const [result] = compareMarketplaceScenarios(base, [
    { name: "Channel", fee: 10, shipping: 6 }
  ]);
  assert.ok(Math.abs(result.roi - 102.5) < 1e-9);
  assert.equal(result.breakEven, 49 / 0.9);
  assert.equal(result.decision, "BUY");
});

test("does not divide by zero for a zero purchase price", () => {
  const [result] = compareMarketplaceScenarios({ ...base, buy: 0 }, [
    { name: "No buy cost", fee: 10, shipping: 6 }
  ]);
  assert.equal(result.roi, 0);
});

test("rejects invalid fee rates and negative shipping", () => {
  assert.throws(() => compareMarketplaceScenarios(base, [{ fee: 100, shipping: 0 }]), /Invalid fee rate/);
  assert.throws(() => compareMarketplaceScenarios(base, [{ fee: 10, shipping: -1 }]), /Invalid shipping/);
});

test("rejects missing or invalid base assumptions", () => {
  assert.throws(() => compareMarketplaceScenarios({ ...base, sale: 0 }, [{ fee: 10, shipping: 0 }]), /Sale price/);
  assert.throws(() => compareMarketplaceScenarios({ ...base, buy: -1 }, [{ fee: 10, shipping: 0 }]), /Invalid buy/);
});
