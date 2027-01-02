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
  const configured = Deno.env.get("PADDLE_PRICE_PRO") ?? "";
  const priceId = /^pri_[a-z0-9]{26}$/i.test(configured) ? configured : null;
  return json({
    price_id: priceId,
    checkout_enabled: Deno.env.get("PADDLE_BILLING_ENABLED") === "true" &&\n      Deno.env.get("PADDLE_PRO_LIVE_CHECKOUT_APPROVED") === "true" && Boolean(priceId),
  });
});
