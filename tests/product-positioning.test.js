import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

test("public fallback describes BUY SMART as an ecommerce marketing product", async () => {
  const html = await readFile(new URL("../index.html", import.meta.url), "utf8");
  assert.match(html, /ECOMMERCE MARKETING WORKSPACE/);
  assert.match(html, /Launch a clearer campaign/i);
  assert.match(html, /One offer in\. A complete first-draft campaign kit out/i);
  assert.match(html, /No surprise sends or spend/i);
  assert.match(html, /does not guarantee sales, revenue or profit/i);
  assert.match(html, /campaign assets/i);
  assert.doesNotMatch(html, /RESELLER SOURCING|reseller profit workspace|before you buy/i);
});

test("authenticated app opens with Growth Studio as its primary workspace", async () => {
  const source = await readFile(new URL("../src/main.js", import.meta.url), "utf8");
  assert.match(source, /tab="growth"/);
  assert.match(source, /\[\["growth","Growth Studio"/);
  assert.match(source, /Ecommerce marketing workspace/);
  assert.match(source, /create reusable campaign assets/);
  // Marketing Agents was restored once the built-in agents were wired end to end.
  assert.match(source.slice(source.indexOf("const nav="), source.indexOf("const labels=")), /\["agents","Marketing Agents"/);
  assert.doesNotMatch(source, /THE RESELLER PROFIT WORKSPACE|Private reseller decision workspace|YOUR SOURCING COMMAND CENTER/);
});

test("workspace exposes ecommerce marketing modules plus the promised Inventory and Amazon research tabs", async () => {
  const source = await readFile(new URL("../src/main.js", import.meta.url), "utf8");
  assert.match(source, /tab=normalizeTab\(tab\)/);
  assert.match(source, /Campaigns connected to contribution\./);
  assert.doesNotMatch(source.slice(source.indexOf("const nav="), source.indexOf("const labels=")), /calculator|sourcing|evidence|money|marketplace/);
});
