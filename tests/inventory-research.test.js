import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import {
  WORKSPACE_TABS, normalizeTab, hasPaidPlan, inventoryAllowance, inventoryErrorMessage,
  validateInventoryItem, validateSaleRecord, hasActivePaidSubscription,
} from "../src/inventory-research.js";
import { readFunctionError } from "../src/function-errors.js";

const read = path => readFile(new URL("../" + path, import.meta.url), "utf8");

test("workspace navigation restores Inventory and Marketing Agents but keeps Amazon research and other legacy tabs hidden", async () => {
  assert.deepEqual(WORKSPACE_TABS, ["growth", "crm", "inventory", "agents", "billing"]);
  assert.equal(normalizeTab("inventory"), "inventory");
  assert.equal(normalizeTab("agents"), "agents");
  for (const hidden of ["marketplace", "calculator", "sourcing", "evidence", "money", "", undefined]) assert.equal(normalizeTab(hidden), "growth");
  const source = await read("src/main.js");
  const nav = source.slice(source.indexOf("const nav="), source.indexOf("const labels="));
  assert.match(nav, /\["inventory","Inventory"/);
  assert.match(nav, /\["agents","Marketing Agents"/);
  assert.doesNotMatch(nav, /marketplace|calculator|sourcing|evidence|money/);
  assert.match(source, /inventory_items"\)\.select\("\*"\)/);
});

test("inventory tab can add items and nothing in the customer app calls keepa-search", async () => {
  const source = await read("src/main.js");
  assert.match(source, /id="inv-add"/);
  assert.match(source, /from\("inventory_items"\)\.insert\(\{\.\.\.check\.row,user_id:currentUser\.id\}\)/);
  assert.doesNotMatch(source, /keepa-search/);
});

test("paid inventory access matches active periods and Paddle's 30-day recovery grace", () => {
  const now = Date.parse("2027-01-01T00:00:00Z");
  const future = "2027-02-01T00:00:00Z";
  assert.equal(hasPaidPlan({ plan: "pro", status: "active", current_period_end: future }, now), true);
  assert.equal(hasPaidPlan({ plan: "pro", status: "trialing", current_period_end: future }, now), true);
  assert.equal(hasPaidPlan({ plan: "advanced", status: "active", current_period_end: future }, now), true);
  assert.equal(hasPaidPlan({ plan: "power", status: "active", current_period_end: future }, now), true);
  assert.equal(hasPaidPlan({ plan: "pro", status: "active", current_period_end: "2026-12-01T00:00:00Z" }, now), false);
  assert.equal(hasPaidPlan({ plan: "pro", status: "past_due", updated_at: "2026-12-20T00:00:00Z" }, now), true);
  assert.equal(hasPaidPlan({ plan: "pro", status: "past_due", updated_at: "2026-11-01T00:00:00Z" }, now), false);
  assert.equal(hasPaidPlan({ plan: "pro", status: "canceled", current_period_end: future }, now), false);
  assert.equal(hasPaidPlan({ plan: "starter", status: "active", current_period_end: future }, now), false);
  assert.equal(hasPaidPlan({ plan: "free", status: "active", current_period_end: future }, now), false);
  assert.equal(hasPaidPlan(null, now), false);
});

test("inventory allowance shows the five-item free limit and no limit for Pro and Advanced", async () => {
  const items = [{ status: "researching" }, { status: "listed" }, { status: "sold" }];
  assert.deepEqual(inventoryAllowance(items, null), { paid: false, active: 2, limit: 5, remaining: 3 });
  assert.equal(inventoryAllowance(Array(7).fill({ status: "listed" }), null).remaining, 0);
  assert.deepEqual(inventoryAllowance(items, { plan: "advanced", status: "active", current_period_end: "2027-02-01T00:00:00Z" }), { paid: true, active: 2, limit: null, remaining: null });
  const migration = await read("supabase/migrations/20270102030000_paddle_three_tier_plans.sql");
  assert.ok(migration.includes("e.plan in ('pro', 'advanced', 'power')"));
  assert.ok(migration.includes("e.status = 'past_due' and e.updated_at > now() - interval '30 days'"));
  assert.ok(migration.includes("pg_advisory_xact_lock(hashtextextended(new.user_id::text, 0))"));
  assert.deepEqual(inventoryAllowance(items, { plan: "pro", status: "active", current_period_end: "2027-02-01T00:00:00Z" }), { paid: true, active: 2, limit: null, remaining: null });
});

test("inventory database errors become plain messages", () => {
  assert.match(inventoryErrorMessage("FREE_ACTIVE_INVENTORY_LIMIT: Free and Starter accounts can keep up to 5 active inventory items."), /up to 5 active inventory items/);
  assert.match(inventoryErrorMessage("SALE_RECORD_INCOMPLETE: Record..."), /sale price, fees/);
  assert.equal(inventoryErrorMessage(""), "The inventory change could not be saved.");
  assert.equal(inventoryErrorMessage("network down"), "network down");
});

test("inventory item validation rejects bad input and builds a researching row", () => {
  assert.equal(validateInventoryItem({ item_name: "  " }).ok, false);
  assert.equal(validateInventoryItem({ item_name: "Mug", purchase_cost: "-1", expected_sale_price: "5" }).ok, false);
  assert.equal(validateInventoryItem({ item_name: "Mug", purchase_cost: "abc", expected_sale_price: "5" }).ok, false);
  assert.equal(validateInventoryItem({ item_name: "x".repeat(241), purchase_cost: "1", expected_sale_price: "5" }).ok, false);
  assert.deepEqual(validateInventoryItem({ item_name: " Mug ", purchase_cost: "4.50", expected_sale_price: "12", marketplace: " Etsy " }).row,
    { item_name: "Mug", purchase_cost: 4.5, expected_sale_price: 12, marketplace: "Etsy", status: "researching" });
});

test("sale record validation requires a positive sale price and non-negative costs", () => {
  assert.equal(validateSaleRecord("0", "0", "0").ok, false);
  assert.equal(validateSaleRecord("10", "-1", "0").ok, false);
  assert.equal(validateSaleRecord("10", "", "0").ok, false);
  assert.deepEqual(validateSaleRecord("10", "1.5", "0").values, [10, 1.5, 0]);
});

test("checkout confirmation recognizes every paid tier, including Starter", () => {
  const now = Date.parse("2027-01-01T00:00:00Z");
  const future = "2027-02-01T00:00:00Z";
  for (const plan of ["starter", "pro", "advanced"]) {
    assert.equal(hasActivePaidSubscription({ plan, status: "active", current_period_end: future }, now), true, plan);
  }
  assert.equal(hasActivePaidSubscription({ plan: "starter", status: "active", current_period_end: "2026-12-01T00:00:00Z" }, now), false);
  assert.equal(hasActivePaidSubscription({ plan: "starter", status: "canceled", current_period_end: future }, now), false);
  assert.equal(hasActivePaidSubscription({ plan: "free", status: "active", current_period_end: future }, now), false);
  assert.equal(hasActivePaidSubscription(null, now), false);
});
