import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const read = p => readFile(new URL("../" + p, import.meta.url), "utf8");

test("in-app billing keeps checkout closed and preserves existing subscriber management", async () => {
  const main = await read("src/main.js");
  const start = main.indexOf('else if(tab==="billing")');
  assert.ok(start >= 0, "billing view exists");
  const end = main.indexOf("const status=document.querySelector(\"#billing-status\")", start);
  assert.ok(end > start, "billing markup ends before status handling");
  const billing = main.slice(start, end);
  assert.match(billing, /planned paid workspace/);
  assert.match(billing, /Checkout is not currently open/);
  assert.match(billing, /id="subscribe-pro" disabled/);
  assert.match(billing, /id="manage-paddle-billing"/);
  assert.match(billing, /account_entitlements/);
  assert.match(billing, /paddle-portal-session/);
  assert.doesNotMatch(billing, /Upgrade to Pro|full refund on the first payment/);
});
