import "jsr:@supabase/functions-js/edge-runtime.d.ts";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL") ?? "";
const SUPABASE_ANON_KEY = Deno.env.get("SUPABASE_ANON_KEY") ?? "";
const APP_ORIGIN = "https://buy-smart-s6np.onrender.com";
const cors = {
  "Access-Control-Allow-Origin": APP_ORIGIN,
  "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Vary": "Origin", "Content-Type": "application/json", "Cache-Control": "no-store"
};
const reply = (data: unknown, status = 200) => new Response(JSON.stringify(data), { status, headers: cors });
const roles = [
  { id: "deal-analyst", name: "Deal Analyst", status: "active", mode: "rules_engine", capability: "Calculates profit, ROI, fees, break-even, maximum buy price and BUY/REVIEW/PASS.", actions: ["analyze_deal"] },
  { id: "inventory-manager", name: "Inventory Manager", status: "active", mode: "database_workflow", capability: "Lists and creates the signed-in user's inventory records under row-level security.", actions: ["inventory_list","inventory_create"] },
  { id: "sourcing-scout", name: "Sourcing Scout", status: "active", mode: "database_workflow", capability: "Creates and lists the signed-in user's sourcing opportunities under row-level security.", actions: ["sourcing_list","sourcing_create"] },
  { id: "pricing-analyst", name: "Pricing Analyst", status: "active", mode: "evidence_rules", capability: "Summarizes only verified evidence events; reports when no verified sale evidence exists.", actions: ["pricing_summary"] },
  { id: "market-researcher", name: "Marketplace Researcher", status: "credential_gated", mode: "provider_api", capability: "Queries Keepa Amazon US catalog and price history for eligible paid subscribers; not eBay sold comps.", actions: ["marketplace_search"], prerequisite: "KEEPA_API_KEY and active Pro or Power entitlement" },
  { id: "billing-operator", name: "Billing Operator", status: "credential_gated", mode: "stripe_workflow", capability: "Stripe subscription checkout is handled by the existing billing function.", actions: ["billing_status"], prerequisite: "Stripe secret, recurring price IDs, webhook secret and app URLs" },
  { id: "account-monitor", name: "Account Monitor", status: "not_activated", mode: "scheduled_workflow", capability: "Entitlement and provider health monitoring; requires scheduled invocation and alert destination.", actions: [] },
  { id: "marketing-strategist", name: "Marketing Strategist", status: "credential_gated", mode: "ai_analysis", capability: "Builds ethical campaign strategy, organic channel plans and measurable briefs; does not publish or spend.", actions: [] },
  { id: "content-creator", name: "Content Creator", status: "credential_gated", mode: "ai_analysis", capability: "Drafts SEO, social, email, video and creative assets from verified product facts; does not publish or send.", actions: [] },
  { id: "growth-analyst", name: "Growth Analyst", status: "credential_gated", mode: "ai_analysis", capability: "Analyzes supplied funnel and verified profit data; designs measurable experiments; no spend or publishing.", actions: [] }
];
const number = (v: unknown, fallback = 0) => {
  const n = v === undefined || v === null || v === "" ? fallback : Number(v);
  return Number.isFinite(n) && n >= 0 ? n : null;
};
async function db(path: string, authorization: string, method = "GET", body?: unknown) {
  return await fetch(SUPABASE_URL + "/rest/v1/" + path, {
    method, headers: { apikey: SUPABASE_ANON_KEY, authorization, "Content-Type": "application/json", Prefer: "return=representation" },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }), signal: AbortSignal.timeout(15000)
  });
}
Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return reply({ error: "POST required" }, 405);
  const origin = req.headers.get("origin");
  if (APP_ORIGIN !== "*" && origin && origin !== APP_ORIGIN) return reply({ error: "Origin not allowed" }, 403);
  const authorization = req.headers.get("authorization") ?? "";
  if (!authorization.startsWith("Bearer ") || !SUPABASE_URL || !SUPABASE_ANON_KEY) return reply({ error: "Sign-in required" }, 401);
  const authCheck = await fetch(SUPABASE_URL + "/auth/v1/user", { headers: { apikey: SUPABASE_ANON_KEY, authorization } });
  if (!authCheck.ok) return reply({ error: "Invalid or expired session" }, 401);
  const user = await authCheck.json();
  const declaredLength = Number(req.headers.get("content-length") ?? "0");
  if (declaredLength > 20000) return reply({ error: "Request too large" }, 413);
  const raw = await req.text();
  if (new TextEncoder().encode(raw).length > 20000) return reply({ error: "Request too large" }, 413);
  let body: Record<string, unknown>;
  try { body = JSON.parse(raw); } catch { return reply({ error: "Invalid JSON" }, 400); }
  const action = String(body.action ?? "catalog");
  if (action === "catalog") return reply({
    service: "BUY SMART Agent Hub", authenticated: true, user_id: user.id,
    execution_model: "Deterministic specialist workflows; autonomous LLM reasoning is not enabled.",
    agents: roles, summary: { active: 4, credential_gated: 5, not_activated: 1 }
  });
  if (action === "analyze_deal") {
    const fields = ["purchaseCost","salePrice","feeRate","shippingCost","packagingCost","promotionCost","returnAllowance","targetProfit","targetRoi"];
    const payload: Record<string, unknown> = {};
    for (const k of fields) if (body[k] !== undefined) payload[k] = body[k];
    const r = await fetch(SUPABASE_URL + "/functions/v1/calculate-deal", { method: "POST", headers: { apikey: SUPABASE_ANON_KEY, authorization, "Content-Type": "application/json" }, body: JSON.stringify(payload), signal: AbortSignal.timeout(20000) });
    const data = await r.json().catch(() => ({ error: "Deal calculator returned invalid JSON" }));
    return reply({ agent: "deal-analyst", result: data }, r.ok ? 200 : r.status);
  }
  if (action === "marketplace_search") {
    const query = String(body.query ?? "").trim().slice(0,120);
    const r = await fetch(SUPABASE_URL + "/functions/v1/keepa-search", { method: "POST", headers: { apikey: SUPABASE_ANON_KEY, authorization, "Content-Type": "application/json" }, body: JSON.stringify({ query }), signal: AbortSignal.timeout(20000) });
    const data = await r.json().catch(() => ({ error: "Marketplace service returned invalid JSON" }));
    return reply({ agent: "market-researcher", result: data }, r.ok ? 200 : r.status);
  }
  if (action === "inventory_list" || action === "sourcing_list") {
    const table = action === "inventory_list" ? "inventory_items" : "sourcing_opportunities";
    const r = await db(table + "?select=*&order=updated_at.desc&limit=100", authorization);
    const data = await r.json().catch(() => []);
    return reply({ agent: action === "inventory_list" ? "inventory-manager" : "sourcing-scout", records: data }, r.ok ? 200 : r.status);
  }
  if (action === "inventory_create") {
    const item_name = String(body.item_name ?? "").trim().slice(0,240);
    if (!item_name) return reply({ error: "item_name is required" }, 400);
    const fields = ["purchase_cost","expected_sale_price","fee_rate","shipping_cost","packaging_cost","promotion_cost","return_allowance","target_profit","target_roi"];
    const payload: Record<string, unknown> = { item_name };
    for (const k of fields) {
      const n = number(body[k]);
      if (n === null || (k === "fee_rate" && n > 1)) return reply({ error: "Invalid " + k }, 400);
      payload[k] = n;
    }
    for (const k of ["marketplace","notes","status"]) if (body[k] !== undefined) payload[k] = String(body[k]).slice(0,500);
    const r = await db("inventory_items", authorization, "POST", payload);
    const data = await r.json().catch(() => ({ error: "Could not save inventory record" }));
    return reply({ agent: "inventory-manager", records: data }, r.ok ? 201 : r.status);
  }
  if (action === "sourcing_create") {
    const title = String(body.title ?? "").trim().slice(0,300);
    if (!title) return reply({ error: "title is required" }, 400);
    const purchase_price = number(body.purchase_price);
    const shipping_cost = number(body.shipping_cost);
    const fee_rate = number(body.fee_rate);
    if (purchase_price === null || shipping_cost === null || fee_rate === null || fee_rate > 1) return reply({ error: "Invalid sourcing cost fields" }, 400);
    const payload: Record<string, unknown> = { title, purchase_price, shipping_cost, fee_rate };
    for (const k of ["provider","condition","status"]) if (body[k] !== undefined) payload[k] = String(body[k]).slice(0,300);
    if (body.product_data && typeof body.product_data === "object" && !Array.isArray(body.product_data)) payload.product_data = body.product_data;
    const r = await db("sourcing_opportunities", authorization, "POST", payload);
    const data = await r.json().catch(() => ({ error: "Could not save sourcing opportunity" }));
    return reply({ agent: "sourcing-scout", records: data }, r.ok ? 201 : r.status);
  }
  if (action === "pricing_summary") {
    const r = await db("evidence_verification_events?select=verified_sold_price,verified_sale_at,checked_at,provider&verification_status=eq.verified&verified_sold_price=not.is.null&order=verified_sale_at.desc&limit=200", authorization);
    const events = await r.json().catch(() => []);
    if (!r.ok) return reply({ error: "Could not read verified evidence", details: events }, r.status);
    const prices = events.map((x: any) => Number(x.verified_sold_price)).filter((x: number) => Number.isFinite(x) && x > 0).sort((a: number,b: number) => a-b);
    const median = prices.length ? (prices.length % 2 ? prices[(prices.length-1)/2] : (prices[prices.length/2-1]+prices[prices.length/2])/2) : null;
    return reply({ agent: "pricing-analyst", verified_sale_evidence_count: prices.length, median_verified_sold_price: median, low: prices[0] ?? null, high: prices.at(-1) ?? null, note: prices.length ? "Summary uses verified evidence events visible to this account." : "No verified completed-sale evidence is currently available. No asking-price proxy was substituted." });
  }
  if (action === "billing_status") {
    const r = await db("account_entitlements?select=plan,status,current_period_end", authorization);
    const data = await r.json().catch(() => []);
    return reply({ agent: "billing-operator", entitlement: Array.isArray(data) ? (data[0] ?? { plan: "free", status: "inactive" }) : data }, r.ok ? 200 : r.status);
  }
  return reply({ error: "Unsupported action", supported_actions: ["catalog","analyze_deal","marketplace_search","inventory_list","inventory_create","sourcing_list","sourcing_create","pricing_summary","billing_status"] }, 400);
});