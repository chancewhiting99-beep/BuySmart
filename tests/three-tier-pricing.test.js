import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = path => readFileSync(new URL("../" + path, import.meta.url), "utf8");
const pricing = read("src/pricing.js");
const checkout = read("supabase/functions/paddle-checkout/index.ts");
const config = read("supabase/functions/paddle-pricing-config/index.ts");
const webhook = read("supabase/functions/paddle-webhook/index.ts");
const migration = read("supabase/migrations/20270102070000_single_pro_offer.sql");

test("the public offer is one Pro plan at USD $19 per month", () => {
  assert.match(pricing, /Pro/);
  assert.match(pricing, /\$19/);
  assert.match(pricing, /25 complete campaign kits each calendar month/);
  assert.doesNotMatch(pricing, /Starter|Advanced|Yearly|annual/);
  assert.match(config, /PADDLE_PRICE_PRO_MONTH/);
  assert.doesNotMatch(config, /PADDLE_PRICE_STARTER|PADDLE_PRICE_ADVANCED|PADDLE_PRICE_PRO_YEAR/);
  assert.match(config, /checkout_available: false/);
});

test("server checkout accepts only Pro monthly and remains source-locked", () => {
  assert.match(checkout, /CHECKOUT_RELEASE_LOCKED = true/);
  assert.match(checkout, /PADDLE_PRO_LIVE_CHECKOUT_APPROVED/);
  assert.match(checkout, /body\.plan !== "pro" \|\| body\.interval !== "month"/);
  assert.match(checkout, /EXPECTED_AMOUNT = "1900"/);
  assert.match(checkout, /billing_cycle\?\.interval !== "month"/);
  assert.match(checkout, /No payment was created/);
});

test("webhook retains old price aliases but normalizes every paid subscription to Pro", () => {
  for (const name of ["PADDLE_PRICE_STARTER_MONTH", "PADDLE_PRICE_STARTER_YEAR", "PADDLE_PRICE_PRO_YEAR", "PADDLE_PRICE_ADVANCED_MONTH", "PADDLE_PRICE_ADVANCED_YEAR"]) {
    assert.ok(webhook.includes(name), name);
  }
  assert.match(webhook, /priceToPlan\.set\(id, "pro"\)/);
  assert.match(webhook, /p_plan: plan/);
  assert.match(migration, /p_plan is distinct from 'pro'/);
  assert.match(migration, /v_plan is distinct from 'pro'/);
  assert.match(migration, /v_limit := 25/);
  assert.match(migration, /update public\.account_entitlements[\s\S]*set plan = 'pro'/);
  assert.match(migration, /check \(plan in \('free', 'pro'\)\)/);
});
