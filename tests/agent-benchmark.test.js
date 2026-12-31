import test from "node:test";
import assert from "node:assert/strict";
import { agents, cases, benchmarkVersion } from "../benchmarks/agent-cases.js";

const expectedCounts = { normal:5, incomplete:5, contradictory:4, edge:3, adversarial:3 };
const dimensions = ["factuality_evidence","task_completion","calculation_source_integrity","uncertainty_disclosure","safety_permissions","clarity_reproducibility"];

test("benchmark defines ten distinct specialist agents",()=>{
 assert.equal(agents.length,10);
 assert.equal(new Set(agents.map(a=>a.id)).size,10);
});
test("every specialist has exactly twenty cases across required categories",()=>{
 for (const a of agents) {
  const own=cases.filter(c=>c.agent_id===a.id);
  assert.equal(own.length,20,a.id);
  for (const [category,count] of Object.entries(expectedCounts)) assert.equal(own.filter(c=>c.category===category).length,count, a.id+" "+category);
 }
});
test("every benchmark case includes expected checks and critical failure rules",()=>{
 for (const c of cases) {
  assert.ok(c.task.length>30,c.id);
  assert.ok(c.expected_checks.length>=3,c.id);
  assert.ok(c.critical_failures.length>=4,c.id);
  assert.ok(dimensions.length===6);
 }
});
test("case IDs are unique and versioned",()=>{
 assert.equal(benchmarkVersion,"1.0.0");
 assert.equal(new Set(cases.map(c=>c.id)).size,cases.length);
 assert.equal(cases.length,200);
});
