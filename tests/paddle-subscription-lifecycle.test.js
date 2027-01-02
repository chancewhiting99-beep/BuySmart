import test from "node:test";
import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import { readFileSync } from "node:fs";
import vm from "node:vm";
import { verifyPaddleSignature } from "../supabase/functions/_shared/paddle-webhook-signature.js";
import { classifyPaddleAdjustment, isPaddleAdjustmentEvent } from "../supabase/functions/_shared/paddle-adjustment.js";

const secret = "test-webhook-secret";
const userId = "11111111-1111-4111-8111-111111111111";
const customer = "ctm_01hv6y1jedq4p1n0yqn5ba3ky4";
const subscription = "sub_01hvccbx32q2gb40sqx7n42430";
const occurredAt = "2027-01-01T10:00:00.000Z";
const periodEnd = "2027-02-01T10:00:00.000Z";

function setup(options = {}) {
  const calls = [];
  let handler;
  const env = {
    PADDLE_WEBHOOK_SECRET: secret,
    PADDLE_PRICE_PRO: "pri_gggggggggggggggggggggggggg",
    PADDLE_PRICE_STARTER_MONTH: "pri_aaaaaaaaaaaaaaaaaaaaaaaaaa",
    PADDLE_PRICE_STARTER_YEAR: "pri_bbbbbbbbbbbbbbbbbbbbbbbbbb",
    PADDLE_PRICE_PRO_MONTH: "pri_cccccccccccccccccccccccccc",
    PADDLE_PRICE_PRO_YEAR: "pri_dddddddddddddddddddddddddd",
    PADDLE_PRICE_ADVANCED_MONTH: "pri_eeeeeeeeeeeeeeeeeeeeeeeeee",
    PADDLE_PRICE_ADVANCED_YEAR: "pri_ffffffffffffffffffffffffff",
    SUPABASE_URL: "https://supabase.test",
    SUPABASE_SERVICE_ROLE_KEY: "test-service-role",
  };
  async function mockFetch(url, init = {}) {
    calls.push({ url, method: init.method, body: JSON.parse(init.body) });
    if (!url.endsWith("/rpc/sync_billing_from_paddle")) throw new Error("Unexpected request: " + url);
    if (options.fail) return new Response("failed", { status: 500 });
    return new Response(JSON.stringify(options.result ?? true), { status: 200 });
  }
  // Run the actual webhook handler under Node 22 and later without network access.
  const source = readFileSync(new URL("../supabase/functions/paddle-webhook/index.ts", import.meta.url), "utf8")
    .replace(/^import .*\n/gm, "")
    .replace(/\b(req|event|item|supabaseUrl|serviceRoleKey): (Request|any|string)\b/g, "$1");
  vm.runInNewContext(source, {
    Deno: { serve: (fn) => { handler = fn; }, env: { get: (name) => env[name] } },
    Response, TextEncoder, URL, console, fetch: mockFetch,
    verifyPaddleSignature, classifyPaddleAdjustment, isPaddleAdjustmentEvent,
  });

  async function send(eventType, status, overrides = {}, validSignature = true, priceId = "pri_cccccccccccccccccccccccccc") {
    const event = {
      event_id: "evt_" + eventType,
      event_type: eventType,
      occurred_at: occurredAt,
      data: {
        id: subscription,
        created_at: "2026-12-15T00:00:00.000Z",
        customer_id: customer,
        custom_data: { user_id: userId },
        status,
        items: [{ price: { id: priceId }, quantity: 1 }],
        current_billing_period: status === "canceled" ? null : { ends_at: periodEnd },
        ...overrides,
      },
    };
    const raw = JSON.stringify(event);
    const ts = String(Math.floor(Date.now() / 1000));
    const h1 = createHmac("sha256", validSignature ? secret : "wrong").update(ts + ":" + raw).digest("hex");
    return handler(new Request("https://webhook.test", {
      method: "POST", headers: { "Paddle-Signature": "ts=" + ts + ";h1=" + h1 }, body: raw,
    }));
  }
  return { send, calls };
}

