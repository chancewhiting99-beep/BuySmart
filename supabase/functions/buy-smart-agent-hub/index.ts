import "jsr:@supabase/functions-js/edge-runtime.d.ts";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL") ?? "";
const SUPABASE_ANON_KEY = Deno.env.get("SUPABASE_ANON_KEY") ?? "";
const APP_ORIGIN = "https://buy-smart-s6np.onrender.com";
const cors = {
  "Access-Control-Allow-Origin": APP_ORIGIN,
  "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Vary": "Origin",
  "Content-Type": "application/json",
  "Cache-Control": "no-store"
};
const reply = (data: unknown, status = 200) => new Response(JSON.stringify(data), { status, headers: cors });
const roles = [
  { id: "marketing-strategist", name: "Marketing Strategist", status: "available", mode: "ai_analysis", capability: "Builds ethical campaign strategy, organic channel plans and measurable briefs; draft-only." },
  { id: "content-creator", name: "Content Creator", status: "available", mode: "ai_analysis", capability: "Drafts landing-page, SEO, social, email and video assets from supplied product facts; never publishes or sends." },
  { id: "growth-analyst", name: "Growth Analyst", status: "available", mode: "ai_analysis", capability: "Analyzes supplied funnel and contribution data; designs measurable experiments without spending or publishing." },
  { id: "billing-operator", name: "Billing Operator", status: "active", mode: "account_read", capability: "Reads the signed-in user's current SoldMargin plan and subscription status; it does not alter billing." },
  { id: "account-monitor", name: "Account Monitor", status: "available", mode: "ai_analysis", capability: "Reviews your own recent agent-run records and any telemetry you supply; continuous monitoring and alerts are not active and are not claimed." }
];

async function db(path: string, authorization: string) {
  return await fetch(SUPABASE_URL + "/rest/v1/" + path, {
    headers: { apikey: SUPABASE_ANON_KEY, authorization },
    signal: AbortSignal.timeout(10000)
  });
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return reply({ error: "POST required" }, 405);
  const origin = req.headers.get("origin");
  if (origin && origin !== APP_ORIGIN) return reply({ error: "Origin not allowed" }, 403);
  const authorization = req.headers.get("authorization") ?? "";
  if (!authorization.startsWith("Bearer ") || !SUPABASE_URL || !SUPABASE_ANON_KEY) {
    return reply({ error: "Sign-in required" }, 401);
  }
  const authCheck = await fetch(SUPABASE_URL + "/auth/v1/user", {
    headers: { apikey: SUPABASE_ANON_KEY, authorization }
  });
  if (!authCheck.ok) return reply({ error: "Invalid or expired session" }, 401);
  const user = await authCheck.json();
  const aiConfigured = Boolean(Deno.env.get("OPENAI_API_KEY"));
  const declaredLength = Number(req.headers.get("content-length") ?? "0");
  if (declaredLength > 4096) return reply({ error: "Request too large" }, 413);
  const raw = await req.text();
  if (new TextEncoder().encode(raw).length > 4096) return reply({ error: "Request too large" }, 413);
  let body: Record<string, unknown>;
  try { body = JSON.parse(raw); } catch { return reply({ error: "Invalid JSON" }, 400); }
  const action = String(body.action ?? "catalog");
  if (action === "catalog") {
    return reply({
      service: "SoldMargin Marketing Agent Hub",
      authenticated: true,
      user_id: user.id,
      execution_model: "Authenticated, server-side specialist workflows. AI availability depends on server configuration; generated material is draft-only.",
      agents: roles.map((role) => ({
        ...role,
        status: role.mode === "ai_analysis" && !aiConfigured ? "not_configured" : role.status
      })),
      ai_configured: aiConfigured,
      summary: {
        available: aiConfigured ? roles.length : roles.filter((role) => role.mode !== "ai_analysis").length,
        not_configured: aiConfigured ? 0 : roles.filter((role) => role.mode === "ai_analysis").length
      }
    });
  }
  if (action === "billing_status") {
    const r = await db("account_entitlements?select=plan,status,current_period_end&user_id=eq." + encodeURIComponent(user.id), authorization);
    const data = await r.json().catch(() => []);
    return reply({
      agent: "billing-operator",
      entitlement: Array.isArray(data) ? (data[0] ?? { plan: "free", status: "inactive" }) : data
    }, r.ok ? 200 : r.status);
  }
  return reply({ error: "Unsupported action", supported_actions: ["catalog", "billing_status"] }, 400);
});
