import "jsr:@supabase/functions-js/edge-runtime.d.ts";

const APP_ORIGIN = "https://buy-smart-s6np.onrender.com";
const cors = {
  "Access-Control-Allow-Origin": APP_ORIGIN,
  "Access-Control-Allow-Headers": "authorization, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Vary": "Origin",
  "Content-Type": "application/json",
  "Cache-Control": "no-store"
};
const reply = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: cors });

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return reply({ error: "POST required" }, 405);
  const origin = req.headers.get("origin");
  if (origin && origin !== APP_ORIGIN) return reply({ error: "Origin not allowed" }, 403);
  const url = Deno.env.get("SUPABASE_URL") ?? "";
  const anon = Deno.env.get("SUPABASE_ANON_KEY") ?? "";
  const authorization = req.headers.get("authorization") ?? "";
  if (!url || !anon || !authorization.startsWith("Bearer ")) return reply({ error: "Sign-in required" }, 401);
  const authCheck = await fetch(url + "/auth/v1/user", { headers: { apikey: anon, authorization } });
  if (!authCheck.ok) return reply({ error: "Invalid or expired session" }, 401);
  return reply({ error: "The reseller deal calculator has been retired. Use the Growth Studio Margin-Safe Promotion Planner for campaign promotion economics." }, 410);
});
