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

  const fees = values.salePrice * values.feeRate;
  const totalCosts = values.purchaseCost + values.shippingCost + values.packagingCost +
    values.promotionCost + values.returnAllowance + fees;
  const estimatedProfit = values.salePrice - totalCosts;
  const estimatedRoi = values.purchaseCost > 0 ? estimatedProfit / values.purchaseCost : 0;
  const breakEvenSalePrice = (values.purchaseCost + values.shippingCost + values.packagingCost +
    values.promotionCost + values.returnAllowance) / (1 - values.feeRate);
  const maximumBuyPrice = values.salePrice - fees - values.shippingCost - values.packagingCost -
    values.promotionCost - values.returnAllowance - values.targetProfit;
  const decision = estimatedProfit >= values.targetProfit && estimatedRoi >= values.targetRoi
    ? "BUY"
    : estimatedProfit > 0 ? "REVIEW" : "PASS";

  return json({
    decision,
    estimatedProfit: Number(estimatedProfit.toFixed(2)),
    estimatedRoi: Number(estimatedRoi.toFixed(4)),
    fees: Number(fees.toFixed(2)),
    totalCosts: Number(totalCosts.toFixed(2)),
    breakEvenSalePrice: Number(breakEvenSalePrice.toFixed(2)),
    maximumBuyPrice: Number(maximumBuyPrice.toFixed(2)),
    disclaimer: "Estimate only. Actual marketplace fees, taxes, shipping, returns, demand and sale prices may differ."
  });
});