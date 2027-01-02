import test from "node:test";
import assert from "node:assert/strict";
import { buildWebsiteInquiryContact, isWebsiteInquiryConverted } from "../src/crm-lead-conversion.js";

test("converts a website inquiry into a new CRM lead without implying consent or contact", () => {
  const row = buildWebsiteInquiryContact({
    id: "inquiry-1",
    full_name: "  Jordan Lee ",
    email: " JORDAN@example.com ",
    business: "  Example Shop ",
    message: "Interested in learning more."
  }, "owner-1");
  assert.deepEqual(row, {
    user_id: "owner-1",
    source_inquiry_id: "inquiry-1",
    full_name: "Jordan Lee",
    email: "jordan@example.com",
    company: "Example Shop",
    stage: "new",
    source: "website inquiry",
    estimated_value: 0,
    next_follow_up: null,
    notes: "Interested in learning more."
  });
});

test("rejects missing identity and malformed email", () => {
  assert.throws(() => buildWebsiteInquiryContact({ id: "1", full_name: "A", email: "bad" }, "owner"));
  assert.throws(() => buildWebsiteInquiryContact({ id: "1", full_name: "A", email: "a@b.com" }, ""), /signed-in owner/);
});

test("recognizes only the exact originating inquiry as converted", () => {
  assert.equal(isWebsiteInquiryConverted({ source_inquiry_id: "i-1" }, "i-1"), true);
  assert.equal(isWebsiteInquiryConverted({ source_inquiry_id: "i-2" }, "i-1"), false);
  assert.equal(isWebsiteInquiryConverted(null, "i-1"), false);
});
