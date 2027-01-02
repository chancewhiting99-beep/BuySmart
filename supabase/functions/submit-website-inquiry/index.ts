import { createClient } from "npm:@supabase/supabase-js@2";

const allowedOrigins = new Set([
  "https://buy-smart-s6np.onrender.com",
  "http://localhost:5173",
  "http://127.0.0.1:5173"
]);

const json = (body: unknown, status = 200, origin = "") => new Response(JSON.stringify(body), {
  status,
  headers: {
    "Content-Type": "application/json",
    "Access-Control-Allow-Origin": origin,
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Vary": "Origin"
  }
});

Deno.serve(async (req: Request) => {
  const origin = req.headers.get("origin") || "";
  if (!allowedOrigins.has(origin)) return json({ error: "Origin not allowed." }, 403, origin);
  if (req.method === "OPTIONS") return new Response("ok", {
    headers: {
      "Access-Control-Allow-Origin": origin,
      "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
      "Access-Control-Allow-Methods": "POST, OPTIONS",
      "Vary": "Origin"
    }
  });
  if (req.method !== "POST") return json({ error: "Method not allowed." }, 405, origin);

  try {
    const body = await req.json();
    if (typeof body.website === "string" && body.website.trim()) {
      return json({ ok: true }, 200, origin);
    }
    const full_name = String(body.name || "").trim();
    const email = String(body.email || "").trim().toLowerCase();
    const business = String(body.business || "").trim();
    const message = String(body.message || "").trim();
    if (full_name.length < 1 || full_name.length > 100 ||
        !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254 ||
        business.length > 120 || message.length < 1 || message.length > 1500) {
      return json({ error: "Please check your name, email and message, then try again." }, 400, origin);
    }

    const url = Deno.env.get("SUPABASE_URL");
    const secretJson = Deno.env.get("SUPABASE_SECRET_KEYS");
    const secret = secretJson ? JSON.parse(secretJson).default : Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    if (!url || !secret) throw new Error("Server configuration is incomplete.");
    const admin = createClient(url, secret, { auth: { persistSession: false, autoRefreshToken: false } });

    const forwarded = req.headers.get("x-forwarded-for") || "";
    const ip = forwarded.split(",")[0].trim() || "unknown";
    const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(ip + url));
    const ip_hash = Array.from(new Uint8Array(digest)).map(b => b.toString(16).padStart(2, "0")).join("");
    const since = new Date(Date.now() - 15 * 60 * 1000).toISOString();
    const { count, error: countError } = await admin.from("website_inquiries")
      .select("id", { count: "exact", head: true })
      .eq("ip_hash", ip_hash)
      .gte("created_at", since);
    if (countError) throw countError;
    if ((count || 0) >= 5) return json({ error: "Too many messages from this connection. Please try again later." }, 429, origin);

    const { error } = await admin.from("website_inquiries").insert({
      full_name, email, business: business || null, message, ip_hash
    });
    if (error) throw error;
    return json({ ok: true, message: "Thanks — your message has been sent to SoldMargin." }, 200, origin);
  } catch (error) {
    console.error("submit-website-inquiry failed", error);
    return json({ error: "We could not send your message right now. Please try again later." }, 500, origin);
  }
});
