import { buildGrowthPack } from "../_shared/growth-studio.js";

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
  offer: 500, proof: 1000, included: 1000, mechanism: 800, differentiator: 1000, objection: 300,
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
    const quotaResponse = await fetch(supabaseUrl + "/rest/v1/rpc/consume_growth_pack_quota", {
      method: "POST",
      headers: { apikey: serviceRoleKey, authorization: "Bearer " + serviceRoleKey, "Content-Type": "application/json" },
      body: JSON.stringify({ p_user_id: user.id }),
    });
    if (!quotaResponse.ok) return json({ error: "We could not verify your campaign-kit allowance. Please try again." }, 503);
    const quota = await quotaResponse.json().catch(() => null);
    if (!quota?.allowed) {
      if (quota?.reason === "monthly_limit_reached") return json({ error: "You have used this month’s " + quota.limit + " campaign kits. Your allowance resets at the start of next month.", usage: quota }, 429);
      return json({ error: "An active Starter, Pro or Advanced subscription is required to generate a complete campaign kit.", usage: quota }, 403);
    }
    return json({ pack, usage: quota });
  } catch {
    return json({ error: "We could not build this campaign kit. Check the information and try again." }, 400);
  }
});
