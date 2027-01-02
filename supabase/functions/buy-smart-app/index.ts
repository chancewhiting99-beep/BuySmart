import "jsr:@supabase/functions-js/edge-runtime.d.ts";

const APP_ORIGIN = "https://buy-smart-s6np.onrender.com";
const headers = {
  "Content-Type": "application/json",
  "Access-Control-Allow-Origin": APP_ORIGIN,
  "Access-Control-Allow-Headers": "authorization, apikey, content-type",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Vary": "Origin",
  "Cache-Control": "no-store"
};

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers });
  const origin = req.headers.get("origin");
  if (origin && origin !== APP_ORIGIN) {
    return new Response(JSON.stringify({ error: "Origin not allowed" }), { status: 403, headers });
  }
  return new Response(JSON.stringify({
    error: "This legacy SoldMargin reseller application has been retired. Use the ecommerce marketing workspace at https://buy-smart-s6np.onrender.com."
  }), { status: 410, headers });
});
