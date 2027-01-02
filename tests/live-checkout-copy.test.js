import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { createClient } from "@supabase/supabase-js";
import { createSupabaseFetch } from "../src/supabase-fetch.js";

const read = path => readFile(new URL("../" + path, import.meta.url), "utf8");

test("ecommerce marketing pricing is linked from the customer workspace and public site", async () => {
  const [main, page, pricing, fallback] = await Promise.all([
    read("src/main.js"), read("pricing.html"), read("src/pricing.js"), read("public/pricing/index.html")
  ]);
  assert.doesNotMatch(main, /\["inventory","Inventory"/);
  assert.doesNotMatch(main, /\["marketplace","Amazon research"/);
  assert.match(main, /Compare plans and subscribe/);
  assert.match(main, /Starter includes 5 kits per calendar month, Pro includes 25, and Advanced includes 100/);
  assert.doesNotMatch(main, /Pro adds complete buyer-focused campaign-kit generation|Generate the complete campaign kit with Pro/);
  assert.match(main, /paddle-portal-session/);
  assert.doesNotMatch(main, /subscribe-pro|openPaddleCheckout/);
  assert.doesNotMatch(main, /With Pro, generate|Pro generates the complete|Pro generates a positioning statement/);
  for (const name of ["Starter", "Pro", "Advanced"]) {
    assert.ok(page.includes(name), name + " pricing page");
    assert.ok(pricing.includes('key: "' + name.toLowerCase() + '"'), name + " plan logic");
    assert.ok(fallback.includes(name), name + " static fallback");
  }
  assert.match(pricing, /formattedTotals\?\.subtotal/);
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
    const result = await db.functions.invoke(name, { body: { plan: "pro", interval: "month" } });
    assert.equal(result.error, null, name);
    const call = calls.at(-1);
    assert.equal(call.headers.has("x-client-info"), false, name);
    assert.equal(call.url, base + "/functions/v1/" + name);
  }
  await db.functions.invoke("submit-website-inquiry", { body: {} });
  assert.equal(calls.at(-1).headers.has("x-client-info"), true);
});
