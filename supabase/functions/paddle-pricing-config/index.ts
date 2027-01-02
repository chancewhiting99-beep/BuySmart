import { launchDiscountAvailable } from "../_shared/launch-discount.js";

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
  const names = [
    "PADDLE_PRICE_STARTER_MONTH", "PADDLE_PRICE_STARTER_YEAR",
    "PADDLE_PRICE_PRO_MONTH", "PADDLE_PRICE_PRO_YEAR",
    "PADDLE_PRICE_ADVANCED_MONTH", "PADDLE_PRICE_ADVANCED_YEAR",
  ];
  const values = names.map(name => Deno.env.get(name));
  if (values.some(value => !value || !/^pri_[a-z0-9]{26}$/i.test(value))) {
    return json({ error: "The six Paddle Live recurring prices have not been configured." }, 503);
  }
  const country = req.headers.get("x-vercel-ip-country")
    ?? req.headers.get("cf-ipcountry")
    ?? req.headers.get("x-country-code");
  const countryCode = country && /^[A-Za-z]{2}$/.test(country) && country.toUpperCase() !== "OT"
    ? country.toUpperCase() : null;
  const paddleKey = Deno.env.get("PADDLE_API_KEY");
  const launchOfferAvailable = paddleKey ? await launchDiscountAvailable(paddleKey) : null;
  return json({
    launch_offer_available: launchOfferAvailable,
    price_ids: {
      starter_month: values[0], starter_year: values[1],
      pro_month: values[2], pro_year: values[3],
      advanced_month: values[4], advanced_year: values[5],
    },
    country_code: countryCode,
  });
});
