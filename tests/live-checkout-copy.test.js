import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { createClient } from "@supabase/supabase-js";
import { createSupabaseFetch } from "../src/supabase-fetch.js";

const read = path => readFile(new URL("../" + path, import.meta.url), "utf8");

test("BUY SMART exposes one Pro offer and keeps reseller research out of customer pricing", async () => {
  const [main, page, pricing, fallback, home] = await Promise.all([
    read("src/main.js"), read("pricing.html"), read("src/pricing.js"), read("public/pricing/index.html"), read("index.html")
  ]);
  const publicMain = main.slice(main.indexOf("function publicView"), main.indexOf("function authView"));
  const billingMain = main.slice(main.indexOf('else if(tab==="billing")'), main.indexOf("let proVerificationRunning"));
  assert.doesNotMatch(publicMain, /Starter includes|Advanced includes|Keepa Amazon|Amazon US catalog/);
  assert.match(publicMain, /Pro is \$19\/month/);
  assert.match(billingMain, /single Pro plan at \$19\/month/);
  assert.match(billingMain, /Pro is \$19\/month/);
  assert.match(billingMain, /paddle-portal-session/);
  assert.match(page, /BUY SMART Pro/);
  assert.match(fallback, /\$19/);
  assert.match(home, /BUY SMART Pro Monthly/);
  assert.doesNotMatch(home, /Starter|Advanced|Keepa|Amazon US research/);
  assert.match(pricing, /checkout_enabled/);
  assert.match(pricing, /price_id/);
  assert.doesNotMatch(pricing, /PADDLE_PRICE_STARTER|PADDLE_PRICE_ADVANCED|annual|yearly|Keepa|Amazon/);
  assert.match(pricing, /createSupabaseFetch\(SUPABASE_URL\)/);
});

test("Paddle pricing-config and paid functions omit the blocked Supabase client header", async () => {
  const base = "https://example.supabase.co";
  const calls = [];
  const db = createClient(base, "public-test-key", {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    global: { fetch: createSupabaseFetch(base, async (url, options) => {
      calls.push({ url: String(url), headers: new Headers(options.headers), body: options.body });
      return new Response("{}", { status: 200, headers: { "content-type": "application/json" } });
    }) }
  });
  for (const name of ["paddle-pricing-config", "paddle-checkout", "paddle-portal-session", "generate-growth-pack"]) {
    const result = await db.functions.invoke(name, { body: { plan: "pro" } });
    assert.equal(result.error, null, name);
    const call = calls.at(-1);
    assert.equal(call.headers.has("x-client-info"), false, name);
    assert.equal(call.url, base + "/functions/v1/" + name);
  }
  await db.functions.invoke("submit-website-inquiry", { body: {} });
  assert.equal(calls.at(-1).headers.has("x-client-info"), true);
});
