import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const pricing = readFileSync(new URL("../src/pricing.js", import.meta.url), "utf8");
const checkout = readFileSync(new URL("../supabase/functions/paddle-checkout/index.ts", import.meta.url), "utf8");
const config = readFileSync(new URL("../supabase/functions/paddle-pricing-config/index.ts", import.meta.url), "utf8");
const webhook = readFileSync(new URL("../supabase/functions/paddle-webhook/index.ts", import.meta.url), "utf8");
const generator = readFileSync(new URL("../supabase/functions/generate-growth-pack/index.ts", import.meta.url), "utf8");
const paid = readFileSync(new URL("../supabase/functions/_shared/paid-entitlement.js", import.meta.url), "utf8");

test("customer pricing offers one new Pro plan at USD $19 per month", () => {
  assert.match(pricing, /Pro/);
  assert.match(pricing, /\$19\.00/);
  assert.match(pricing, /checkout_enabled/);
  assert.match(pricing, /price_id/);
  assert.doesNotMatch(pricing, /Starter|Advanced|annual|yearly|Keepa|Amazon/);
});

test("new server checkout accepts only Pro and verifies the exact recurring Live price", () => {
  assert.match(checkout, /PADDLE_PRICE_PRO/);
  assert.match(checkout, /body\.plan !== "pro"/);
  assert.match(checkout, /PADDLE_BILLING_ENABLED/);
  assert.match(checkout, /PADDLE_PRO_LIVE_CHECKOUT_APPROVED/);
  assert.match(checkout, /const EXPECTED_AMOUNT = "1900"/);
  assert.match(checkout, /String\(price\.unit_price\?\.amount\) !== EXPECTED_AMOUNT/);
  assert.match(checkout, /price\.unit_price\?\.currency_code !== "USD"/);
  assert.match(checkout, /price\.billing_cycle\?\.interval !== "month"/);
  assert.doesNotMatch(checkout, /PADDLE_PRICE_STARTER|PADDLE_PRICE_ADVANCED|PADDLE_PRICE_PRO_YEAR/);
});

test("public pricing config exposes only the single Pro price and checkout gate", () => {
  assert.match(config, /PADDLE_PRICE_PRO/);
  assert.match(config, /checkout_enabled/);
  assert.match(config, /PADDLE_PRO_LIVE_CHECKOUT_APPROVED/);
  assert.doesNotMatch(config, /STARTER|ADVANCED|YEAR/);
});

test("webhook keeps legacy subscriptions mapped but no retired price can be purchased anew", () => {
  assert.match(webhook, /PADDLE_PRICE_PRO/);
  assert.match(webhook, /PADDLE_PRICE_STARTER_MONTH/);
  assert.match(webhook, /PADDLE_PRICE_ADVANCED_MONTH/);
  assert.match(webhook, /LEGACY_SUBSCRIPTION_CUTOFF/);
  assert.match(webhook, /subscription\.created_at/);
  assert.match(webhook, /p_plan: plan/);
  assert.match(checkout, /body\.plan !== "pro"/);
});

test("campaign generation gives Pro marketing access to active grandfathered subscriptions", () => {
  assert.match(generator, /hasActiveProEntitlement/);
  assert.match(generator, /active BUY SMART Pro subscription/);
  assert.doesNotMatch(generator, /consume_growth_pack_quota|monthly_limit_reached/);
  assert.match(paid, /\["starter", "pro", "advanced"\]/);
});
