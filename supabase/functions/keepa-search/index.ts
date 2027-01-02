import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { hasActiveProEntitlement } from "../_shared/pro-entitlement.js";

const APP_ORIGIN = "https://buy-smart-s6np.onrender.com";
const cors = { "Access-Control-Allow-Origin": APP_ORIGIN, "Access-Control-Allow-Headers": "authorization, apikey, content-type", "Access-Control-Allow-Methods": "POST, OPTIONS", "Content-Type": "application/json", "Vary": "Origin", "Cache-Control": "no-store" };
const reply = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: cors });

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return reply({ error: "POST required" }, 405);
  const origin = req.headers.get("origin");
  if (origin && origin !== APP_ORIGIN) return reply({ error: "Origin not allowed" }, 403);
  const url = Deno.env.get("SUPABASE_URL");
  const anon = Deno.env.get("SUPABASE_ANON_KEY");
  const key = Deno.env.get("KEEPA_API_KEY");
  const auth = req.headers.get("authorization") ?? "";
  if (!url || !anon || !key) return reply({ error: "Marketplace research is temporarily unavailable." }, 503);
  if (!auth.startsWith("Bearer ")) return reply({ error: "Sign-in required" }, 401);
  const who = await fetch(url + "/auth/v1/user", { headers: { apikey: anon, authorization: auth } });
  if (!who.ok) return reply({ error: "Invalid or expired session" }, 401);
  const user = await who.json();
  const service = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!service) return reply({ error: "Marketplace service is not configured." }, 503);
  const entRes = await fetch(url + "/rest/v1/account_entitlements?user_id=eq." + encodeURIComponent(user.id) + "&select=plan,status,current_period_end,updated_at", {
    headers: { apikey: service, authorization: "Bearer " + service }
  });
  if (!entRes.ok) return reply({ error: "Could not verify your membership." }, 503);
  const entRows = await entRes.json();
  const entitlement = entRows?.[0];
  // Apply the same Pro rules as campaign generation: active/trialing access ends
  // when the paid period ends, and past_due keeps access only during Paddle's
  // bounded payment-recovery window. Legacy Power keeps its previous status rule.
  const legacyPower = entitlement?.plan === "power" && ["active", "trialing"].includes(entitlement.status);
  if (!legacyPower && !hasActiveProEntitlement(entitlement)) {
    return reply({ error: "An active BUY SMART Pro, Advanced or legacy Power subscription is required for paid marketplace research." }, 402);
  }
  const declaredLength = Number(req.headers.get("content-length") ?? "0");
  if (declaredLength > 4096) return reply({ error: "Request too large" }, 413);
  const raw = await req.text();
  if (new TextEncoder().encode(raw).length > 4096) return reply({ error: "Request too large" }, 413);
  let body: { query?: string };
  try { body = JSON.parse(raw); } catch { return reply({ error: "Invalid JSON" }, 400); }
  const term = String(body.query ?? "").trim().slice(0, 120);
  if (term.length < 2) return reply({ error: "Enter at least 2 characters" }, 400);
  const target = new URL("https://api.keepa.com/search");
  target.searchParams.set("key", key);
  target.searchParams.set("domain", "1");
  target.searchParams.set("type", "product");
  target.searchParams.set("term", term);
  target.searchParams.set("stats", "180");
  target.searchParams.set("history", "0");
  const upstream = await fetch(target, { headers: { "Accept": "application/json" } });
  const data = await upstream.json().catch(() => ({}));
  if (!upstream.ok) return reply({ error: "Marketplace provider request failed", provider_status: upstream.status }, 502);
  const products = Array.isArray(data.products) ? data.products.slice(0, 20).map((p: any) => ({
    asin: p.asin, title: p.title, brand: p.brand ?? null, manufacturer: p.manufacturer ?? null,
    model: p.model ?? null, category: p.categoryTree?.at?.(-1)?.name ?? null,
    image: p.images?.[0]?.l ? "https://images-na.ssl-images-amazon.com/images/I/" + p.images[0].l : null,
    stats: p.stats ?? null, last_update: p.lastUpdate ?? null,
    source: "Keepa Amazon catalog and price history"
  })) : [];
  await fetch(url + "/rest/v1/marketplace_search_audit", {
    method: "POST", headers: { apikey: service, authorization: "Bearer " + service, "Content-Type": "application/json", Prefer: "return=minimal" },
    body: JSON.stringify({ user_id: user.id, provider: "keepa", query: term, tokens_consumed: Number(data.tokensConsumed ?? 10), result_count: products.length })
  });
  return reply({ provider: "Keepa", marketplace: "Amazon US", query: term, results: products,
    token_usage: { consumed: data.tokensConsumed ?? null, remaining: data.tokensLeft ?? null, refill_rate_per_minute: data.refillRate ?? null },
    note: "Amazon product catalog and price-history data. This is not eBay sold-comps data or proof of completed sales." });
});