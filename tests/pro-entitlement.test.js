import test from "node:test";
import assert from "node:assert/strict";
import { hasActiveProEntitlement } from "../supabase/functions/_shared/pro-entitlement.js";

const future = new Date(Date.now() + 60_000).toISOString();
const past = new Date(Date.now() - 60_000).toISOString();
const recentlySynced = new Date(Date.now() - 60_000).toISOString();
const staleSync = new Date(Date.now() - 31 * 24 * 60 * 60 * 1000).toISOString();

test("active legacy and Pro subscriptions retain Pro marketing access", () => {
  for (const plan of ["starter", "pro", "advanced"]) {
    assert.equal(hasActiveProEntitlement({ plan, status: "active", current_period_end: future }), true, plan);
    assert.equal(hasActiveProEntitlement({ plan, status: "trialing", current_period_end: future }), true, plan);
    assert.equal(hasActiveProEntitlement({ plan, status: "past_due", current_period_end: past, updated_at: recentlySynced }), true, plan);
  }
});

test("denies unsupported, canceled, paused, inactive, expired and stale past-due entitlements", () => {
  for (const plan of ["free", "power"]) {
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
