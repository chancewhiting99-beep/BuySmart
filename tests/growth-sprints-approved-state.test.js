import test from "node:test";
import assert from "node:assert/strict";
import { readFile, readdir } from "node:fs/promises";
import { WORKSPACE_TABS, normalizeTab } from "../src/inventory-research.js";

const read = path => readFile(new URL("../" + path, import.meta.url), "utf8");

test("Growth Sprints keep Inventory and Marketing Agents tabs and never route Amazon research", async () => {
  assert.deepEqual(WORKSPACE_TABS, ["growth", "crm", "inventory", "agents", "billing"]);
  assert.equal(normalizeTab("inventory"), "inventory");
  assert.equal(normalizeTab("agents"), "agents");
  assert.equal(normalizeTab("marketplace"), "growth");
  const main = await read("src/main.js");
  assert.match(main, /\["inventory","Inventory"/);
  assert.match(main, /\["agents","Marketing Agents"/);
  assert.doesNotMatch(main, /\["marketplace","Amazon research"/);
});

test("Growth Sprints and consent ledgers add no Amazon or Keepa copy", async () => {
  const files = [
    "src/acquisition-economics.js", "src/campaign-economics.js", "src/consent-ledger.js",
    "src/consent-eligibility.js", "src/crm.js", "src/growth-studio-ui.js", "src/growth-intelligence.js", "src/main.js"
  ];
  for (const file of files) assert.doesNotMatch(await read(file), /amazon|keepa/i, file);
});

test("previously applied migrations are kept and new ones are numbered after them", async () => {
  const files = await readdir(new URL("../supabase/migrations/", import.meta.url));
  for (const applied of [
    "20270102015729_retire_reseller_api_access.sql",
    "20270102050000_restore_inventory_api_access.sql",
    "20270102090000_agent_runtime_plan_quota_and_refund.sql"
  ]) assert.ok(files.includes(applied), applied);
  const versions = files.filter(f => f.endsWith(".sql")).map(f => f.slice(0, 14));
  assert.equal(new Set(versions).size, versions.length, "migration versions must be unique");
  const added = files.filter(f => /^202701021[0-4]0000_/.test(f));
  assert.equal(added.length, 5);
});

test("consent ledgers stay owner-only and append-only", async () => {
  const sql = await read("supabase/migrations/20270102130000_consent_suppression_ledgers.sql");
  assert.equal((sql.match(/enable row level security/g) || []).length, 2);
  assert.match(sql, /crm_consent_events_contact_fk_idx/);
  assert.match(sql, /crm_suppression_events_contact_fk_idx/);
  assert.doesNotMatch(sql, /to anon/);
  assert.doesNotMatch(sql, /for (update|delete)/i);
});
