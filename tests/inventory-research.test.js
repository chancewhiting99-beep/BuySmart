import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import {
  WORKSPACE_TABS, normalizeTab, hasPaidPlan, inventoryAllowance, inventoryErrorMessage,
  validateInventoryItem, validateSaleRecord, hasActivePaidSubscription,
} from "../src/inventory-research.js";

const read = path => readFile(new URL("../" + path, import.meta.url), "utf8");

test("workspace navigation exposes only the ecommerce marketing product", async () => {
  assert.deepEqual(WORKSPACE_TABS, ["growth", "crm", "billing"]);
  for (const tab of ["growth", "crm", "billing"]) assert.equal(normalizeTab(tab), tab);
  for (const retired of ["inventory", "marketplace", "calculator", "sourcing", "evidence", "money", "agents", "", undefined]) {
    assert.equal(normalizeTab(retired), "growth");
  }
  const source = await read("src/main.js");
  const nav = source.slice(source.indexOf("const nav="), source.indexOf("const labels="));
  assert.doesNotMatch(nav, /Inventory|marketplace|calculator|sourcing|evidence|money|agents/);
  assert.match(source, /async function refresh\(\)\{inventory=\[\];render\(\)\}/);
});

test("retired reseller inventory is not loaded or written by the customer app", async () => {
  const source = await read("src/main.js");
  assert.doesNotMatch(source, /from\("inventory_items"\)\.select/);
  assert.doesNotMatch(source, /from\("inventory_items"\)\.insert/);
  assert.doesNotMatch(source, /keepa-search/);
});

test("only normalized Pro receives a paid inventory helper entitlement", () => {
  const now = Date.parse("2027-01-01T00:00:00Z");
  const future = "2027-02-01T00:00:00Z";
  assert.equal(hasPaidPlan({ plan: "pro", status: "active", current_period_end: future }, now), true);
  assert.equal(hasPaidPlan({ plan: "pro", status: "trialing", current_period_end: future }, now), true);
  for (const plan of ["starter", "advanced", "power", "free"]) {
    assert.equal(hasPaidPlan({ plan, status: "active", current_period_end: future }, now), false, plan);
  }
  assert.equal(hasPaidPlan({ plan: "pro", status: "past_due", updated_at: "2026-12-20T00:00:00Z" }, now), true);
  assert.equal(hasPaidPlan({ plan: "pro", status: "past_due", updated_at: "2026-11-01T00:00:00Z" }, now), false);
  assert.equal(hasPaidPlan({ plan: "pro", status: "canceled", current_period_end: future }, now), false);
});

test("legacy inventory allowance helper never treats retired tier labels as paid", () => {
  const items = [{ status: "researching" }, { status: "listed" }, { status: "sold" }];
  assert.deepEqual(inventoryAllowance(items, null), { paid: false, active: 2, limit: 5, remaining: 3 });
  assert.deepEqual(inventoryAllowance(items, { plan: "advanced", status: "active", current_period_end: "2027-02-01T00:00:00Z" }), { paid: false, active: 2, limit: 5, remaining: 3 });
  assert.deepEqual(inventoryAllowance(items, { plan: "pro", status: "active", current_period_end: "2027-02-01T00:00:00Z" }), { paid: true, active: 2, limit: null, remaining: null });
});

test("inventory error messages no longer advertise reseller paid tiers", () => {
  assert.match(inventoryErrorMessage("FREE_ACTIVE_INVENTORY_LIMIT: limit reached"), /retired reseller inventory feature/);
  assert.match(inventoryErrorMessage("SALE_RECORD_INCOMPLETE: Record..."), /sale price, fees/);
  assert.equal(inventoryErrorMessage(""), "The inventory change could not be saved.");
  assert.equal(inventoryErrorMessage("network down"), "network down");
});

test("inventory item and sale validators remain pure legacy helpers", () => {
  assert.equal(validateInventoryItem({ item_name: "  " }).ok, false);
  assert.equal(validateInventoryItem({ item_name: "Mug", purchase_cost: "-1", expected_sale_price: "5" }).ok, false);
  assert.deepEqual(validateInventoryItem({ item_name: " Mug ", purchase_cost: "4.50", expected_sale_price: "12", marketplace: " Etsy " }).row,
    { item_name: "Mug", purchase_cost: 4.5, expected_sale_price: 12, marketplace: "Etsy", status: "researching" });
  assert.equal(validateSaleRecord("0", "0", "0").ok, false);
  assert.deepEqual(validateSaleRecord("10", "1.5", "0").values, [10, 1.5, 0]);
});

test("checkout confirmation recognizes only the normalized Pro offer", () => {
  const now = Date.parse("2027-01-01T00:00:00Z");
  const future = "2027-02-01T00:00:00Z";
  assert.equal(hasActivePaidSubscription({ plan: "pro", status: "active", current_period_end: future }, now), true);
  for (const plan of ["starter", "advanced", "power", "free"]) {
    assert.equal(hasActivePaidSubscription({ plan, status: "active", current_period_end: future }, now), false, plan);
  }
  assert.equal(hasActivePaidSubscription({ plan: "pro", status: "active", current_period_end: "2026-12-01T00:00:00Z" }, now), false);
  assert.equal(hasActivePaidSubscription({ plan: "pro", status: "canceled", current_period_end: future }, now), false);
  assert.equal(hasActivePaidSubscription(null, now), false);
});
