import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { calculateAcquisitionGuardrail } from "../src/acquisition-guardrail.js";

const example = {
  averageOrderValue: 80,
  productCost: 25,
  fulfillmentCost: 7,
  paymentFeeRate: 0.03,
  refundAllowanceRate: 0.05,
  otherVariableCosts: 1,
  targetContribution: 15,
  expectedOrders: 20
};

test("calculates first-order contribution, allowable CAC, ROAS and a campaign spend ceiling", () => {
  const result = calculateAcquisitionGuardrail(example);
  assert.ok(Math.abs(result.contributionBeforeAds - 40.6) < 0.000001);
  assert.ok(Math.abs(result.breakEvenCustomerAcquisitionCost - 40.6) < 0.000001);
  assert.ok(Math.abs(result.allowableCustomerAcquisitionCost - 25.6) < 0.000001);
  assert.ok(Math.abs(result.breakEvenRoas - (80 / 40.6)) < 0.000001);
  assert.ok(Math.abs(result.targetRoas - (80 / 25.6)) < 0.000001);
  assert.ok(Math.abs(result.plannedCampaignSpendCeiling - 512) < 0.000001);
  assert.equal(result.canAcquireProfitablyAtTarget, true);
});

test("does not pretend paid acquisition is viable when costs consume the order value", () => {
  const result = calculateAcquisitionGuardrail({
    ...example, productCost: 70, fulfillmentCost: 12
  });
  assert.equal(result.contributionBeforeAds < 0, true);
  assert.equal(result.allowableCustomerAcquisitionCost, 0);
  assert.equal(result.targetRoas, null);
  assert.equal(result.canAcquireProfitablyAtTarget, false);
  assert.equal(result.plannedCampaignSpendCeiling, 0);
});

test("does not allow an impossible contribution target to create a positive CAC", () => {
  const result = calculateAcquisitionGuardrail({ ...example, targetContribution: 50 });
  assert.equal(result.allowableCustomerAcquisitionCost, 0);
  assert.equal(result.targetRoas, null);
  assert.equal(result.canAcquireProfitablyAtTarget, false);
});

test("rejects missing inputs instead of silently treating them as zero", () => {
  const incomplete = { ...example };
  delete incomplete.productCost;
  assert.throws(() => calculateAcquisitionGuardrail(incomplete), /Enter every acquisition-planning input/);
  assert.throws(() => calculateAcquisitionGuardrail({ ...example, productCost: "" }), /Enter every acquisition-planning input/);
});

test("rejects invalid fees, refund allowances, negative costs and fractional order counts", () => {
  for (const input of [
    { paymentFeeRate: 1 },
    { refundAllowanceRate: 1.01 },
    { productCost: -1 },
    { expectedOrders: 2.5 },
    { averageOrderValue: 0 }
  ]) {
    assert.throws(() => calculateAcquisitionGuardrail({ ...example, ...input }));
  }
});

test("Growth Studio exposes the acquisition guardrail with explicit assumption disclosure", () => {
  const ui = readFileSync(new URL("../src/growth-studio-ui.js", import.meta.url), "utf8");
  assert.match(ui, /Profit-first customer acquisition planner/);
  assert.match(ui, /Allowable CAC/);
  assert.match(ui, /Target ROAS/);
  assert.match(ui, /repeat purchases and customer lifetime value are excluded/);
  assert.match(ui, /calculateAcquisitionGuardrail/);
});

test("keeps the five first-campaign essentials visible and collapses optional research details", () => {
  const ui = readFileSync(new URL("../src/growth-studio-ui.js", import.meta.url), "utf8");
  const offer = ui.indexOf('id="growth-offer"');
  const optional = ui.indexOf('<details id="optional-campaign-research">');
  const proof = ui.indexOf('id="growth-proof"');
  assert.ok(offer > -1 && optional > -1 && proof > -1);
  assert.ok(offer < optional, "the offer is part of the visible first-pass setup");
  assert.ok(proof > optional, "optional proof details are inside the disclosure section");
  assert.match(ui, /Optional: refine buyer research, proof and offer details/);
});

test("carries a calculated acquisition guardrail into the generated and saved Pro kit", () => {
  const ui = readFileSync(new URL("../src/growth-studio-ui.js", import.meta.url), "utf8");
  assert.match(ui, /currentPack = \{ \.\.\.data\.pack, \.\.\.\(currentAcquisitionGuardrail/);
  assert.match(ui, /pack\.acquisitionGuardrail \? '<h4>Profit-first acquisition guardrail/);
  assert.match(ui, /Inputs changed\. Recalculate the acquisition limits/);
});
