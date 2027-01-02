import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const read = path => readFile(new URL("../" + path, import.meta.url), "utf8");

test("retirement migration revokes client access but preserves all legacy data", async () => {
  const sql = await read("supabase/migrations/20270102040000_retire_reseller_api_access.sql");
  for (const table of ["inventory_items", "marketplace_listings", "marketplace_search_audit", "sourcing_opportunities", "comparable_sales", "evidence_verification_events"]) {
    assert.match(sql, new RegExp("public\\." + table));
  }
  assert.match(sql, /revoke all privileges on table[\s\S]*from public, anon, authenticated/);
  assert.match(sql, /retained for audit/i);
  assert.doesNotMatch(sql, /^\s*(drop|delete|truncate)\b/im);
});
