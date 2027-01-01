import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const read = (p) => readFile(new URL("../" + p, import.meta.url), "utf8");

test("in-app billing shows the published 14-day first-payment refund policy", async () => {
  const [main, policy] = await Promise.all([read("src/main.js"), read("public/refunds.html")]);
  const start = main.indexOf('else if(tab==="billing")');
  assert.ok(start >= 0, "billing view exists");
  const end = main.indexOf("const status=document.querySelector(\"#billing-status\")", start);
  assert.ok(end > start, "billing markup ends before status handling");
  const billing = main.slice(start, end);
  const statement = "You can receive a full refund on the first payment of a new BUY SMART Pro subscription (USD $19.00 per month) if you request it within 14 days of that payment.";
  assert.ok(policy.includes(statement));
  assert.ok(billing.includes(statement));
  assert.match(billing, /Renewal payments are non-refundable/);
  assert.match(billing, /cancel anytime and keep Pro access until the end of the paid period/);
  assert.match(billing, /if your subscription is refunded, you lose Pro access/i);
  assert.doesNotMatch(billing, /Subscription fees are non-refundable|no refunds/i);
  for (const slug of ["refunds", "terms", "privacy"]) {
    assert.ok(billing.includes('href="/' + slug + '.html"'), slug);
  }
  assert.match(billing, /id="subscribe-pro"/);
  assert.match(billing, /id="manage-paddle-billing"/);
});
