import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { WORKSPACE_TABS, normalizeTab } from "../src/workspace-tabs.js";

test("the customer workspace exposes only ecommerce marketing sections", () => {
  assert.deepEqual(WORKSPACE_TABS, ["growth", "crm", "billing"]);
  for (const tab of WORKSPACE_TABS) assert.equal(normalizeTab(tab), tab);
  for (const retired of ["inventory", "marketplace", "calculator", "sourcing", "evidence", "money", "agents", "", undefined]) {
    assert.equal(normalizeTab(retired), "growth");
  }
});

test("the authenticated app does not load retired reseller data", async () => {
  const source = await readFile(new URL("../src/main.js", import.meta.url), "utf8");
  const nav = source.slice(source.indexOf("const nav="), source.indexOf("const labels="));
  assert.doesNotMatch(nav, /Inventory|marketplace|calculator|sourcing|evidence|money|agents/);
  assert.doesNotMatch(source, /inventory_items|comparable_sales|keepa-search|marketplace_search_audit/);
  assert.match(source, /async function refresh\(\)\{render\(\)\}/);
});
