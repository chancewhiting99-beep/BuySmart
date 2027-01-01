import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { classifyPaddleAdjustment, isPaddleAdjustmentEvent } from "../supabase/functions/_shared/paddle-adjustment.js";

const customer = "ctm_01hv6y1jedq4p1n0yqn5ba3ky4";
const subscription = "sub_01hvccbx32q2gb40sqx7n42430";

function adjustment(overrides = {}, eventType = "adjustment.created") {
  return {
    event_id: "evt_01hvgf2skkg8dsk5dczemw2bx1",
    event_type: eventType,
    occurred_at: "2027-01-01T08:48:20.595926Z",
    data: {
      id: "adj_01hvgf2s84dr6reszzg29zbvcm",
      action: "refund",
      type: "full",
      status: "approved",
      customer_id: customer,
      subscription_id: subscription,
      transaction_id: "txn_01hvcc93znj3mpqt1tenkjb04y",
      ...overrides,
    },
  };
}

test("recognizes only adjustment lifecycle notifications", () => {
  assert.equal(isPaddleAdjustmentEvent("adjustment.created"), true);
  assert.equal(isPaddleAdjustmentEvent("adjustment.updated"), true);
  assert.equal(isPaddleAdjustmentEvent("subscription.updated"), false);
  assert.equal(classifyPaddleAdjustment({ event_type: "subscription.updated", data: {} }).outcome, "ignored");
});

test("revokes Pro for an approved full refund on created and updated events", () => {
  for (const eventType of ["adjustment.created", "adjustment.updated"]) {
    const decision = classifyPaddleAdjustment(adjustment({}, eventType));
    assert.equal(decision.outcome, "process");
    assert.equal(decision.revokesPro, true, eventType);
    assert.equal(decision.subscriptionId, subscription);
    assert.equal(decision.customerId, customer);
  }
});

test("revokes Pro for approved chargebacks and chargeback warnings", () => {
  for (const action of ["chargeback", "chargeback_warning"]) {
    assert.equal(classifyPaddleAdjustment(adjustment({ action, type: "partial" })).revokesPro, true, action);
    assert.equal(classifyPaddleAdjustment(adjustment({ action, type: "full" })).revokesPro, true, action);
  }
});

test("does not revoke Pro while a refund is pending approval or after rejection", () => {
  assert.equal(classifyPaddleAdjustment(adjustment({ status: "pending_approval" })).revokesPro, false);
  assert.equal(classifyPaddleAdjustment(adjustment({ status: "rejected" }, "adjustment.updated")).revokesPro, false);
  assert.equal(classifyPaddleAdjustment(adjustment({ status: "reversed" })).revokesPro, false);
});

test("does not revoke Pro for partial refunds, credits, or reversals", () => {
  assert.equal(classifyPaddleAdjustment(adjustment({ type: "partial" })).revokesPro, false);
  for (const action of ["credit", "credit_reverse", "chargeback_reverse", "chargeback_warning_reverse"]) {
    assert.equal(classifyPaddleAdjustment(adjustment({ action })).revokesPro, false, action);
  }
});

test("ignores adjustments that are not tied to a subscription or customer", () => {
  const decision = classifyPaddleAdjustment(adjustment({ customer_id: null, subscription_id: null }));
  assert.equal(decision.outcome, "ignored");
});

test("accepts a customer-only adjustment when no subscription is attached", () => {
  const decision = classifyPaddleAdjustment(adjustment({ subscription_id: null }));
  assert.equal(decision.outcome, "process");
  assert.equal(decision.subscriptionId, null);
  assert.equal(decision.customerId, customer);
});

test("rejects malformed adjustment identifiers, actions, statuses, and types", () => {
  assert.equal(classifyPaddleAdjustment(adjustment({ id: "adj_short" })).outcome, "malformed");
  assert.equal(classifyPaddleAdjustment(adjustment({ action: "refund_everything" })).outcome, "malformed");
  assert.equal(classifyPaddleAdjustment(adjustment({ status: "done" })).outcome, "malformed");
  assert.equal(classifyPaddleAdjustment(adjustment({ type: "half" })).outcome, "malformed");
  assert.equal(classifyPaddleAdjustment(adjustment({ subscription_id: "sub_bad" })).outcome, "malformed");
  assert.equal(classifyPaddleAdjustment(adjustment({ customer_id: "user_123" })).outcome, "malformed");
  assert.equal(classifyPaddleAdjustment({ event_type: "adjustment.created" }).outcome, "malformed");
});

test("webhook routes adjustment events through the classifier and the adjustment RPC", () => {
  const source = readFileSync(new URL("../supabase/functions/paddle-webhook/index.ts", import.meta.url), "utf8");
  assert.match(source, /isPaddleAdjustmentEvent\(event\.event_type\)/);
  assert.match(source, /rpc\/apply_paddle_adjustment/);
  // Signature verification must happen before any adjustment is classified.
  assert.ok(source.indexOf("verifyPaddleSignature") < source.indexOf("isPaddleAdjustmentEvent(event.event_type)"));
});

test("staged adjustment migration keeps the revocation rule and service-role-only execution", () => {
  const sql = readFileSync(new URL("../supabase/migrations/20270101170000_paddle_adjustment_events.sql", import.meta.url), "utf8");
  assert.match(sql, /p_status = 'approved'/);
  assert.match(sql, /p_action = 'refund' and p_adjustment_type = 'full'/);
  assert.match(sql, /p_action in \('chargeback', 'chargeback_warning'\)/);
  assert.match(sql, /security definer/);
  assert.match(sql, /set search_path = ''/);
  assert.match(sql, /revoke all on function public\.apply_paddle_adjustment[^;]*from public, anon, authenticated;/);
  assert.match(sql, /grant execute on function public\.apply_paddle_adjustment[^;]*to service_role;/);
  assert.match(sql, /p_occurred_at >= last_event_at/);
});

test("Keepa research uses the shared Pro entitlement rule, including period expiry", () => {
  const source = readFileSync(new URL("../supabase/functions/keepa-search/index.ts", import.meta.url), "utf8");
  assert.match(source, /hasActiveProEntitlement/);
  assert.match(source, /current_period_end,updated_at/);
});
