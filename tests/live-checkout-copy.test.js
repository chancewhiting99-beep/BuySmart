import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { createClient } from "@supabase/supabase-js";
import { createSupabaseFetch } from "../src/supabase-fetch.js";

const read = p => readFile(new URL("../" + p, import.meta.url), "utf8");

test("all customer pricing surfaces announce live Pro checkout and refunds", async () => {
  for (const path of ["index.html", "src/main.js", "public/pricing.html", "public/pricing/index.html"]) {
    const source = await read(path);
    assert.match(source, /BUY SMART Pro is available now at USD \$19(?:\.00)?\/month, billed through Paddle\./, path);
    assert.match(source, /full refund on the first payment of a new BUY SMART Pro subscription \(USD \$19\.00 per month\) if you request it within 14 days of that payment\./, path);
    assert.doesNotMatch(source, /Paid checkout is not open|BUY SMART Pro is planned at|Checkout is available only after|Pro will open after billing is configured/, path);
  }
});

test("browser calls to paid features omit the header blocked by deployed CORS", async () => {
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
  assert.match(main, /<button class="primary" id="subscribe-pro">Upgrade to Pro/);
  assert.match(main, /db\.functions\.invoke\("paddle-checkout",\{body:\{plan:"pro"\}\}\)/);
});
