import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const read = p => readFile(new URL("../" + p, import.meta.url), "utf8");

test("keepa-search rejects browser origins other than the BUY SMART site", async () => {
  const source = await read("supabase/functions/keepa-search/index.ts");
  assert.match(source, /const APP_ORIGIN = "https:\/\/buy-smart-s6np\.onrender\.com";/);
  assert.match(source, /"Access-Control-Allow-Origin": APP_ORIGIN/);
  assert.match(source, /if \(origin && origin !== APP_ORIGIN\) return reply\(\{ error: "Origin not allowed" \}, 403\);/);
  assert.match(source, /"Vary": "Origin"/);
});

test("keepa-search does not tell callers which server secret is missing", async () => {
  const source = await read("supabase/functions/keepa-search/index.ts");
  assert.doesNotMatch(source, /Add KEEPA_API_KEY as an Edge Function secret/);
  // keepa-search is retired (returns 410) and never reads a provider secret.
  assert.match(source, /Amazon and Keepa research are not part of the BUY SMART marketing product/);
});

test("agent_outcomes foreign key gets a covering index", async () => {
  const sql = await read("supabase/migrations/20270102020000_index_agent_outcomes_activity_fk.sql");
  assert.match(sql, /create index if not exists agent_outcomes_agent_activity_id_idx\s+on public\.agent_outcomes \(agent_activity_id\)/);
  assert.doesNotMatch(sql, /^\s*(drop|delete|truncate)\b/im);
});
