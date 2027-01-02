import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { createClient } from "@supabase/supabase-js";
import { createSupabaseFetch } from "../src/supabase-fetch.js";

const read = p => readFile(new URL("../" + p, import.meta.url), "utf8");

test("all customer pricing surfaces clearly state that new paid checkout is closed", async () => {
  for (const path of ["index.html", "src/main.js", "public/pricing.html", "public/pricing/index.html"]) {
    const source = await read(path);
    assert.match(source, /BUY SMART Pro is (?:planned|a planned paid tier)|BUY SMART Pro \(planned\)|proposed (?:USD )?per month/i, path);
    assert.match(source, /Paid checkout is not currently open|checkout is not currently open|Checkout is not open/i, path);
    assert.doesNotMatch(source, /BUY SMART Pro is available now at USD \$19(?:\.00)?\/month, billed through Paddle\./, path);
    assert.doesNotMatch(source, /Upgrade to Pro · \$19\/month/, path);
  }
});

test("browser calls use the CORS-compatible header set and backend keeps paid checkout gated", async () => {
  const base = "https://example.supabase.co";
  const calls = [];
  const db = createClient(base, "public-test-key", {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    global: {
      fetch: createSupabaseFetch(base, async (url, options) => {
        calls.push({ url: String(url), headers: new Headers(options.headers), body: options.body, method: options.method });
        if (String(url).includes("keepa-search")) {
          return new Response(JSON.stringify({ error: "Provider is not configured." }), { status: 503, headers: { "content-type": "application/json" } });
        }
        return new Response("{}", { status: 200, headers: { "content-type": "application/json" } });
      }),
    },
  });

  for (const name of ["paddle-checkout", "paddle-portal-session", "generate-growth-pack"]) {
    const result = await db.functions.invoke(name, { body: { plan: "pro" } });
    assert.equal(result.error, null);
    const call = calls.at(-1);
    assert.equal(call.url, base + "/functions/v1/" + name);
    assert.equal(call.method, "POST");
    assert.deepEqual([...call.headers.keys()].sort(), ["apikey", "authorization", "content-type"]);
    assert.equal(JSON.parse(call.body).plan, "pro");
  }

  const keepa = await db.functions.invoke("keepa-search", { body: { query: "headphones" } });
  assert.equal(calls.at(-1).headers.has("x-client-info"), false);
  assert.equal(keepa.error.context.status, 503);
  assert.deepEqual(await keepa.error.context.json(), { error: "Provider is not configured." });

  await db.functions.invoke("submit-website-inquiry", { body: {} });
  assert.equal(calls.at(-1).headers.has("x-client-info"), true);

  let other;
  await createSupabaseFetch(base, async (input, init) => { other = init; })("https://other.example/functions/v1/paddle-checkout", { headers: { "x-client-info": "keep" } });
  assert.deepEqual(other.headers, { "x-client-info": "keep" });

  const main = await read("src/main.js");
  assert.match(main, /global:\s*\{\s*fetch:\s*createSupabaseFetch\(URL\)/);
  assert.match(main, /\["billing","Plans & billing"/);
  assert.match(main, /<button class="primary" id="subscribe-pro" disabled/);
  assert.doesNotMatch(main, /<button class="primary" id="subscribe-pro">Upgrade to Pro/);
  const checkout = await read("supabase/functions/paddle-checkout/index.ts");
  assert.match(checkout, /PADDLE_BILLING_ENABLED/);
  assert.match(checkout, /if \(!billingEnabled\) return json\(\{ error: "Paddle Live checkout is intentionally disabled until production release approval\." \}, 503\)/);
});
