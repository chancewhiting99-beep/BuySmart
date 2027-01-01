import test from "node:test";
import assert from "node:assert/strict";
import { hasActiveProEntitlement } from "../supabase/functions/_shared/pro-entitlement.js";

const future = new Date(Date.now() + 60_000).toISOString();
const past = new Date(Date.now() - 60_000).toISOString();

test("grants Pro for active, trialing, and past-due subscriptions within the paid period", () => {
  assert.equal(hasActiveProEntitlement({ plan: "pro", status: "active", current_period_end: future }), true);
  assert.equal(hasActiveProEntitlement({ plan: "pro", status: "trialing", current_period_end: future }), true);
  assert.equal(hasActiveProEntitlement({ plan: "pro", status: "past_due", current_period_end: future }), true);
});

test("denies free, past-due, paused, canceled, inactive, and expired entitlements", () => {
  for (const status of ["paused", "canceled", "inactive"]) {
    const expected = ["active", "trialing"].includes(status);
    assert.equal(hasActiveProEntitlement({ plan: "pro", status, current_period_end: future }), expected, status);
  }
  assert.equal(hasActiveProEntitlement({ plan: "free", status: "active", current_period_end: future }), false);
  assert.equal(hasActiveProEntitlement({ plan: "pro", status: "active", current_period_end: past }), false);
  assert.equal(hasActiveProEntitlement({ plan: "pro", status: "past_due", current_period_end: past }), false);
  assert.equal(hasActiveProEntitlement({ plan: "pro", status: "active", current_period_end: null }), false);
});
