import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import {
  WORKSPACE_TABS, normalizeTab, hasPaidPlan, inventoryAllowance, inventoryErrorMessage,
  validateInventoryItem, validateSaleRecord, validateSearchQuery, keepaErrorMessage, readFunctionError, summarizeKeepaStats, hasMarketplaceProAccess,
} from "../src/inventory-research.js";

const read = path => readFile(new URL("../" + path, import.meta.url), "utf8");

test("workspace navigation restores Inventory but keeps Amazon research and other legacy tabs hidden", async () => {
  assert.deepEqual(WORKSPACE_TABS, ["growth", "crm", "inventory", "billing"]);
  assert.equal(normalizeTab("inventory"), "inventory");
  assert.equal(normalizeTab("marketplace"), "growth");
  for (const hidden of ["marketplace", "calculator", "sourcing", "evidence", "money", "agents", "", undefined]) assert.equal(normalizeTab(hidden), "growth");
  const source = await read("src/main.js");
  const nav = source.slice(source.indexOf("const nav="), source.indexOf("const labels="));
  assert.match(nav, /\["inventory","Inventory"/);
  assert.doesNotMatch(nav, /marketplace|Amazon|Keepa/i);
  assert.doesNotMatch(nav, /calculator|sourcing|evidence|money|agents/);
});

test("inventory tab can add items and loads saved inventory", async () => {
  const source = await read("src/main.js");
  assert.match(source, /id="inv-add"/);
  assert.match(source, /from\("inventory_items"\)\.insert\(\{\.\.\.check\.row,user_id:currentUser\.id\}\)/);
  assert.match(source, /from\("inventory_items"\)\.select\("\*"\)/);
  // The Amazon research screen is unreachable: normalizeTab maps "marketplace" to growth.
  assert.doesNotMatch(source, /\["marketplace","Amazon research"/);
  assert.equal((source.match(/id="workflow"/g) || []).length, 1);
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

test("search query validation trims and limits length", () => {
  assert.equal(validateSearchQuery("a").ok, false);
  assert.deepEqual(validateSearchQuery("  headphones "), { ok: true, term: "headphones" });
  assert.equal(validateSearchQuery("x".repeat(200)).term.length, 120);
});

test("keepa-search errors degrade gracefully with clear messages", () => {
  const notConfigured = keepaErrorMessage(503, { error: "Provider is not configured. Add KEEPA_API_KEY as an Edge Function secret." });
  assert.match(notConfigured, /not set up yet/);
  assert.doesNotMatch(notConfigured, /KEEPA_API_KEY/);
  assert.match(keepaErrorMessage(503, { error: "Marketplace service is not configured." }), /not set up yet/);
  assert.match(keepaErrorMessage(402, { error: "An active BUY SMART Pro, Advanced or legacy Power subscription is required for paid marketplace research." }), /Pro and Advanced/);
  assert.match(keepaErrorMessage(401, { error: "Invalid or expired session" }), /Sign in again/);
  assert.match(keepaErrorMessage(502, { error: "Marketplace provider request failed" }), /did not respond/);
  assert.equal(keepaErrorMessage(400, { error: "Enter at least 2 characters" }), "Enter at least 2 characters");
  assert.match(keepaErrorMessage(0, null), /unavailable/);
});

test("function error reader extracts status and JSON body", async () => {
  const response = new Response(JSON.stringify({ error: "Provider is not configured." }), { status: 503 });
  assert.deepEqual(await readFunctionError({ context: response }), { status: 503, body: { error: "Provider is not configured." } });
  assert.deepEqual(await readFunctionError(new Error("fetch failed")), { status: 0, body: null });
});

test("Keepa stats are summarized by price type and window", () => {
  const stats = { current: [1999, 2199, -1, 1234], avg30: [-1, 2099, 1500, 1500], avg90: [-1, -1, -1, -1] };
  assert.deepEqual(summarizeKeepaStats(stats), [
    { label: "Current", amazon: 19.99, new: 21.99, used: null, salesRank: 1234 },
    { label: "30-day avg", amazon: null, new: 20.99, used: 15, salesRank: 1500 },
  ]);
  assert.deepEqual(summarizeKeepaStats(null), []);
  assert.deepEqual(summarizeKeepaStats({}), []);
});

test("Amazon research access mirrors the deployed keepa-search Pro rules", () => {
  const now = Date.parse("2027-01-01T00:00:00Z");
  const future = "2027-02-01T00:00:00Z";
  const past = "2026-12-01T00:00:00Z";
  assert.equal(hasMarketplaceProAccess({ plan: "pro", status: "active", current_period_end: future }, now), true);
  assert.equal(hasMarketplaceProAccess({ plan: "advanced", status: "active", current_period_end: future }, now), true);
  assert.equal(hasMarketplaceProAccess({ plan: "pro", status: "trialing", current_period_end: future }, now), true);
  assert.equal(hasMarketplaceProAccess({ plan: "pro", status: "active", current_period_end: past }, now), false);
  assert.equal(hasMarketplaceProAccess({ plan: "pro", status: "active" }, now), false);
  assert.equal(hasMarketplaceProAccess({ plan: "pro", status: "canceled", current_period_end: future }, now), false);
  assert.equal(hasMarketplaceProAccess({ plan: "pro", status: "past_due", updated_at: "2026-12-20T00:00:00Z" }, now), true);
  assert.equal(hasMarketplaceProAccess({ plan: "advanced", status: "past_due", updated_at: "2026-12-20T00:00:00Z" }, now), true);
  assert.equal(hasMarketplaceProAccess({ plan: "pro", status: "past_due", updated_at: "2026-11-01T00:00:00Z" }, now), false);
  assert.equal(hasMarketplaceProAccess({ plan: "power", status: "active" }, now), true);
  assert.equal(hasMarketplaceProAccess({ plan: "starter", status: "active", current_period_end: future }, now), false);
  assert.equal(hasMarketplaceProAccess({ plan: "free", status: "active", current_period_end: future }, now), false);
  assert.equal(hasMarketplaceProAccess(null, now), false);
});