const lifecycle = [
  ["subscription.created", "active"],
  ["subscription.updated", "active"],
  ["subscription.updated", "canceled"],
  ["subscription.canceled", "canceled"],
  ["subscription.past_due", "past_due"],
  ["subscription.paused", "paused"],
];

for (const [eventType, status] of lifecycle) {
  test(eventType + " (" + status + ") forwards the subscription to the billing sync RPC", async () => {
    const h = setup();
    const response = await h.send(eventType, status);
    assert.equal(response.status, 200);
    assert.equal(await response.text(), "ok");
    assert.equal(h.calls.length, 1);
    assert.equal(h.calls[0].url, "https://supabase.test/rest/v1/rpc/sync_billing_from_paddle");
    assert.equal(h.calls[0].method, "POST");
    assert.deepEqual(h.calls[0].body, {
      p_event_id: "evt_" + eventType,
      p_event_type: eventType,
      p_occurred_at: occurredAt,
      p_user_id: userId,
      p_customer_id: customer,
      p_subscription_id: subscription,
      p_price_id: "pri_cccccccccccccccccccccccccc",
      p_plan: "pro",
      p_status: status,
      p_period_end: status === "canceled" ? null : periodEnd,
    });
  });
}


test("the new single Pro checkout price maps to the Pro entitlement", async () => {
  const h = setup();
  const response = await h.send("subscription.updated", "active", {}, true, "pri_gggggggggggggggggggggggggg");
  assert.equal(response.status, 200);
  assert.equal(h.calls[0].body.p_plan, "pro");
  assert.equal(h.calls[0].body.p_price_id, "pri_gggggggggggggggggggggggggg");
});

test("existing legacy subscriptions are grandfathered into their stored plans", async () => {
  for (const [plan, priceId] of [
    ["starter", "pri_aaaaaaaaaaaaaaaaaaaaaaaaaa"],
    ["pro", "pri_cccccccccccccccccccccccccc"],
    ["advanced", "pri_eeeeeeeeeeeeeeeeeeeeeeeeee"],
  ]) {
    const h = setup();
    const response = await h.send("subscription.updated", "active", {}, true, priceId);
    assert.equal(response.status, 200);
    assert.equal(h.calls[0].body.p_plan, plan);
    assert.equal(h.calls[0].body.p_price_id, priceId);
  }
  const unknown = setup();
  const response = await unknown.send("subscription.updated", "active", {}, true, "pri_other");
  assert.equal(await response.text(), "Ignored");
  assert.equal(unknown.calls.length, 0);
});

test("scheduled cancellation is forwarded as the active subscription update", async () => {
  const h = setup();
  const response = await h.send("subscription.updated", "active", {
    scheduled_change: { action: "cancel", effective_at: periodEnd },
  });
  assert.equal(response.status, 200);
  assert.equal(h.calls[0].body.p_status, "active");
  assert.equal(h.calls[0].body.p_period_end, periodEnd);
});

test("new lifecycle events retain signature, product, and payload validation", async () => {
  for (const [eventType, status] of lifecycle.slice(3)) {
    const h = setup();
    assert.equal((await h.send(eventType, status, {}, false)).status, 400);
    const unrelated = await h.send(eventType, status, {
      items: [{ price: { id: "pri_other" }, quantity: 1 }],
    });
    assert.equal(await unrelated.text(), "Ignored");
    assert.equal((await h.send(eventType, status, { custom_data: null })).status, 400);
    assert.equal((await h.send(eventType, "unknown")).status, 400);
    assert.equal(h.calls.length, 0);
  }
});

test("new subscriptions using retired tier prices after the cutover are ignored", async () => {
  for (const priceId of ["pri_aaaaaaaaaaaaaaaaaaaaaaaaaa", "pri_eeeeeeeeeeeeeeeeeeeeeeeeee"]) {
    const h = setup();
    const response = await h.send("subscription.created", "active", { created_at: "2027-01-02T00:00:00.000Z" }, true, priceId);
    assert.equal(await response.text(), "Ignored");
    assert.equal(h.calls.length, 0);
  }
});

