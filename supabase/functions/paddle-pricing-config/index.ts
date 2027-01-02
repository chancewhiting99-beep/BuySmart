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
  const priceId = Deno.env.get("PADDLE_PRICE_PRO_MONTH");
  if (!priceId || !/^pri_[a-z0-9]{26}$/i.test(priceId)) {
    return json({ error: "The BUY SMART Pro monthly Paddle price is not configured." }, 503);
  }
  const country = req.headers.get("x-vercel-ip-country")
    ?? req.headers.get("cf-ipcountry")
    ?? req.headers.get("x-country-code");
  const countryCode = country && /^[A-Za-z]{2}$/.test(country) && country.toUpperCase() !== "OT"
    ? country.toUpperCase() : null;
  return json({
    price_ids: { pro_month: priceId },
    country_code: countryCode,
    checkout_available: false,
  });
});
