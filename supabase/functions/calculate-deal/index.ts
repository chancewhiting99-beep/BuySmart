import { calculateDeal } from "./calculator.js";

const corsHeaders = {
  "Access-Control-Allow-Origin": "https://buy-smart-s6np.onrender.com",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Vary": "Origin"
};

function json(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json", "Cache-Control": "no-store" }
  });
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);

  const origin = req.headers.get("origin");
  if (origin && origin !== "https://buy-smart-s6np.onrender.com") {
    return json({ error: "Origin not allowed" }, 403);
  }

  const auth = req.headers.get("authorization") || "";
  const token = auth.startsWith("Bearer ") ? auth.slice(7) : "";
  const apiKey = Deno.env.get("SUPABASE_ANON_KEY") || "";
  const supabaseUrl = Deno.env.get("SUPABASE_URL") || "";
  if (!token || !apiKey || !supabaseUrl) return json({ error: "Authentication required" }, 401);

  const authResponse = await fetch(`${supabaseUrl}/auth/v1/user`, {
    headers: { apikey: apiKey, Authorization: `Bearer ${token}` }
  });
  if (!authResponse.ok) return json({ error: "Invalid or expired session" }, 401);

  const declaredLength = Number(req.headers.get("content-length") || "0");
  if (declaredLength > 4096) return json({ error: "Request too large" }, 413);
  const raw = await req.text();
  if (new TextEncoder().encode(raw).length > 4096) return json({ error: "Request too large" }, 413);

  let body: Record<string, unknown>;
  try {
    body = JSON.parse(raw);
  } catch {
    return json({ error: "Invalid JSON" }, 400);
  }

  const fields = ["purchaseCost", "salePrice", "feeRate", "shippingCost", "packagingCost", "promotionCost", "returnAllowance", "targetProfit", "targetRoi"];
  const values: Record<string, number> = {};
  for (const field of fields) {
    const value = body[field] === undefined ? 0 : Number(body[field]);
    if (!Number.isFinite(value) || value < 0) return json({ error: `Invalid ${field}` }, 400);
    values[field] = value;
  }
  if (values.salePrice <= 0) return json({ error: "salePrice must be greater than zero" }, 400);
  if (values.feeRate >= 1) return json({ error: "feeRate must be less than 1" }, 400);

  const result = calculateDeal(values);
  return json({
    ...result,
    disclaimer: "Estimate only. Actual marketplace fees, taxes, shipping, returns, demand and sale prices may differ."
  });
});