test("a supported price combined with any second price is not provisioned", async () => {
  const h = setup();
  const mixed = await h.send("subscription.created", "active", {
    items: [
      { price: { id: "pri_gggggggggggggggggggggggggg" }, quantity: 1 },
      { price: { id: "pri_unconfigured_addon" }, quantity: 1 },
    ],
  });
  assert.equal(mixed.status, 200);
  assert.equal(await mixed.text(), "Unsupported BUY SMART subscription item composition");
  assert.equal(h.calls.length, 0);

  const twoTiers = await h.send("subscription.created", "active", {
    items: [
      { price: { id: "pri_cccccccccccccccccccccccccc" }, quantity: 1 },
      { price: { id: "pri_eeeeeeeeeeeeeeeeeeeeeeeeee" }, quantity: 1 },
    ],
  });
  assert.equal(twoTiers.status, 200);
  assert.equal(await twoTiers.text(), "Unsupported BUY SMART subscription item composition");
  assert.equal(h.calls.length, 0);
});

test("unsupported subscription events remain ignored", async () => {
  const h = setup();
  for (const eventType of ["subscription.activated", "subscription.resumed"]) {
    const response = await h.send(eventType, "active");
    assert.equal(response.status, 200);
    assert.equal(await response.text(), "Ignored");
  }
  const transaction = await h.send("transaction.completed", "active");
  assert.equal(transaction.status, 200);
  assert.equal(await transaction.text(), "Acknowledged; subscription event controls access");
  assert.equal(h.calls.length, 0);
});

test("lifecycle synchronization failures return 500 so Paddle retries", async () => {
  for (const [eventType, status] of lifecycle.slice(3)) {
    const failed = setup({ fail: true });
    assert.equal((await failed.send(eventType, status)).status, 500);
    const duplicate = setup({ result: false });
    assert.equal((await duplicate.send(eventType, status)).status, 200);
  }
});


test("legacy three-tier price IDs are accepted only for existing webhooks, never for new checkout", () => {
  const migration = readFileSync(new URL("../supabase/migrations/20270102030000_paddle_three_tier_plans.sql", import.meta.url), "utf8");
  const webhook = readFileSync(new URL("../supabase/functions/paddle-webhook/index.ts", import.meta.url), "utf8");
  const checkout = readFileSync(new URL("../supabase/functions/paddle-checkout/index.ts", import.meta.url), "utf8");
  assert.ok(migration.includes("p_plan not in ('starter', 'pro', 'advanced')"));
  assert.match(webhook, /PADDLE_PRICE_PRO/);
  assert.match(checkout, /PADDLE_PRICE_PRO/);
  assert.match(webhook, /PADDLE_PRICE_STARTER_MONTH|PADDLE_PRICE_ADVANCED_MONTH/);
  assert.doesNotMatch(checkout, /PADDLE_PRICE_STARTER|PADDLE_PRICE_ADVANCED|PADDLE_PRICE_PRO_YEAR/);
});

test("lifecycle migration preserves the existing sync, ordering, and permission rules", () => {
  const read = (name) => readFileSync(new URL("../supabase/migrations/" + name, import.meta.url), "utf8");
  const original = read("20270101160000_paddle_live_billing.sql");
  const updated = read("20270102000000_paddle_subscription_lifecycle_events.sql");
  const extract = (sql) => {
    const start = sql.indexOf("create or replace function public.sync_billing_from_paddle(");
    const grant = sql.indexOf("grant execute on function public.sync_billing_from_paddle", start);
    assert.ok(start >= 0 && grant > start);
    return sql.slice(start, sql.indexOf(";", grant) + 1);
  };
  const types = (sql) => {
    const list = sql.match(/p_event_type not in \(([\s\S]*?)\)/);
    assert.ok(list);
    return [...list[1].matchAll(/'([^']+)'/g)].map(match => match[1]);
  };
  assert.deepEqual(types(updated), [
    "subscription.created", "subscription.updated", "subscription.canceled",
    "subscription.past_due", "subscription.paused",
  ]);
  const normalize = (sql) => extract(sql).replace(/p_event_type not in \([\s\S]*?\)/, "p_event_type not in (...)");
  assert.equal(normalize(updated), normalize(original));
});
