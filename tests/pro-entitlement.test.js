import test from "node:test";
import assert from "node:assert/strict";
import { hasActiveProEntitlement } from "../supabase/functions/_shared/pro-entitlement.js";

const future = new Date(Date.now() + 60_000).toISOString();
const past = new Date(Date.now() - 60_000).toISOString();
const recentlySynced = new Date(Date.now() - 60_000).toISOString();
const staleSync = new Date(Date.now() - 31 * 24 * 60 * 60 * 1000).toISOString();

test("grants only Pro for active, trialing and bounded past-due subscriptions", () => {
  assert.equal(hasActiveProEntitlement({ plan: "pro", status: "active", current_period_end: future }), true);
  assert.equal(hasActiveProEntitlement({ plan: "pro", status: "trialing", current_period_end: future }), true);
  assert.equal(hasActiveProEntitlement({ plan: "pro", status: "past_due", current_period_end: past, updated_at: recentlySynced }), true);
  assert.equal(hasActiveProEntitlement({ plan: "advanced", status: "active", current_period_end: future }), false);
});

test("denies non-Pro, paused, canceled, inactive, expired and stale past-due entitlements", () => {
  for (const plan of ["free", "starter", "advanced", "power"]) {
    assert.equal(hasActiveProEntitlement({ plan, status: "active", current_period_end: future }), false, plan);
  }
  for (const status of ["paused", "canceled", "inactive"]) {
    assert.equal(hasActiveProEntitlement({ plan: "pro", status, current_period_end: future }), false, status);
  }
  assert.equal(hasActiveProEntitlement({ plan: "pro", status: "active", current_period_end: past }), false);
  assert.equal(hasActiveProEntitlement({ plan: "pro", status: "past_due", current_period_end: past, updated_at: staleSync }), false);
  assert.equal(hasActiveProEntitlement({ plan: "pro", status: "past_due", current_period_end: past }), false);
  assert.equal(hasActiveProEntitlement({ plan: "pro", status: "active", current_period_end: null }), false);
});
