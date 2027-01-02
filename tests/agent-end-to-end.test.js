import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const read = path => readFile(new URL("../" + path, import.meta.url), "utf8");
const runtime = await read("supabase/functions/buy-smart-agent-runtime/index.ts");
const hub = await read("supabase/functions/buy-smart-agent-hub/index.ts");
const migration = await read("supabase/migrations/20270102090000_agent_runtime_plan_quota_and_refund.sql");
const main = await read("src/main.js");

test("agents screen offers exactly the specialists the runtime registers", () => {
  const registered = [...runtime.matchAll(/^\s*"([a-z-]+)": \{ name:/gm)].map(m => m[1]).sort();
  const panel = main.slice(main.indexOf('else if(tab==="agents"){'), main.indexOf('else if(tab==="crm"){'));
  const offered = [...panel.matchAll(/\["([a-z]+-[a-z-]+)","[A-Z][a-z]+ [A-Z][a-z]+","/g)].map(m => m[1]).sort();
  assert.deepEqual(registered, ["account-monitor", "billing-operator", "content-creator", "growth-analyst", "marketing-strategist"]);
  assert.deepEqual(offered, registered);
  for (const retired of ["deal-analyst", "inventory-manager", "sourcing-scout", "pricing-analyst", "market-researcher"]) {
    assert.ok(!panel.includes(retired), retired);
  }
});

test("agents screen shows the server error message and prevents double submits", () => {
  const panel = main.slice(main.indexOf('else if(tab==="agents"){'), main.indexOf('else if(tab==="crm"){'));
  assert.match(panel, /readFunctionError\(error\)/);
  assert.match(panel, /details\.body\?\.error/);
  assert.match(panel, /runButton\.disabled=true/);
  assert.match(panel, /finally\{runButton\.disabled=false/);
});

test("runtime requires a paid plan, reports the allowance and refunds failed runs", () => {
  assert.match(runtime, /reason === "subscription_required"/);
  assert.match(runtime, /rpc\/refund_agent_run_quota/);
  assert.match(runtime, /allowance: usage/);
  assert.match(runtime, /AbortSignal\.timeout\(PROVIDER_TIMEOUT_MS\)/);
  assert.doesNotMatch(runtime, /details: data\.error\?\.message/);
  const refunds = runtime.match(/await refundQuota\(user\.id\)/g) || [];
  assert.equal(refunds.length, 3);
});

test("runtime gives Billing Operator and Account Monitor the caller's own records", () => {
  assert.match(runtime, /account_entitlements\?select=plan,status,current_period_end,updated_at&user_id=eq\./);
  assert.match(runtime, /agent_activity\?select=agent_id,status,latency_ms,created_at&user_id=eq\./);
  assert.match(runtime, /server_account_records/);
});

test("quota migration gates by paid plan, sets per-plan limits and locks refunds to the service role", () => {
  assert.match(migration, /'subscription_required'/);
  assert.match(migration, /when 'starter' then 10/);
  assert.match(migration, /when 'pro' then 30/);
  assert.match(migration, /else 60/);
  assert.match(migration, /revoke all on function public\.refund_agent_run_quota\(uuid\) from public, anon, authenticated;/);
  assert.match(migration, /grant execute on function public\.refund_agent_run_quota\(uuid\) to service_role;/);
  assert.match(migration, /grant execute on function public\.consume_agent_run_quota\(\) to authenticated;/);
});

test("hub catalog no longer labels configured AI specialists as credential gated", () => {
  assert.doesNotMatch(hub, /credential_gated/);
  assert.match(hub, /ai_configured/);
  assert.doesNotMatch(hub, /BUY SMART Pro entitlement/);
});

test("provider failures and missing AI configuration show a friendly coming-soon message", () => {
  assert.match(runtime, /AI agents are coming soon/);
  assert.doesNotMatch(runtime, /Add OPENAI_API_KEY as a Supabase|not configured correctly on the server/);
  assert.equal((runtime.match(/AI_UNAVAILABLE_MESSAGE/g) || []).length, 4);
  const panel = main.slice(main.indexOf('else if(tab==="agents"){'), main.indexOf('else if(tab==="crm"){'));
  assert.match(panel, /comingSoon\?"":"error"/);
  assert.match(panel, /Not completed/);
  assert.match(runtime, /subscription_required/);
});
