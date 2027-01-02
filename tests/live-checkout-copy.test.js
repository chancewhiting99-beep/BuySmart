import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { createClient } from "@supabase/supabase-js";
import { createSupabaseFetch } from "../src/supabase-fetch.js";

const read = path => readFile(new URL("../" + path, import.meta.url), "utf8");

test("one Pro offer is consistent across public, authenticated and billing screens", async () => {
  const [main, page, pricing, fallback, growth] = await Promise.all([
    read("src/main.js"), read("pricing.html"), read("src/pricing.js"),
    read("public/pricing/index.html"), read("src/growth-studio-ui.js")
  ]);
  for (const source of [main, page, pricing, fallback]) {
    assert.match(source, /Pro/);
    assert.match(source, /\$19/);
    assert.doesNotMatch(source, /Starter|Advanced|monthly and annual|yearly/i);
  }
  assert.match(pricing, /25 complete campaign kits each calendar month/);
  assert.match(growth, /Pro includes 25 campaign kits per calendar month/);
  assert.match(main, /Plans & billing/);
  assert.doesNotMatch(main.slice(main.indexOf("const nav="), main.indexOf("const labels=")), /Inventory/);
});

test("pricing and paid function calls omit the blocked Supabase client header", async () => {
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
