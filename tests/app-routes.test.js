import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { classifyHash, waitForPaidEntitlement } from "../src/app-routes.js";
import { hasActivePaidEntitlement } from "../supabase/functions/_shared/paid-entitlement.js";

const read = p => readFile(new URL("../" + p, import.meta.url), "utf8");

test("hash routes, homepage anchors and auth callbacks are told apart", () => {
  assert.deepEqual(classifyHash(""), { kind: "route", route: "/" });
  assert.deepEqual(classifyHash("#/"), { kind: "route", route: "/" });
  assert.deepEqual(classifyHash("#/login"), { kind: "route", route: "/login" });
  assert.deepEqual(classifyHash("#/app"), { kind: "route", route: "/app" });
  for (const section of ["value", "workflow", "faq", "offer", "contact", "contact-form"]) {
    assert.equal(classifyHash("#" + section).kind, "section", section);
  }
  assert.equal(classifyHash("#access_token=abc&refresh_token=def&type=signup").kind, "auth-callback");
  assert.equal(classifyHash("#error=access_denied&error_description=expired").kind, "auth-callback");
  assert.equal(classifyHash("#/does-not-exist").kind, "unknown");
  assert.equal(classifyHash("#/admin").kind, "unknown");
});

test("unknown hash routes show a not-found page and anchors are preserved", async () => {
  const source = await read("src/main.js");
  assert.match(source, /function notFoundView\(\)/);
  assert.match(source, /Page not found/);
  assert.match(source, /if\(kind==="unknown"\)\{notFoundView\(\);return\}/);
  // publicView no longer rewrites homepage section anchors or auth callbacks to #/.
  assert.match(source, /if\(currentRoute\(\)!=="\/"\|\|currentHashKind\(\)==="unknown"\)setRoute\("\/",true\);/);
});

test("signed-out startup does not crash when getClaims returns no session", async () => {
  const source = await read("src/main.js");
  assert.doesNotMatch(source, /const \{data:\{claims\},error:claimsError\}=await db\.auth\.getClaims\(\)/);
  assert.match(source, /return \{claims:data\?\.claims\?\?null,error:error\?\?null\}/);
});

test("paid entitlement polling helper can reconcile signed webhook state without granting access from a browser event", async () => {
  const source = await read("src/main.js");
  assert.doesNotMatch(source, /verifyProAfterCheckout|paddle-checkout/);
  assert.doesNotMatch(source, /Refresh to verify Pro access/);
  const sleeps = [];
  let calls = 0;
  const result = await waitForPaidEntitlement(async () => {
    calls++;
    if (calls === 2) throw new Error("temporary");
    return calls < 4 ? { plan: "free", status: "inactive" } : { plan: "pro", status: "active", current_period_end: new Date(Date.now() + 86400000).toISOString() };
  }, ent => hasActivePaidEntitlement(ent), { attempts: 6, delayMs: 5, sleep: async ms => { sleeps.push(ms); } });
  assert.equal(result.paid, true);
  assert.equal(result.attempts, 4);
  assert.deepEqual(sleeps, [5, 5, 5]);

  const never = await waitForPaidEntitlement(async () => ({ plan: "free", status: "inactive" }), ent => hasActivePaidSubscription(ent), { attempts: 3, delayMs: 1, sleep: async () => {} });
  assert.equal(never.paid, false);
  assert.equal(never.attempts, 3);
});
