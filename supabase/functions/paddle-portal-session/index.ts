import "jsr:@supabase/functions-js/edge-runtime.d.ts";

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
  if (!supabaseUrl || !anonKey || !serviceRoleKey || !paddleKey) {
    return json({ error: "Paddle customer portal is not configured." }, 503);
  }
  if (!paddleKey.startsWith("pdl_live_apikey_")) {
    return json({ error: "Paddle Live API credentials are invalid." }, 503);
  }

  const authorization = req.headers.get("authorization") ?? "";
  if (!authorization.startsWith("Bearer ")) return json({ error: "Sign-in required" }, 401);
  const userResponse = await fetch(supabaseUrl + "/auth/v1/user", {
    headers: { apikey: anonKey, authorization },
  });
  if (!userResponse.ok) return json({ error: "Invalid or expired session" }, 401);
  const user = await userResponse.json();
  if (!user?.id) return json({ error: "Authenticated account could not be verified" }, 401);

  // The private billing schema is never exposed to the browser. This narrowly
  // scoped RPC returns only the Paddle IDs for the currently authenticated user.
  const contextResponse = await fetch(supabaseUrl + "/rest/v1/rpc/get_paddle_portal_context", {
    method: "POST",
    headers: {
      apikey: serviceRoleKey,
      authorization: "Bearer " + serviceRoleKey,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ p_user_id: user.id }),
  });
  if (!contextResponse.ok) return json({ error: "Could not verify your Paddle billing account." }, 503);
  const contextRows = await contextResponse.json().catch(() => []);
  const context = Array.isArray(contextRows) ? contextRows[0] : null;
  const customerId = context?.paddle_customer_id;
  const subscriptionId = context?.paddle_subscription_id;
  if (typeof customerId !== "string" || !/^ctm_[a-z0-9]{26}$/i.test(customerId)) {
    return json({ error: "No Paddle billing account is linked to this user yet." }, 404);
  }

  const requestBody = subscriptionId && /^sub_[a-z0-9]{26}$/i.test(subscriptionId)
    ? { subscription_ids: [subscriptionId] }
    : {};
  const portalResponse = await fetch(
    "https://api.paddle.com/customers/" + encodeURIComponent(customerId) + "/portal-sessions",
    {
      method: "POST",
      headers: {
        Authorization: "Bearer " + paddleKey,
        "Paddle-Version": "1",
        "Content-Type": "application/json",
      },
      body: JSON.stringify(requestBody),
    },
  );
  const portalPayload = await portalResponse.json().catch(() => ({}));
  const portalUrl =
    portalPayload?.data?.urls?.subscriptions?.[0]?.view_subscription ??
    portalPayload?.data?.urls?.general?.overview;
  if (!portalResponse.ok || typeof portalUrl !== "string") {
    return json({ error: "Paddle could not create a secure customer portal session." }, 502);
  }

  let parsed: URL;
  try { parsed = new URL(portalUrl); } catch { return json({ error: "Paddle returned an invalid portal URL." }, 502); }
  if (parsed.protocol !== "https:" || parsed.hostname !== "customer-portal.paddle.com") {
    return json({ error: "Paddle returned an untrusted portal URL." }, 502);
  }

  // Portal URLs contain short-lived authentication tokens. Return them only to
  // the signed-in account owner and never persist or log them.
  return json({ portal_url: parsed.href });
});
