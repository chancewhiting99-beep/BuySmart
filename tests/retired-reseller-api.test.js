import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const read = path => readFile(new URL("../" + path, import.meta.url), "utf8");

test("final inventory retirement migration re-revokes the temporary client grant", async () => {
  const original = await read("supabase/migrations/20270102015729_retire_reseller_api_access.sql");
  const temporaryRestore = await read("supabase/migrations/20270102050000_restore_inventory_api_access.sql");
  const finalRetirement = await read("supabase/migrations/20270102060000_retire_inventory_api_access.sql");
  assert.match(original, /revoke all privileges on table[\s\S]*inventory_items[\s\S]*from public, anon, authenticated/);
  assert.match(temporaryRestore, /grant select, insert, update, delete[\s\S]*inventory_items to authenticated/);
  assert.match(finalRetirement, /revoke all privileges on table public\.inventory_items from public, anon, authenticated/);
  assert.match(finalRetirement, /retained for audit/i);
  assert.doesNotMatch(finalRetirement, /^\s*(drop|delete|truncate)\b/im);
});

test("all reseller tables remain preserved and inaccessible to client roles", async () => {
  const sql = await read("supabase/migrations/20270102015729_retire_reseller_api_access.sql");
  for (const table of ["inventory_items", "marketplace_listings", "marketplace_search_audit", "sourcing_opportunities", "comparable_sales", "evidence_verification_events"]) {
    assert.match(sql, new RegExp("public\\." + table));
  }
  assert.match(sql, /revoke all privileges on table[\s\S]*from public, anon, authenticated/);
});

test("public legacy reseller app endpoint returns Gone instead of serving embedded HTML", async () => {
  const source = await read("supabase/functions/buy-smart-app/index.ts");
  assert.match(source, /status: 410/);
  assert.match(source, /legacy BUY SMART reseller application has been retired/);
  assert.doesNotMatch(source, /<!doctype html>|inventory_items|keepa-search|stripe-checkout/);
});

test("old Stripe checkout cannot create new BUY SMART subscriptions", async () => {
  const source = await read("supabase/functions/stripe-checkout/index.ts");
  assert.match(source, /status: 410/);
  assert.match(source, /Stripe checkout has been retired for BUY SMART/);
  assert.doesNotMatch(source, /api\.stripe\.com\/v1\/checkout\/sessions|STRIPE_SECRET_KEY/);
});

test("Supabase function auth modes keep retired endpoints safe", async () => {
  const config = await read("supabase/config.toml");
  assert.match(config, /\[functions\.buy-smart-app\][\s\S]*?verify_jwt = false/);
  assert.match(config, /\[functions\.stripe-checkout\][\s\S]*?verify_jwt = true/);
  assert.match(config, /\[functions\.stripe-webhook\][\s\S]*?verify_jwt = false/);
});
