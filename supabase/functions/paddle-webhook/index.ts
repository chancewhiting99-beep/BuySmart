import { verifyPaddleSignature } from "../_shared/paddle-webhook-signature.js";

Deno.serve(async (req: Request) => {
  if (req.method !== "POST") return new Response("POST required", { status: 405 });
  const secret = Deno.env.get("PADDLE_WEBHOOK_SECRET");
  const priceId = Deno.env.get("PADDLE_PRICE_PRO");
  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!secret || !priceId || !supabaseUrl || !serviceRoleKey) {
    return new Response("Webhook not configured", { status: 503 });
  }

  const declaredLength = Number(req.headers.get("content-length") ?? "0");
  if (declaredLength > 1_048_576) return new Response("Request too large", { status: 413 });
  const rawBody = await req.text();
  if (new TextEncoder().encode(rawBody).length > 1_048_576) return new Response("Request too large", { status: 413 });

  const signature = req.headers.get("Paddle-Signature") ?? "";
  if (!await verifyPaddleSignature(rawBody, signature, secret)) {
    return new Response("Invalid Paddle signature", { status: 400 });
  }

  let event: any;
  try { event = JSON.parse(rawBody); } catch { return new Response("Invalid event JSON", { status: 400 }); }
  if (!event?.event_id || !event?.event_type || !event?.occurred_at || !event?.data) {
    return new Response("Malformed Paddle event", { status: 400 });
  }

  if (!["subscription.created", "subscription.updated"].includes(event.event_type)) {
    return new Response("Ignored", { status: 200 });
  }

  const subscription = event.data;
  const userId = subscription.custom_data?.user_id;
  const customerId = subscription.customer_id;
  const subscriptionId = subscription.id;
  const items = Array.isArray(subscription.items) ? subscription.items : [];
  const proItems = items.filter((item: any) => (item?.price?.id ?? item?.price_id) === priceId);
  // A single Paddle account may later contain other products. A notification
  // for an unrelated product must be acknowledged rather than retried forever.
  if (proItems.length === 0) return new Response("Ignored", { status: 200 });
  // BUY SMART Pro is intentionally a single-item subscription. Fail closed if
  // an unreviewed price or quantity is added to the subscription.
  if (items.length !== 1 || proItems.length !== 1 || Number(items[0]?.quantity) !== 1) {
    return new Response("Unsupported BUY SMART subscription composition", { status: 200 });
  }
  const eventPriceId = items[0]?.price?.id ?? items[0]?.price_id;
  const status = subscription.status;
  const periodEnd = subscription.current_billing_period?.ends_at ?? null;
  const allowedStatuses = ["active", "trialing", "past_due", "paused", "canceled", "inactive"];

  if (!userId || !customerId || !subscriptionId || !eventPriceId ||
      !allowedStatuses.includes(status)) {
    return new Response("Malformed BUY SMART subscription event", { status: 400 });
  }

  const rpcResponse = await fetch(supabaseUrl + "/rest/v1/rpc/sync_billing_from_paddle", {
    method: "POST",
    headers: {
      apikey: serviceRoleKey,
      authorization: "Bearer " + serviceRoleKey,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      p_event_id: event.event_id,
      p_event_type: event.event_type,
      p_occurred_at: event.occurred_at,
      p_user_id: userId,
      p_customer_id: customerId,
      p_subscription_id: subscriptionId,
      p_price_id: eventPriceId,
      p_plan: "pro",
      p_status: status,
      p_period_end: periodEnd,
    }),
  });
  if (!rpcResponse.ok) return new Response("Billing synchronization failed", { status: 500 });
  return new Response("ok", { status: 200 });
});
