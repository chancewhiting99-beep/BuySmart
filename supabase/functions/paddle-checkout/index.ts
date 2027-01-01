import { hasActiveProEntitlement } from "../_shared/pro-entitlement.js";
import { hasActivePaidEntitlement } from "../_shared/paid-entitlement.js";

const APP_ORIGIN = new URL(Deno.env.get("APP_ORIGIN") ?? "https://buy-smart-s6np.onrender.com").origin;
const headers = {
  "Content-Type": "application/json",
  "Access-Control-Allow-Origin": APP_ORIGIN,
  "Access-Control-Allow-Headers": "authorization, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Vary": "Origin",
  "Cache-Control": "no-store",
};
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers });

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers });
  if (req.method !== "POST") return json({ error: "POST required" }, 405);

  const origin = req.headers.get("origin");
  if (origin && origin !== APP_ORIGIN) return json({ error: "Origin not allowed" }, 403);

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  const paddleKey = Deno.env.get("PADDLE_API_KEY");
  const priceNames: Record<string, Record<string, string>> = {
    starter: { month: "PADDLE_PRICE_STARTER_MONTH", year: "PADDLE_PRICE_STARTER_YEAR" },
    pro: { month: "PADDLE_PRICE_PRO_MONTH", year: "PADDLE_PRICE_PRO_YEAR" },
    advanced: { month: "PADDLE_PRICE_ADVANCED_MONTH", year: "PADDLE_PRICE_ADVANCED_YEAR" },
  };
  const billingEnabled = Deno.env.get("PADDLE_BILLING_ENABLED") === "true";
  if (!billingEnabled) return json({ error: "Paddle Live checkout is intentionally disabled until production release approval." }, 503);
  if (!supabaseUrl || !anonKey || !serviceRoleKey || !paddleKey) {
    return json({ error: "Live billing is not configured. No payment was created." }, 503);
  }
  if (!paddleKey.startsWith("pdl_live_apikey_")) {
    return json({ error: "Paddle Live credentials or price configuration are invalid." }, 503);
  }

  const auth = req.headers.get("authorization") ?? "";
  if (!auth.startsWith("Bearer ")) return json({ error: "Sign-in required" }, 401);
  const userResponse = await fetch(supabaseUrl + "/auth/v1/user", {
    headers: { apikey: anonKey, authorization: auth },
  });
  if (!userResponse.ok) return json({ error: "Invalid or expired session" }, 401);
  const user = await userResponse.json();
  if (!user?.id) return json({ error: "Authenticated account could not be verified" }, 401);

  // Approved refunds/chargebacks create a durable suspension. A new checkout
  // must not accept money for an account whose Pro access cannot be provisioned.
  const suspensionResponse = await fetch(supabaseUrl + "/rest/v1/rpc/get_paddle_access_suspension", {
    method: "POST",
    headers: {
      apikey: serviceRoleKey,
      authorization: "Bearer " + serviceRoleKey,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ p_user_id: user.id }),
  });
  if (!suspensionResponse.ok) return json({ error: "Could not verify billing eligibility before checkout." }, 503);
  const accessSuspended = await suspensionResponse.json().catch(() => null);
  if (typeof accessSuspended !== "boolean") return json({ error: "Billing eligibility could not be verified." }, 503);
  if (accessSuspended) return json({ error: "This account is temporarily restricted from purchasing Pro. Contact support for a billing review." }, 403);

  // Prevent a second subscription checkout for an account that already has Pro access.
  const entitlementResponse = await fetch(
    supabaseUrl + "/rest/v1/account_entitlements?select=plan,status,current_period_end,updated_at&user_id=eq." + encodeURIComponent(user.id),
    { headers: { apikey: serviceRoleKey, authorization: "Bearer " + serviceRoleKey } },
  );
  if (!entitlementResponse.ok) return json({ error: "Could not verify current membership before checkout." }, 503);
  const entitlements = await entitlementResponse.json().catch(() => []);
  const current = Array.isArray(entitlements) ? entitlements[0] : null;
  if (hasActiveProEntitlement(current)) {
    return json({ error: "This account already has an active Pro subscription." }, 409);
  }

  const declaredLength = Number(req.headers.get("content-length") ?? "0");
  if (declaredLength > 4096) return json({ error: "Request too large" }, 413);
  const raw = await req.text();
  if (new TextEncoder().encode(raw).length > 4096) return json({ error: "Request too large" }, 413);
  let body: Record<string, unknown>;
  try { body = JSON.parse(raw); } catch { return json({ error: "Invalid JSON" }, 400); }
  if (body.plan !== "pro") return json({ error: "Choose a supported plan" }, 400);

  // Verify the configured live price rather than trusting a client-supplied amount.
  const priceResponse = await fetch("https://api.paddle.com/prices/" + encodeURIComponent(priceId), {
    headers: { Authorization: "Bearer " + paddleKey, "Paddle-Version": "1" },
  });
  const pricePayload = await priceResponse.json().catch(() => ({}));
  const price = pricePayload?.data;
  if (!priceResponse.ok || !price ||
      price.status !== "active" ||
      String(price.unit_price?.amount) !== "1900" ||
      price.unit_price?.currency_code !== "USD" ||
      price.billing_cycle?.interval !== "month" ||
      Number(price.billing_cycle?.frequency) !== 1) {
    return json({ error: "The selected Paddle Live price does not match the approved tier amount and billing interval. No checkout was created." }, 503);
  }

  let checkoutOrigin: string;
  try { checkoutOrigin = new URL(APP_ORIGIN).origin; } catch { return json({ error: "Application origin is invalid" }, 503); }
  if (!checkoutOrigin.startsWith("https://")) return json({ error: "Live checkout requires an HTTPS application origin" }, 503);

  const transactionResponse = await fetch("https://api.paddle.com/transactions", {
    method: "POST",
    headers: {
      Authorization: "Bearer " + paddleKey,
      "Paddle-Version": "1",
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      items: [{ price_id: priceId, quantity: 1 }],
      collection_mode: "automatic",
      custom_data: { user_id: user.id, plan, interval, product: "BUY SMART" },
      checkout: { url: checkoutOrigin },
    }),
  });
  const transactionPayload = await transactionResponse.json().catch(() => ({}));
  const transactionId = transactionPayload?.data?.id;
  if (!transactionResponse.ok || typeof transactionId !== "string" || !/^txn_[a-z0-9]{26}$/i.test(transactionId)) {
    return json({ error: "Paddle could not prepare a secure live checkout. No payment was confirmed." }, 502);
  }

  return json({
    transaction_id: transactionId,
    amount: "1900",
    currency: "USD",
    interval: "month",
    plan: "pro",
  });
});
