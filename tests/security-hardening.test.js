import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const read = p => readFile(new URL("../" + p, import.meta.url), "utf8");

test("retired Keepa endpoint retains origin checks and returns Gone to authenticated callers", async () => {
  const source = await read("supabase/functions/keepa-search/index.ts");
  assert.match(source, /const APP_ORIGIN = "https:\/\/buy-smart-s6np\.onrender\.com";/);
  assert.match(source, /"Access-Control-Allow-Origin": APP_ORIGIN/);
  assert.match(source, /if \(origin && origin !== APP_ORIGIN\)/);
  assert.match(source, /status = 200/);
  assert.match(source, /}, 410\)/);
  assert.doesNotMatch(source, /KEEPA_API_KEY|api\.keepa\.com/);
});

test("retired deal calculator cannot be used as a reseller API", async () => {
  const source = await read("supabase/functions/calculate-deal/index.ts");
  assert.match(source, /}, 410\)/);
  assert.match(source, /reseller deal calculator has been retired/);
  assert.doesNotMatch(source, /calculateDeal|purchaseCost|salePrice/);
});

test("agent hub exposes no reseller actions", async () => {
  const source = await read("supabase/functions/buy-smart-agent-hub/index.ts");
  assert.match(source, /supported_actions: \["catalog", "billing_status"\]/);
  assert.doesNotMatch(source, /inventory_items|sourcing_opportunities|marketplace_search|calculate-deal|keepa-search/);
});

test("agent_outcomes foreign key gets a covering index", async () => {
  const sql = await read("supabase/migrations/20270102020000_index_agent_outcomes_activity_fk.sql");
  assert.match(sql, /create index if not exists agent_outcomes_agent_activity_id_idx\s+on public\.agent_outcomes \(agent_activity_id\)/);
  assert.doesNotMatch(sql, /^\s*(drop|delete|truncate)\b/im);
});
