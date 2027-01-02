import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { WORKSPACE_TABS, normalizeTab } from "../src/inventory-research.js";

const read = path => readFile(new URL("../" + path, import.meta.url), "utf8");

const PUBLIC_PAGES = [
  "index.html", "pricing.html", "public/pricing/index.html",
  "public/privacy.html", "public/privacy/index.html",
  "public/terms.html", "public/terms/index.html",
  "public/refunds.html", "public/refunds/index.html",
  "src/pricing.js",
];

test("public pages and plan descriptions make no Amazon or Keepa research claims", async () => {
  for (const path of PUBLIC_PAGES) {
    const text = await read(path);
    assert.doesNotMatch(text, /amazon|keepa/i, path);
    assert.doesNotMatch(text, /provider-backed capabilities/i, path);
  }
});

test("homepage, FAQ and in-app billing copy make no Amazon or Keepa research claims", async () => {
  const main = await read("src/main.js");
  const publicView = main.slice(main.indexOf("function publicView"), main.indexOf("function authView") > 0 ? main.indexOf("function authView") : undefined);
  assert.doesNotMatch(publicView, /amazon|keepa/i);
  const billingStart = main.indexOf('else if(tab==="billing")');
  const billing = main.slice(billingStart, main.indexOf("How paid access works") + 1200);
  assert.doesNotMatch(billing, /amazon|keepa/i);
  assert.match(billing, /Pro includes 25 total kits and unlimited active inventory items/);
});

test("Pro lists 25 campaign kits and the paid inventory allowance", async () => {
  const pricing = await read("src/pricing.js");
  const fallback = await read("public/pricing/index.html");
  for (const text of [pricing, fallback]) {
    assert.match(text, /25 complete campaign kits/);
    assert.match(text, /Unlimited active inventory items \(Free and Starter are limited to 5\)/);
  }
});

test("main keeps Amazon research unreachable in the workspace", async () => {
  assert.ok(!WORKSPACE_TABS.includes("marketplace"));
  assert.equal(normalizeTab("marketplace"), "growth");
  const main = await read("src/main.js");
  const nav = main.slice(main.indexOf("const nav="), main.indexOf("const labels="));
  assert.doesNotMatch(nav, /marketplace|Amazon/i);
});
