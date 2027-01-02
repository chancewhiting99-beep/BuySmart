import { verifyPaddleSignature } from "../_shared/paddle-webhook-signature.js";
import { classifyPaddleAdjustment, isPaddleAdjustmentEvent } from "../_shared/paddle-adjustment.js";
import { cancelSubscriptionAfterRefund, shouldCancelAfterRefund } from "../_shared/paddle-refund-cancellation.js";
import { adjustmentTransactionId, classifyAdjustmentTransaction } from "../_shared/paddle-adjustment-scope.js";

const PRICE_ENV = [
  ["PADDLE_PRICE_STARTER_MONTH", "starter"], ["PADDLE_PRICE_STARTER_YEAR", "starter"],
  ["PADDLE_PRICE_PRO_MONTH", "pro"], ["PADDLE_PRICE_PRO_YEAR", "pro"],
  ["PADDLE_PRICE_ADVANCED_MONTH", "advanced"], ["PADDLE_PRICE_ADVANCED_YEAR", "advanced"],
];

Deno.serve(async (req: Request) => {
  if (req.method !== "POST") return new Response("POST required", { status: 405 });
  const secret = Deno.env.get("PADDLE_WEBHOOK_SECRET");
  const priceToPlan = new Map();
  for (const [name, plan] of PRICE_ENV) {
    const id = Deno.env.get(name);
    if (id && /^pri_[a-z0-9]{26}$/i.test(id)) priceToPlan.set(id, plan);
  }
  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!secret || priceToPlan.size !== 6 || !supabaseUrl || !serviceRoleKey) {
    return new Response("Webhook not configured", { status: 503 });
  }

  const declaredLength = Number(req.headers.get("content-length") ?? "0");
  if (declaredLength > 1_048_576) return new Response("Request too large", { status: 413 });
  const rawBody = await req.text();
  if (new TextEncoder().encode(rawBody).length > 1_048_576) return new Response("Request too large", { status: 413 });
  const signature = req.headers.get("Paddle-Signature") ?? "";
  if (!await verifyPaddleSignature(rawBody, signature, secret)) return new Response("Invalid Paddle signature", { status: 400 });

  let event: any;
  try { event = JSON.parse(rawBody); } catch { return new Response("Invalid event JSON", { status: 400 }); }
  if (!event?.event_id || !event?.event_type || !event?.occurred_at || !event?.data) {
    return new Response("Malformed Paddle event", { status: 400 });
  }
  if (isPaddleAdjustmentEvent(event.event_type)) return await handleAdjustment(event, supabaseUrl, serviceRoleKey, priceToPlan);
  // Customer and transaction notifications are acknowledged but do not grant
  // entitlements. The signed subscription lifecycle event is the source of truth.
  if (["customer.created", "customer.updated", "transaction.completed"].includes(event.event_type)) {
    return new Response("Acknowledged; subscription event controls access", { status: 200 });
  }
  if (!["subscription.created", "subscription.updated", "subscription.canceled", "subscription.past_due", "subscription.paused"].includes(event.event_type)) return new Response("Ignored", { status: 200 });

  const subscription = event.data;
  const userId = subscription.custom_data?.user_id;
  const customerId = subscription.customer_id;
  const subscriptionId = subscription.id;
  const items = Array.isArray(subscription.items) ? subscription.items : [];
  const paidItems = items.filter((item: any) => priceToPlan.has(item?.price?.id ?? item?.price_id));
  if (paidItems.length === 0) return new Response("Ignored", { status: 200 });
  // BUY SMART only provisions a single recurring tier price. Do not grant a
  // tier when an otherwise valid subscription also contains an unknown add-on
  // or a second price; that composition needs explicit product support first.
  if (items.length !== 1 || paidItems.length !== 1 || Number(paidItems[0]?.quantity) !== 1) {
    return new Response("Unsupported BUY SMART subscription item composition", { status: 200 });
  }
  const eventPriceId = paidItems[0]?.price?.id ?? paidItems[0]?.price_id;
  const plan = priceToPlan.get(eventPriceId);
  const status = subscription.status;
  const periodEnd = subscription.current_billing_period?.ends_at ?? null;
  const allowedStatuses = ["active", "trialing", "past_due", "paused", "canceled", "inactive"];
  if (!userId || !customerId || !subscriptionId || !eventPriceId || !plan || !allowedStatuses.includes(status)) {
    return new Response("Malformed BUY SMART subscription event", { status: 400 });
  }

  const rpcResponse = await fetch(supabaseUrl + "/rest/v1/rpc/sync_billing_from_paddle", {
    method: "POST",
    headers: { apikey: serviceRoleKey, authorization: "Bearer " + serviceRoleKey, "Content-Type": "application/json" },
    body: JSON.stringify({
      p_event_id: event.event_id, p_event_type: event.event_type, p_occurred_at: event.occurred_at,
      p_user_id: userId, p_customer_id: customerId, p_subscription_id: subscriptionId,
      p_price_id: eventPriceId, p_plan: plan, p_status: status, p_period_end: periodEnd,
    }),
  });
  if (!rpcResponse.ok) return new Response("Billing synchronization failed", { status: 500 });
  return new Response("ok", { status: 200 });
});

