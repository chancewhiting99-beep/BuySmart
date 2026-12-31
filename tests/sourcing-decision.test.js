import test from "node:test";
import assert from "node:assert/strict";
import { evaluateSourcingDecision } from "../src/sourcing-decision.js";

const input = { purchaseCost: 40, expectedSalePrice: 100, feeRate: .13, shippingCost: 8, packagingCost: 1, promotionCost: 0, returnAllowance: 2, targetProfit: 15, targetRoi: .2 };
const verified = id => ({ comparable_sale_id: id, verification_status: "verified", verified_sold_price: 95, verified_sale_at: "2026-12-20T12:00:00Z", checked_at: "2026-12-21T12:00:00Z" });
const record = id => ({ id, sale_status: "sold", sold_price: 95, evidence_type: "user_reported" });

test("BUY requires financial targets and at least two verified completed sales", () => {
  const result = evaluateSourcingDecision(input, [record("a"),record("b")], [verified("a"),verified("b")]);
  assert.equal(result.decision, "BUY", JSON.stringify(result));
  assert.equal(result.evidenceGrade, "LIMITED");
  assert.equal(result.evidenceCounts.verified, 2);
});

test("strong evidence means three or more verified sales", () => {
  const result = evaluateSourcingDecision(input, [record("a"),record("b"),record("c")], [verified("a"),verified("b"),verified("c")]);
  assert.equal(result.evidenceGrade, "STRONG");
});

test("positive financials without verified records stay REVIEW", () => {
  const result = evaluateSourcingDecision(input, [record("a")], []);
  assert.equal(result.decision, "REVIEW");
  assert.equal(result.evidenceGrade, "UNVERIFIED");
});

test("asking and retail references do not count as verified sold evidence", () => {
  const records = [{id:"ask",sale_status:"asking",sold_price:120},{id:"retail",sale_status:"sold",evidence_type:"retail_catalog",sold_price:150}];
  const result = evaluateSourcingDecision(input, records, []);
  assert.equal(result.decision, "REVIEW");
  assert.equal(result.evidenceCounts.verified, 0);
  assert.equal(result.evidenceCounts.activeAsking, 1);
  assert.equal(result.evidenceCounts.retailReference, 1);
});

test("loss-making deal is PASS regardless of evidence", () => {
  const result = evaluateSourcingDecision({...input,expectedSalePrice:30}, [record("a"),record("b")], [verified("a"),verified("b")]);
  assert.equal(result.decision, "PASS");
});

test("invalid fee rates and sale prices are rejected", () => {
  assert.throws(() => evaluateSourcingDecision({...input,feeRate:1},[],[]), /below 100%/);
  assert.throws(() => evaluateSourcingDecision({...input,expectedSalePrice:0},[],[]), /greater than zero/);
});
