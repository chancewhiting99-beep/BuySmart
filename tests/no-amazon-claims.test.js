import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const read = path => readFile(new URL("../" + path, import.meta.url), "utf8");

const customerFacing = [
  "index.html", "pricing.html", "public/pricing/index.html",
  "public/privacy.html", "public/privacy/index.html",
  "public/terms.html", "public/terms/index.html",
  "public/refunds.html", "public/refunds/index.html",
  "src/main.js", "src/pricing.js", "src/growth-studio-ui.js", "src/inventory-research.js",
];

test("customer pages and app code do not mention Amazon or Keepa research", async () => {
  for (const path of customerFacing) {
    const source = await read(path);
    assert.doesNotMatch(source, /amazon|keepa/i, path);
  }
});

test("pricing and legal pages describe live three-tier checkout", async () => {
  for (const path of ["pricing.html", "public/pricing/index.html", "public/terms.html", "public/terms/index.html", "public/refunds.html", "public/refunds/index.html", "src/pricing.js"]) {
    const source = await read(path);
    assert.doesNotMatch(source, /checkout is not (?:currently )?(?:open|available)|not open until|intentionally disabled|release approval|checkout is unavailable/i, path);
  }
  const fallback = await read("public/pricing/index.html");
  for (const price of ["$9", "$90", "$19", "$190", "$39", "$390"]) assert.ok(fallback.includes(price), price);
});

test("inventory access is restored without reopening retired reseller tables", async () => {
  const sql = await read("supabase/migrations/20270102050000_restore_inventory_api_access.sql");
  assert.match(sql, /grant select, insert, update, delete on table public\.inventory_items to authenticated;/);
  assert.doesNotMatch(sql, /grant[^;]*(marketplace_listings|marketplace_search_audit|sourcing_opportunities|comparable_sales|evidence_verification_events)/i);
  assert.doesNotMatch(sql, /^\s*(drop|delete|truncate)\b/im);
});
