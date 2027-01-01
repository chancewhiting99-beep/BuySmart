import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { buildGrowthPack } from "../_shared/growth-studio.js";
import { hasActiveProEntitlement } from "../_shared/pro-entitlement.js";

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
const MAX_BODY_BYTES = 48 * 1024;
const FIELD_LIMITS: Record<string, number> = {
  business: 160, product: 160, audience: 500, problem: 1000, buyerContext: 300,
  buyingTrigger: 500, desiredOutcome: 500, decisionCriteria: 500, currentAlternative: 500,
  buyerConstraints: 500, fitBoundary: 500, researchBasis: 40, researchSampleSize: 12,
  offer: 500, proof: 1000, included: 1000, differentiator: 1000, objection: 300,
  objectionAnswer: 1000, cta: 120, channel: 40
};
const REQUIRED = ["business", "product", "audience", "problem", "offer"];

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers });
  if (req.method !== "POST") return json({ error: "POST required" }, 405);
  const origin = req.headers.get("origin");
  if (origin && origin !== APP_ORIGIN) return json({ error: "Origin not allowed" }, 403);

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!supabaseUrl || !anonKey || !serviceRoleKey) {
    return json({ error: "Campaign generation is temporarily unavailable." }, 503);
  }

  const authorization = req.headers.get("authorization") ?? "";
  if (!authorization.startsWith("Bearer ")) return json({ error: "Sign in to generate a campaign kit." }, 401);
  const userResponse = await fetch(supabaseUrl + "/auth/v1/user", {
    headers: { apikey: anonKey, authorization },
  });
  if (!userResponse.ok) return json({ error: "Your session is invalid or expired. Sign in again." }, 401);
  const user = await userResponse.json();
  if (!user?.id) return json({ error: "Your account could not be verified." }, 401);

  const entitlementUrl = new URL("/rest/v1/account_entitlements", supabaseUrl);
  entitlementUrl.searchParams.set("select", "plan,status,current_period_end");
  entitlementUrl.searchParams.set("user_id", "eq." + user.id);
  const entitlementResponse = await fetch(entitlementUrl, {
    headers: { apikey: serviceRoleKey, authorization: "Bearer " + serviceRoleKey },
  });
  if (!entitlementResponse.ok) return json({ error: "We could not verify your Pro membership. Please try again." }, 503);
  const entitlements = await entitlementResponse.json().catch(() => []);
  if (!hasActiveProEntitlement(Array.isArray(entitlements) ? entitlements[0] : null)) {
    return json({
      error: "Generating the complete campaign kit requires an active BUY SMART Pro subscription. Your information is still here; no campaign kit was generated."
    }, 403);
  }

  const declaredLength = Number(req.headers.get("content-length") ?? "0");
  if (declaredLength > MAX_BODY_BYTES) return json({ error: "Campaign request is too large." }, 413);
  const raw = await req.text();
  if (new TextEncoder().encode(raw).length > MAX_BODY_BYTES) return json({ error: "Campaign request is too large." }, 413);
  let body: unknown;
  try { body = JSON.parse(raw); } catch { return json({ error: "Invalid campaign request." }, 400); }
  if (!body || typeof body !== "object" || Array.isArray(body)) return json({ error: "Invalid campaign request." }, 400);

  const source = body as Record<string, unknown>;
  const input: Record<string, unknown> = {};
  for (const [key, maxLength] of Object.entries(FIELD_LIMITS)) {
    const value = source[key];
    if (value === undefined || value === null) continue;
    if (typeof value !== "string" && typeof value !== "number") {
      return json({ error: "One or more campaign fields have an invalid format." }, 400);
    }
    const normalized = String(value);
    if (normalized.length > maxLength) return json({ error: "One or more campaign fields are too long." }, 400);
    input[key] = normalized;
  }
  for (const key of REQUIRED) {
    if (typeof input[key] !== "string" || !(input[key] as string).trim()) {
      return json({ error: "Complete the business, product, customer, problem and offer fields first." }, 400);
    }
  }
  const promoGuardrail = source.promoGuardrail;
  if (promoGuardrail && typeof promoGuardrail === "object" && !Array.isArray(promoGuardrail)) {
    const guardrail = promoGuardrail as Record<string, unknown>;
    const numericKeys = ["maxDiscountAmount", "maxDiscountPercent", "plannedDiscountRate", "plannedContribution", "targetContribution"];
    if (numericKeys.every(key => Number.isFinite(Number(guardrail[key])))) input.promoGuardrail = guardrail;
  }

  try {
    const pack = buildGrowthPack(input);
    return json({ pack });
  } catch {
    return json({ error: "We could not build this campaign kit. Check the information and try again." }, 400);
  }
});
