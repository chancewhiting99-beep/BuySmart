import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const pricing = readFileSync(new URL("../src/pricing.js", import.meta.url), "utf8");
const checkout = readFileSync(new URL("../supabase/functions/paddle-checkout/index.ts", import.meta.url), "utf8");
const config = readFileSync(new URL("../supabase/functions/paddle-pricing-config/index.ts", import.meta.url), "utf8");
const webhook = readFileSync(new URL("../supabase/functions/paddle-webhook/index.ts", import.meta.url), "utf8");
const migration = readFileSync(new URL("../supabase/migrations/20270102030000_paddle_three_tier_plans.sql", import.meta.url), "utf8");

test("pricing page previews all six monthly and annual Paddle price IDs", () => {
  for (const name of ["PADDLE_PRICE_STARTER_MONTH", "PADDLE_PRICE_STARTER_YEAR", "PADDLE_PRICE_PRO_MONTH", "PADDLE_PRICE_PRO_YEAR", "PADDLE_PRICE_ADVANCED_MONTH", "PADDLE_PRICE_ADVANCED_YEAR"]) {
    assert.ok(config.includes(name), name);
  }
  assert.match(pricing, /PricePreview/);
  assert.match(pricing, /\.map\(priceId => \(\{ priceId, quantity: 1 \}\)\)/);
  assert.match(pricing, /const request = \{ items \}/);
  assert.match(pricing, /formattedTotals\?\.subtotal/);
  assert.match(pricing, /if \(countryCode\) request\.address/);
});

test("server checkout verifies plan, interval, recurring amount and currency before creating a transaction", () => {
  for (const name of ["PADDLE_PRICE_STARTER_MONTH", "PADDLE_PRICE_STARTER_YEAR", "PADDLE_PRICE_PRO_MONTH", "PADDLE_PRICE_PRO_YEAR", "PADDLE_PRICE_ADVANCED_MONTH", "PADDLE_PRICE_ADVANCED_YEAR"]) {
    assert.ok(checkout.includes(name), name);
  }
  assert.match(checkout, /api\.paddle\.com\/prices/);
  assert.match(checkout, /price\.status !== "active"/);
  assert.match(checkout, /price\.unit_price\?\.currency_code !== "USD"/);
  assert.match(checkout, /custom_data: buildCheckoutCustomData\(\{ user_id: user\.id, plan, interval, product: "BUY SMART" \}/);
});

test("signed webhook maps all tier price IDs and handles subscription cancellation", () => {
  assert.match(webhook, /priceToPlan\.get\(eventPriceId\)/);
  assert.match(webhook, /p_plan: plan/);
  assert.match(webhook, /subscription\.canceled/);
  assert.match(webhook, /subscription\.past_due/);
  assert.match(webhook, /subscription\.paused/);
  assert.match(webhook, /customer\.created/);
  assert.match(webhook, /customer\.updated/);
  assert.match(webhook, /transaction\.completed/);
  assert.match(migration, /p_plan not in \('starter', 'pro', 'advanced'\)/);
  assert.match(migration, /when 'starter' then 5/);
  assert.match(migration, /when 'pro' then 25/);
  assert.match(migration, /else 100/);
});
