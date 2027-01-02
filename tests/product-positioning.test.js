import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

test("public fallback describes BUY SMART as an ecommerce marketing product", async () => {
  const html = await readFile(new URL("../index.html", import.meta.url), "utf8");
  assert.match(html, /ECOMMERCE MARKETING WORKSPACE/);
  assert.match(html, /Launch a clearer campaign/i);
  assert.match(html, /No surprise sends or spend/i);
  assert.match(html, /does not guarantee sales, revenue or profit/i);
  assert.doesNotMatch(html, /RESELLER SOURCING|reseller profit workspace|before you buy/i);
});

test("authenticated app exposes only Growth Studio, CRM and billing", async () => {
  const source = await readFile(new URL("../src/main.js", import.meta.url), "utf8");
  assert.match(source, /tab="growth"/);
  assert.match(source, /\[\["growth","Growth Studio"/);
  assert.match(source, /Ecommerce marketing workspace/);
  assert.doesNotMatch(source.slice(source.indexOf("const nav="), source.indexOf("const labels=")), /Inventory|calculator|sourcing|evidence|money|agents/);
  assert.match(source, /async function refresh\(\)\{inventory=\[\];render\(\)\}/);
});
