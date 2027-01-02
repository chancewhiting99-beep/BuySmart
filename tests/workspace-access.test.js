import test from "node:test";
import assert from "node:assert/strict";
import { WORKSPACE_TABS, normalizeTab, hasPaidPlan } from "../src/workspace-access.js";

test("customer navigation exposes only Growth Studio, CRM and Billing", () => {
  assert.deepEqual(WORKSPACE_TABS, ["growth", "crm", "billing"]);
  for (const tab of ["growth", "crm", "billing"]) assert.equal(normalizeTab(tab), tab);
  for (const retired of ["inventory", "marketplace", "calculator", "sourcing", "evidence", "money", "agents", "", undefined]) {
    assert.equal(normalizeTab(retired), "growth");
  }
});

test("only an active Pro entitlement grants paid workspace access", () => {
  const now = Date.parse("2027-01-01T00:00:00Z");
  const future = "2027-02-01T00:00:00Z";
  assert.equal(hasPaidPlan({ plan: "pro", status: "active", current_period_end: future }, now), true);
  assert.equal(hasPaidPlan({ plan: "pro", status: "trialing", current_period_end: future }, now), true);
  assert.equal(hasPaidPlan({ plan: "pro", status: "past_due", updated_at: "2026-12-20T00:00:00Z" }, now), true);
  assert.equal(hasPaidPlan({ plan: "pro", status: "past_due", updated_at: "2026-11-01T00:00:00Z" }, now), false);
  for (const plan of ["free", "starter", "advanced", "power"]) {
    assert.equal(hasPaidPlan({ plan, status: "active", current_period_end: future }, now), false, plan);
  }
  for (const status of ["canceled", "paused", "inactive"]) {
    assert.equal(hasPaidPlan({ plan: "pro", status, current_period_end: future }, now), false, status);
  }
  assert.equal(hasPaidPlan(null, now), false);
});

test("frontend contains only the marketing workspace and no reseller data paths", async () => {
  const { readFile } = await import("node:fs/promises");
  const source = await readFile(new URL("../src/main.js", import.meta.url), "utf8");
  assert.match(source, /import \{ normalizeTab, hasPaidPlan \} from "\.\/workspace-access\.js"/);
  assert.doesNotMatch(source, /inventory_items|comparable_sales|keepa-search|calculate-deal|Amazon US marketplace research|Evidence-aware sourcing review/);
});
