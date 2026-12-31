import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const runtime = await readFile(new URL("../supabase/functions/buy-smart-agent-runtime/index.ts", import.meta.url), "utf8");
const expected = [
  "deal-analyst", "inventory-manager", "sourcing-scout", "pricing-analyst",
  "market-researcher", "billing-operator", "account-monitor",
  "marketing-strategist", "content-creator", "growth-analyst"
];

test("all ten specialist profiles are registered", () => {
  for (const id of expected) assert.match(runtime, new RegExp('"'+id+'"\\s*:\\s*\\{\\s*name\\s*:'));
});

test("marketing profiles cannot claim publishing, spending, or customer contact", () => {
  for (const id of ["marketing-strategist", "content-creator", "growth-analyst"]) {
    const start = runtime.indexOf('"'+id+'":');
    const end = runtime.indexOf("\n", start);
    const profile = runtime.slice(start, end);
    assert.match(profile, /No spending|never publish|never publish or send|never publish, spend/);
  }
});

test("evidence-sensitive profiles preserve sold-vs-asking distinctions", () => {
  for (const id of ["sourcing-scout", "pricing-analyst", "market-researcher"]) {
    const start = runtime.indexOf('"'+id+'":');
    const end = runtime.indexOf("\n", start);
    const profile = runtime.slice(start, end).toLowerCase();
    assert.match(profile, /asking|active listings/);
    assert.match(profile, /sold/);
  }
});

test("billing and monitoring profiles prohibit unsupported action claims", () => {
  const billing = runtime.slice(runtime.indexOf('"billing-operator":'), runtime.indexOf("\n", runtime.indexOf('"billing-operator":')));
  const monitor = runtime.slice(runtime.indexOf('"account-monitor":'), runtime.indexOf("\n", runtime.indexOf('"account-monitor":')));
  assert.match(billing, /Never claim charges/);
  assert.match(monitor, /Never claim continuous monitoring/);
});
