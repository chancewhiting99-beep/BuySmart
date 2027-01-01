// Classifies Paddle Billing adjustment notifications (refunds, credits, chargebacks)
// for BUY SMART Pro entitlement handling. Pure function so it can be unit tested
// with Node and imported by the Deno webhook.
//
// Policy implemented here (documented in docs/PADDLE_LIVE_BILLING.md):
// - Only an *approved* full refund, chargeback, or chargeback warning revokes Pro.
// - Refunds pending Paddle approval, rejected refunds, partial refunds, credits,
//   and reversals are recorded for deduplication but never change access.
// - Access is never restored automatically by an adjustment or subscription
//   lifecycle event; an explicit audited reinstatement path is required.

const ADJUSTMENT_EVENTS = ["adjustment.created", "adjustment.updated"];
const ADJUSTMENT_ACTIONS = [
  "credit",
  "refund",
  "chargeback",
  "chargeback_reverse",
  "chargeback_warning",
  "chargeback_warning_reverse",
  "credit_reverse",
];
const ADJUSTMENT_STATUSES = ["pending_approval", "approved", "rejected", "reversed"];
const ADJUSTMENT_TYPES = ["full", "partial"];

const CUSTOMER_ID = /^ctm_[a-z0-9]{26}$/i;
const SUBSCRIPTION_ID = /^sub_[a-z0-9]{26}$/i;
const ADJUSTMENT_ID = /^adj_[a-z0-9]{26}$/i;

export function isPaddleAdjustmentEvent(eventType) {
  return ADJUSTMENT_EVENTS.includes(eventType);
}

export function classifyPaddleAdjustment(event) {
  if (!event || !isPaddleAdjustmentEvent(event.event_type)) {
    return { outcome: "ignored", reason: "not_an_adjustment_event" };
  }
  const data = event.data;
  if (!data || typeof data !== "object") {
    return { outcome: "malformed", reason: "missing_adjustment_data" };
  }
  if (typeof data.id !== "string" || !ADJUSTMENT_ID.test(data.id)) {
    return { outcome: "malformed", reason: "invalid_adjustment_id" };
  }
  if (!ADJUSTMENT_ACTIONS.includes(data.action)) {
    return { outcome: "malformed", reason: "unknown_adjustment_action" };
  }
  if (!ADJUSTMENT_STATUSES.includes(data.status)) {
    return { outcome: "malformed", reason: "unknown_adjustment_status" };
  }
  // Paddle documents adjustment.type as nullable. Treat null conservatively as
  // partial: it must never be mistaken for a full refund for access revocation.
  const adjustmentType = data.type == null ? "partial" : data.type;
  if (!ADJUSTMENT_TYPES.includes(adjustmentType)) {
    return { outcome: "malformed", reason: "unknown_adjustment_type" };
  }

  const customerId = typeof data.customer_id === "string" && CUSTOMER_ID.test(data.customer_id)
    ? data.customer_id
    : null;
  const subscriptionId = typeof data.subscription_id === "string" && SUBSCRIPTION_ID.test(data.subscription_id)
    ? data.subscription_id
    : null;
  if (data.subscription_id != null && !subscriptionId) {
    return { outcome: "malformed", reason: "invalid_subscription_id" };
  }
  if (data.customer_id != null && !customerId) {
    return { outcome: "malformed", reason: "invalid_customer_id" };
  }
  // One-off transactions that are not tied to a subscription or customer cannot
  // map to a BUY SMART account. Acknowledge them so Paddle does not retry.
  if (!customerId && !subscriptionId) {
    return { outcome: "ignored", reason: "no_subscription_or_customer" };
  }

  const approved = data.status === "approved";
  const revokes = approved && (
    (data.action === "refund" && data.type === "full") ||
    data.action === "chargeback" ||
    data.action === "chargeback_warning"
  );

  return {
    outcome: "process",
    adjustmentId: data.id,
    adjustmentAction: data.action,
    adjustmentType,
    adjustmentStatus: data.status,
    customerId,
    subscriptionId,
    revokesPro: revokes,
  };
}
