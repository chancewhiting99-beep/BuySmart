import "jsr:@supabase/functions-js/edge-runtime.d.ts";

const enc = new TextEncoder();
function toHex(bytes: ArrayBuffer): string {
  return [...new Uint8Array(bytes)].map((value) => value.toString(16).padStart(2, "0")).join("");
}
function constantTimeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}
async function verifyPaddleSignature(rawBody: string, signature: string, secret: string): Promise<boolean> {
  const parts = new Map<string, string[]>();
  for (const segment of signature.split(";")) {
    const [key, value] = segment.split("=", 2);
    if (key && value) parts.set(key, [...(parts.get(key) ?? []), value]);
  }
  const timestamp = parts.get("ts")?.[0];
  const signatures = parts.get("h1") ?? [];
  if (!timestamp || !/^\d+$/.test(timestamp) || signatures.length === 0) return false;
  if (Math.abs(Date.now() / 1000 - Number(timestamp)) > 5) return false;

  const key = await crypto.subtle.importKey("raw", enc.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const digest = toHex(await crypto.subtle.sign("HMAC", key, enc.encode(timestamp + ":" + rawBody)));
  return signatures.some((candidate) => constantTimeEqual(candidate.toLowerCase(), digest));
}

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
  const proItem = items.find((item: any) => (item?.price?.id ?? item?.price_id) === priceId);
  const eventPriceId = proItem?.price?.id ?? proItem?.price_id;
  const status = subscription.status;
  const periodEnd = subscription.current_billing_period?.ends_at ?? null;
  const allowedStatuses = ["active", "trialing", "past_due", "paused", "canceled", "inactive"];

  if (!userId || !customerId || !subscriptionId || eventPriceId !== priceId ||
      !allowedStatuses.includes(status)) {
    return new Response("Subscription does not match the configured BUY SMART plan", { status: 400 });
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
