import test from "node:test";
import assert from "node:assert/strict";
import { buildGrowthPack, formatGrowthPack, calculatePromoGuardrail } from "../src/growth-studio.js";

const sample = {
  business: "Northstar Goods",
  product: "Checkout Recovery Kit",
  audience: "small ecommerce stores",
  problem: "visitors abandon checkout before paying",
  offer: "Recover more high-intent checkout opportunities",
  proof: "",
  cta: "See the workflow",
  channel: "digital_product"
};

test("builds a coordinated campaign and digital asset kit", () => {
  const pack = buildGrowthPack(sample);
  assert.equal(pack.social.length, 3);
  assert.equal(pack.emails.length, 3);
  assert.equal(pack.calendar.length, 7);
  assert.equal(pack.automation.length, 4);
  assert.equal(pack.digitalAsset.format, "Paid digital product outline");
  assert.equal(pack.digitalAsset.sections.length, 6);
});

test("does not invent customer proof", () => {
  const pack = buildGrowthPack(sample);
  assert.match(pack.proof, /Do not invent proof/);
  assert.match(pack.emails[1].body, /Do not invent proof/);
});

test("uses supplied proof in the assets", () => {
  const pack = buildGrowthPack({ ...sample, proof: "Includes a tested 4-step checklist." });
  assert.match(pack.landing.subheadline, /tested 4-step checklist/);
  assert.match(pack.social[1].copy, /tested 4-step checklist/);
});

test("formats the campaign kit for export", () => {
  const formatted = formatGrowthPack(buildGrowthPack(sample));
  assert.match(formatted, /Landing page/);
  assert.match(formatted, /Digital asset outline/);
  assert.match(formatted, /Automation blueprint/);
  assert.match(formatted, /Seven-day campaign plan/);
  assert.match(formatted, /Draft assets only/);
});

test("calculates the maximum discount while protecting target contribution", () => {
  const result = calculatePromoGuardrail({
    price: 100, costOfGoods: 35, feeRate: 0.13, shipping: 8,
    otherCosts: 2, targetContribution: 20, plannedDiscountRate: 10
  });
  assert.ok(Math.abs(result.maxDiscountAmount - 25.2873563218) < 0.001);
  assert.ok(Math.abs(result.plannedContribution - 33.3) < 0.001);
  assert.equal(result.safe, true);
});

test("flags a planned discount that falls below target contribution", () => {
  const result = calculatePromoGuardrail({
    price: 100, costOfGoods: 35, feeRate: 0.13, shipping: 8,
    otherCosts: 2, targetContribution: 20, plannedDiscountRate: 30
  });
  assert.equal(result.safe, false);
  assert.ok(result.plannedContribution < result.targetContribution);
});

test("flags offers that miss target contribution even at full price", () => {
  const result = calculatePromoGuardrail({
    price: 100, costOfGoods: 55, feeRate: 0.13, shipping: 8,
    otherCosts: 2, targetContribution: 50, plannedDiscountRate: 0
  });
  assert.equal(result.canMeetTargetAtFullPrice, false);
  assert.equal(result.safe, false);
  assert.equal(result.maxDiscountAmount, 0);
});

test("rejects invalid promotion assumptions", () => {
  assert.throws(() => calculatePromoGuardrail({
    price: 100, costOfGoods: 35, feeRate: 1, shipping: 8,
    otherCosts: 2, targetContribution: 20, plannedDiscountRate: 10
  }), /fee below 100%/);
});
