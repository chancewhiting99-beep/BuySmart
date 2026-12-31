import test from "node:test";
import assert from "node:assert/strict";
import { classifyComparableEvidence, summarizeComparableEvidence } from "../src/evidence-quality.js";

const record = { id: "sale-1", sale_status: "sold", sold_price: 85, evidence_type: "user_reported" };

test("only a matching verified event with price and sale date earns verified status", () => {
  const events = [{ comparable_sale_id: "sale-1", verification_status: "verified", verified_sold_price: 82, verified_sale_at: "2026-12-20T12:00:00Z", checked_at: "2026-12-21T12:00:00Z", provider: "official-source" }];
  assert.deepEqual(classifyComparableEvidence(record, events), {
    category: "verified_completed_sale", label: "Verified completed sale", price: 82,
    saleAt: "2026-12-20T12:00:00Z", provider: "official-source"
  });
});

test("record fields claiming verified do not override the server verification event", () => {
  const spoofed = { ...record, source_verified: true, verification_status: "verified", verified_sold_price: 999, verified_sale_at: "2026-12-20T12:00:00Z" };
  assert.equal(classifyComparableEvidence(spoofed).category, "user_reported_sale");
});

test("asking prices and retail references never become completed sales", () => {
  assert.equal(classifyComparableEvidence({ ...record, sale_status: "asking" }).category, "active_asking_price");
  assert.equal(classifyComparableEvidence({ ...record, evidence_type: "retail_catalog" }).category, "retail_price_reference");
});

test("malformed or unrelated verification events are ignored", () => {
  const events = [
    { comparable_sale_id: "another-id", verification_status: "verified", verified_sold_price: 100, verified_sale_at: "2026-12-20T12:00:00Z" },
    { comparable_sale_id: "sale-1", verification_status: "verified", verified_sold_price: 100, verified_sale_at: null }
  ];
  assert.equal(classifyComparableEvidence(record, events).category, "user_reported_sale");
});

test("summary keeps each evidence class separate", () => {
  const records = [
    record,
    { id: "ask", sale_status: "asking", sold_price: 90 },
    { id: "retail", sale_status: "sold", evidence_type: "retail_catalog", sold_price: 110 },
    { id: "unknown", sale_status: "other", sold_price: 1 }
  ];
  const events = [{ comparable_sale_id: "sale-1", verification_status: "verified", verified_sold_price: 82, verified_sale_at: "2026-12-20T12:00:00Z" }];
  assert.deepEqual(summarizeComparableEvidence(records, events), {
    verified_completed_sale: 1, user_reported_sale: 0, active_asking_price: 1, retail_price_reference: 1, unknown: 1
  });
});