async function handleAdjustment(event: any, supabaseUrl: string, serviceRoleKey: string, priceToPlan: any) {
  const decision = classifyPaddleAdjustment(event);
  if (decision.outcome === "ignored") return new Response("Ignored", { status: 200 });
  if (decision.outcome !== "process") return new Response("Malformed Paddle adjustment event", { status: 400 });
  if (typeof event.event_id !== "string" || Number.isNaN(Date.parse(event.occurred_at))) {
    return new Response("Malformed Paddle adjustment event", { status: 400 });
  }
  // Only adjustments on a transaction that contains a BUY SMART plan price may
  // change BUY SMART access. Adjustments for other products sold through the
  // same Paddle account (one-time templates, and so on) are acknowledged and ignored.
  const scope = await adjustmentScope(event, priceToPlan);
  if (scope === "other") return new Response("Ignored; adjustment is not for a BUY SMART plan", { status: 200 });
  if (scope !== "buysmart") return new Response("Could not verify the adjusted transaction", { status: 500 });
  const rpcResponse = await fetch(supabaseUrl + "/rest/v1/rpc/apply_paddle_adjustment", {
    method: "POST",
    headers: { apikey: serviceRoleKey, authorization: "Bearer " + serviceRoleKey, "Content-Type": "application/json" },
    body: JSON.stringify({
      p_event_id: event.event_id, p_event_type: event.event_type, p_occurred_at: event.occurred_at,
      p_customer_id: decision.customerId, p_subscription_id: decision.subscriptionId,
      p_action: decision.adjustmentAction, p_adjustment_type: decision.adjustmentType,
      p_status: decision.adjustmentStatus,
    }),
  });
  if (!rpcResponse.ok) return new Response("Billing synchronization failed", { status: 500 });
  if (shouldCancelAfterRefund(event, decision)) {
    try {
      await cancelSubscriptionAfterRefund({
        event, decision, apiKey: Deno.env.get("PADDLE_API_KEY"), supabaseUrl, serviceRoleKey,
      });
    } catch {
      console.error("Paddle refund cancellation failed unexpectedly", {
        subscription_id: decision.subscriptionId, event_id: event.event_id,
      });
    }
  }
  return new Response("ok", { status: 200 });
}

// Looks up the adjusted transaction in Paddle Live and checks its prices.
// "unknown" (lookup failed) returns 500 so Paddle retries instead of losing a
// genuine BUY SMART refund.
async function adjustmentScope(event: any, priceToPlan: any) {
  const transactionId = adjustmentTransactionId(event);
  // Without a transaction reference the product cannot be checked; keep the
  // previous BUY SMART adjustment behavior.
  if (!transactionId) return "buysmart";
  const apiKey = Deno.env.get("PADDLE_API_KEY");
  if (!apiKey) return "unknown";
  try {
    const response = await fetch("https://api.paddle.com/transactions/" + encodeURIComponent(transactionId), {
      headers: { Authorization: "Bearer " + apiKey, "Paddle-Version": "1" },
      signal: AbortSignal.timeout(8000),
    });
    if (response.status === 404) return "other";
    if (!response.ok) return "unknown";
    const payload = await response.json().catch(() => null);
    return classifyAdjustmentTransaction(payload?.data, priceToPlan);
  } catch {
    return "unknown";
  }
}
