import test from "node:test";
import assert from "node:assert/strict";
import { createCheckoutTransaction, LAUNCH_DISCOUNT_ID } from "../supabase/functions/_shared/launch-discount.js";
import { LAUNCH_EXPIRES_AT, firstMonthPrices, launchOfferActive } from "../src/launch-offer.js";

const before = LAUNCH_EXPIRES_AT - 1000;
const active = { id: LAUNCH_DISCOUNT_ID, status: "active", enabled_for_checkout: true, type: "percentage", amount: "50", usage_limit: 50, times_used: 0, expires_at: "2027-01-15T23:59:00Z" };

async function run({ interval = "month", discount = active, reject = false, lookupFails = false, now = before } = {}) {
  const posts = [];
  const fetchImpl = async (url, options = {}) => {
    if (String(url).includes("/discounts/")) {
      if (lookupFails) throw new Error("lookup unavailable");
      return Response.json({ data: discount });
    }
    const body = JSON.parse(options.body);
    posts.push(body);
    if (reject && body.discount_id) return Response.json({ error: { code: "transaction_discount_invalid" } }, { status: 400 });
    return Response.json({ data: { id: "txn_test", discount_id: body.discount_id ?? null } });
  };
  const result = await createCheckoutTransaction({ paddleKey: "test", interval, transaction: { items: [] }, fetchImpl, now });
  return { result, posts };
}

for (const plan of ["starter", "pro", "advanced"]) {
  test("applies launch discount to " + plan + " monthly checkout", async () => {
    const { result, posts } = await run();
    assert.equal(posts.length, 1);
    assert.equal(posts[0].discount_id, LAUNCH_DISCOUNT_ID);
    assert.equal(result.discountApplied, true);
  });
}

test("does not automatically apply discount to yearly checkout", async () => {
  const { result, posts } = await run({ interval: "year" });
  assert.equal(posts.length, 1);
  assert.equal(posts[0].discount_id, undefined);
  assert.equal(result.discountApplied, false);
});

for (const [name, options] of [
  ["expired", { now: LAUNCH_EXPIRES_AT }],
  ["exhausted", { discount: { ...active, times_used: 50 } }],
  ["archived", { discount: { ...active, status: "archived" } }],
]) {
  test("opens regular checkout when discount is " + name, async () => {
    const { result, posts } = await run(options);
    assert.equal(posts.length, 1);
    assert.equal(posts[0].discount_id, undefined);
    assert.equal(result.response.ok, true);
    assert.equal(result.offerUnavailable, true);
  });
}

test("retries at regular price if Paddle rejects the discount", async () => {
  for (const lookupFails of [false, true]) {
    const { result, posts } = await run({ reject: true, lookupFails });
    assert.equal(posts.length, 2);
    assert.equal(posts[0].discount_id, LAUNCH_DISCOUNT_ID);
    assert.equal(posts[1].discount_id, undefined);
    assert.equal(result.response.ok, true);
    assert.equal(result.discountApplied, false);
    assert.equal(result.offerUnavailable, true);
  }
});

test("does not duplicate transactions after a server error", async () => {
  let posts = 0;
  const result = await createCheckoutTransaction({
    paddleKey: "test", interval: "month", transaction: {}, now: before,
    fetchImpl: async (url) => {
      if (String(url).includes("/discounts/")) return Response.json({ data: active });
      posts++;
      return Response.json({ error: "unavailable" }, { status: 500 });
    }
  });
  assert.equal(posts, 1);
  assert.equal(result.response.status, 500);
});

test("pricing shows first-month prices and hides offer at expiration", () => {
  assert.deepEqual(firstMonthPrices(null, "starter"), { first: "$4.50", regular: "$9.00" });
  assert.deepEqual(firstMonthPrices({ totals: { subtotal: "1900" } }, "pro", "USD"), { first: "$9.50", regular: "$19.00" });
  assert.deepEqual(firstMonthPrices(null, "advanced"), { first: "$19.50", regular: "$39.00" });
  assert.deepEqual(firstMonthPrices({ totals: { subtotal: "2000" } }, "pro", "EUR"), { first: "€10.00", regular: "€20.00" });
  assert.equal(launchOfferActive(null, before), true);
  assert.equal(launchOfferActive(true, LAUNCH_EXPIRES_AT), false);
  assert.equal(launchOfferActive(false, before), false);
});

test("pricing page renders promotional price markup on plan cards", async () => {
  const { readFileSync } = await import("node:fs");
  const source = readFileSync(new URL("../src/pricing.js", import.meta.url), "utf8");
  const render = source.slice(source.indexOf("function render()"), source.indexOf("async function loadConfiguration()"));
  assert.ok(render.includes("priceMarkup(tier, preview)"));
});
