import test from "node:test";
import assert from "node:assert/strict";
import { hasActivePaidEntitlement } from "../supabase/functions/_shared/paid-entitlement.js";

const future = new Date(Date.now() + 60_000).toISOString();
const past = new Date(Date.now() - 60_000).toISOString();
const recent = new Date(Date.now() - 60_000).toISOString();
const stale = new Date(Date.now() - 31 * 24 * 60 * 60 * 1000).toISOString();

test("accepts only the normalized Pro entitlement", () => {
  assert.equal(hasActivePaidEntitlement({ plan: "pro", status: "active", current_period_end: future }), true);
  for (const plan of ["free", "starter", "advanced", "power", null]) {
    assert.equal(hasActivePaidEntitlement({ plan, status: "active", current_period_end: future }), false, String(plan));
  }
});

test("accepts trialing and bounded past-due Pro entitlements", () => {
  assert.equal(hasActivePaidEntitlement({ plan: "pro", status: "trialing", current_period_end: future }), true);
  assert.equal(hasActivePaidEntitlement({ plan: "pro", status: "past_due", current_period_end: past, updated_at: recent }), true);
  assert.equal(hasActivePaidEntitlement({ plan: "pro", status: "past_due", current_period_end: past, updated_at: stale }), false);
});

test("rejects free, canceled, paused, inactive and expired entitlements", () => {
  for (const status of ["canceled", "paused", "inactive"]) {
    assert.equal(hasActivePaidEntitlement({ plan: "pro", status, current_period_end: future }), false);
  }
  assert.equal(hasActivePaidEntitlement({ plan: "free", status: "active", current_period_end: future }), false);
  assert.equal(hasActivePaidEntitlement({ plan: "pro", status: "active", current_period_end: past }), false);
});
