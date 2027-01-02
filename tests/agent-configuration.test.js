import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const runtime = await readFile(new URL("../supabase/functions/buy-smart-agent-runtime/index.ts", import.meta.url), "utf8");
const hub = await readFile(new URL("../supabase/functions/buy-smart-agent-hub/index.ts", import.meta.url), "utf8");
const expected = ["marketing-strategist", "content-creator", "growth-analyst", "billing-operator", "account-monitor"];

test("only marketing, billing and account-monitor profiles are registered", () => {
  assert.doesNotMatch(runtime, /};\\s*};\\s*async function fingerprint/);
  for (const id of expected) assert.match(runtime, new RegExp('"' + id + '"\\s*:\\s*\\{\\s*name\\s*:'));
  for (const id of ["deal-analyst", "inventory-manager", "sourcing-scout", "pricing-analyst", "market-researcher"]) {
    assert.doesNotMatch(runtime, new RegExp('"' + id + '"\\s*:'));
  }
  assert.match(hub, /BUY SMART Marketing Agent Hub/);
  assert.doesNotMatch(hub, /inventory_items|sourcing_opportunities|marketplace_search|analyze_deal|Keepa|Amazon/);
});

test("marketing profiles are draft-only and cannot claim publishing, spending or customer contact", () => {
  for (const id of ["marketing-strategist", "content-creator", "growth-analyst"]) {
    const start = runtime.indexOf('"' + id + '":');
    const end = runtime.indexOf("\n", start);
    const profile = runtime.slice(start, end);
    assert.match(profile, /No spending|never publish|never publish or send|never publish, spend/);
  }
});

test("billing and monitoring profiles prohibit unsupported action claims", () => {
  const billingStart = runtime.indexOf('"billing-operator":');
  const monitorStart = runtime.indexOf('"account-monitor":');
  const billing = runtime.slice(billingStart, runtime.indexOf("\n", billingStart));
  const monitor = runtime.slice(monitorStart, runtime.indexOf("\n", monitorStart));
  assert.match(billing, /Never claim charges/);
  assert.match(monitor, /Never claim continuous monitoring/);
});
