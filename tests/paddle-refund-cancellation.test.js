import test from "node:test";
import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import { readFileSync } from "node:fs";
import vm from "node:vm";
import { classifyPaddleAdjustment, isPaddleAdjustmentEvent } from "../supabase/functions/_shared/paddle-adjustment.js";
import { verifyPaddleSignature } from "../supabase/functions/_shared/paddle-webhook-signature.js";
import { cancelSubscriptionAfterRefund, shouldCancelAfterRefund } from "../supabase/functions/_shared/paddle-refund-cancellation.js";
import { adjustmentTransactionId, classifyAdjustmentTransaction } from "../supabase/functions/_shared/paddle-adjustment-scope.js";

const customer = "ctm_01hv6y1jedq4p1n0yqn5ba3ky4";
const subscription = "sub_01hvccbx32q2gb40sqx7n42430";
const secret = "test-webhook-secret";
const json = (body, status = 200) => new Response(JSON.stringify(body), {
  status, headers: { "Content-Type": "application/json" },
});

function setup(options = {}) {
  const calls = [];
  const errors = [];
  const records = new Map();
  let handler;
  const env = {
    PADDLE_WEBHOOK_SECRET: secret,
    PADDLE_PRICE_STARTER_MONTH: "pri_aaaaaaaaaaaaaaaaaaaaaaaaaa",
    PADDLE_PRICE_STARTER_YEAR: "pri_bbbbbbbbbbbbbbbbbbbbbbbbbb",
    PADDLE_PRICE_PRO_MONTH: "pri_cccccccccccccccccccccccccc",
    PADDLE_PRICE_PRO_YEAR: "pri_dddddddddddddddddddddddddd",
    PADDLE_PRICE_ADVANCED_MONTH: "pri_eeeeeeeeeeeeeeeeeeeeeeeeee",
    PADDLE_PRICE_ADVANCED_YEAR: "pri_ffffffffffffffffffffffffff",
    PADDLE_API_KEY: "apiKey" in options ? options.apiKey : "test-api-key",
    SUPABASE_URL: "https://supabase.test",
    SUPABASE_SERVICE_ROLE_KEY: "test-service-role",
  };
  const state = { cancelResponse: options.cancelResponse ?? (() => json({ data: { id: subscription, status: "canceled" } })) };

  async function mockFetch(url, init = {}) {
    const body = init.body ? JSON.parse(init.body) : undefined;
    calls.push({ url, method: init.method, headers: init.headers, body });
    if (url.endsWith("/rpc/apply_paddle_adjustment")) {
      if (options.adjustmentFails) return new Response("failed", { status: 500 });
      return json(true);
    }
    if (url.endsWith("/rpc/begin_paddle_refund_cancellation")) {
      if (options.beginFails) return new Response("failed", { status: 500 });
      if (options.notSuspended) return json("not_suspended");
      const previous = records.get(body.p_subscription_id);
      if (options.localCanceled || previous?.p_status === "canceled" || previous?.p_status === "already_canceled") {
        return json("already_canceled");
      }
      records.set(body.p_subscription_id, { ...body, p_status: "pending" });
      return json("cancel");
    }
    if (url.endsWith("/rpc/record_paddle_refund_cancellation")) {
      if (options.recordFails) throw new Error("database unavailable");
      records.set(body.p_subscription_id, body);
      return new Response(null, { status: 204 });
    }
    if (url.endsWith("/cancel")) return state.cancelResponse();
    if (url.includes("/transactions/")) {
      calls.push({ url, method: init.method, transactionLookup: true });
      if (options.transactionLookup) return options.transactionLookup(url);
      return json({ data: { id: url.split("/").pop(), subscription_id: subscription, items: [{ price: { id: "pri_cccccccccccccccccccccccccc" }, quantity: 1 }] } });
    }
    throw new Error("Unexpected request: " + url);
  }

  // Run the actual webhook handler under Node 22 and later without network access.
  const source = readFileSync(new URL("../supabase/functions/paddle-webhook/index.ts", import.meta.url), "utf8")
    .replace(/^import .*\n/gm, "")
    .replace(/\b(req|event|item|supabaseUrl|serviceRoleKey|priceToPlan): (Request|any|string)\b/g, "$1");
  const logger = {
    error: (...args) => errors.push(args),
    warn: (...args) => errors.push(args),
  };
  vm.runInNewContext(source, {
    Deno: { serve: (fn) => { handler = fn; }, env: { get: (name) => env[name] } },
    Response, TextEncoder, URL, AbortSignal, console: logger, fetch: mockFetch,
    verifyPaddleSignature, classifyPaddleAdjustment, isPaddleAdjustmentEvent,
    shouldCancelAfterRefund, adjustmentTransactionId, classifyAdjustmentTransaction,
    cancelSubscriptionAfterRefund: (args) => cancelSubscriptionAfterRefund({ ...args, fetchImpl: mockFetch, logger }),
  });

  async function send(overrides = {}, eventType = "adjustment.created", validSignature = true) {
    const event = {
      event_id: "evt_01hvgf2skkg8dsk5dczemw2bx1",
      event_type: eventType,
      occurred_at: new Date().toISOString(),
      data: {
        id: "adj_01hvgf2s84dr6reszzg29zbvcm",
        action: "refund", type: "full", status: "approved",
        customer_id: customer, subscription_id: subscription,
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
  return { send, calls, errors, records, state, cancels: () => calls.filter(c => c.url.endsWith("/cancel")) };
}

for (const eventType of ["adjustment.created", "adjustment.updated"]) {
  test(eventType + " cancels the subscription immediately after an approved full refund", async () => {
    const h = setup();
    const response = await h.send({}, eventType);
    assert.equal(response.status, 200);
    assert.equal(h.cancels().length, 1);
    const call = h.cancels()[0];
    assert.equal(call.url, "https://api.paddle.com/subscriptions/" + subscription + "/cancel");
    assert.equal(call.method, "POST");
    assert.equal(call.headers.Authorization, "Bearer test-api-key");
    assert.equal(call.headers["Paddle-Version"], "1");
    assert.deepEqual(call.body, { effective_from: "immediately" });
    assert.ok(h.calls[0].url.endsWith("/rpc/apply_paddle_adjustment"));
    assert.equal(h.records.get(subscription).p_status, "canceled");
    assert.equal(h.errors.length, 0);
  });
}

test("partial, pending, rejected and reversed refunds and chargebacks do not cancel subscriptions", async () => {
  const cases = [
    { type: "partial" }, { type: null },
    { status: "pending_approval" }, { status: "rejected" }, { status: "reversed" },
    { action: "chargeback" }, { action: "chargeback_warning" },
    { action: "credit" }, { action: "credit_reverse" },
    { action: "chargeback_reverse" }, { action: "chargeback_warning_reverse" },
    { subscription_id: null },
  ];
  for (const eventType of ["adjustment.created", "adjustment.updated"]) {
    for (const data of cases) {
      const h = setup();
      assert.equal((await h.send(data, eventType)).status, 200);
      assert.equal(h.cancels().length, 0, JSON.stringify(data));
      assert.equal(h.calls.length, 1, "only the existing adjustment RPC runs");
    }
  }
});

test("duplicate refund deliveries skip an already canceled subscription", async () => {
  const h = setup();
  assert.equal((await h.send()).status, 200);
  assert.equal((await h.send()).status, 200);
  assert.equal((await h.send({}, "adjustment.updated")).status, 200);
  assert.equal(h.cancels().length, 1);

  const local = setup({ localCanceled: true });
  assert.equal((await local.send()).status, 200);
  assert.equal(local.cancels().length, 0);
});

test("Paddle 4xx meaning the subscription is already canceled is treated as success", async () => {
  for (const [status, error] of [
    [400, { code: "subscription_is_canceled_action_invalid", detail: "Action can't be performed on canceled subscription." }],
    [409, { code: "conflict", detail: "Subscription is already canceled." }],
  ]) {
    const h = setup({ cancelResponse: () => json({ error }, status) });
    assert.equal((await h.send()).status, 200);
    assert.equal(h.records.get(subscription).p_status, "already_canceled");
    assert.equal(h.errors.length, 0);
  }
});

test("cancellation failures are logged and recorded, and the webhook returns 200", async () => {
  const failures = [
    [() => json({ error: { code: "forbidden" } }, 403), "paddle_error_forbidden", 403],
    [() => json({ error: { code: "bad_request" } }, 400), "paddle_error_bad_request", 400],
    [() => new Response("unavailable", { status: 503 }), "paddle_http_503", 503],
    [() => json({ error: { code: "subscription_is_canceled_action_invalid" } }, 500), "paddle_error_subscription_is_canceled_action_invalid", 500],
    [() => { throw new Error("network down"); }, "paddle_request_failed", null],
    [() => { throw Object.assign(new Error("timeout"), { name: "TimeoutError" }); }, "paddle_timeout", null],
    [() => json({ data: { id: subscription, status: "active" } }), "unexpected_paddle_response", 200],
  ];
  for (const [cancelResponse, error, httpStatus] of failures) {
    const h = setup({ cancelResponse });
    assert.equal((await h.send()).status, 200, error);
    const record = h.records.get(subscription);
    assert.equal(record.p_status, "failed", error);
    assert.equal(record.p_error, error);
    assert.equal(record.p_http_status, httpStatus);
    assert.ok(h.errors.length > 0);
    assert.ok(!JSON.stringify(h.errors).includes("test-api-key"));
  }
});

test("a later duplicate or updated refund event retries a recorded cancellation failure", async () => {
  const h = setup({ cancelResponse: () => new Response("unavailable", { status: 503 }) });
  assert.equal((await h.send()).status, 200);
  assert.equal(h.records.get(subscription).p_status, "failed");
  h.state.cancelResponse = () => json({ data: { id: subscription, status: "canceled" } });
  assert.equal((await h.send({}, "adjustment.updated")).status, 200);
  assert.equal(h.cancels().length, 2);
  assert.equal(h.records.get(subscription).p_status, "canceled");
});

test("missing API key is recorded as a cancellation failure", async () => {
  const h = setup({ apiKey: undefined });
  assert.equal((await h.send()).status, 200);
  assert.equal(h.cancels().length, 0);
  assert.equal(h.records.get(subscription).p_error, "missing_PADDLE_API_KEY");
  assert.ok(h.errors.length > 0);
});

test("cancellation database outages do not break webhook processing", async () => {
  const h = setup({ beginFails: true, recordFails: true });
  assert.equal((await h.send()).status, 200);
  assert.equal(h.cancels().length, 1);
  assert.equal(h.errors.length, 2);
});

test("unverified events, failed access updates and unsuspended accounts never cancel", async () => {
  const invalid = setup();
  assert.equal((await invalid.send({}, "adjustment.created", false)).status, 400);
  assert.equal(invalid.calls.length, 0);

  const failed = setup({ adjustmentFails: true });
  assert.equal((await failed.send()).status, 500);
  assert.equal(failed.cancels().length, 0);

  const active = setup({ notSuspended: true });
  assert.equal((await active.send()).status, 200);
  assert.equal(active.cancels().length, 0);
  assert.equal(active.records.get(subscription).p_status, "failed");
});

test("refund cancellation storage is private and accessible only through service-role RPCs", () => {
  const sql = readFileSync(new URL("../supabase/migrations/20270101190000_paddle_refund_cancellations.sql", import.meta.url), "utf8");
  assert.match(sql, /alter table private\.paddle_refund_cancellations enable row level security/);
  assert.match(sql, /revoke all on table private\.paddle_refund_cancellations from public, anon, authenticated, service_role/);
  assert.equal((sql.match(/from public, anon, authenticated;/g) ?? []).length, 2);
  assert.equal((sql.match(/to service_role;/g) ?? []).length, 2);
});

const templatePrices = [
  "pri_01mba9dreq2pab693xnrw85vpy", "pri_01mba9f9hbe0x61dvgdepny8en",
  "pri_01mba9fwdk1q38dfcktk0hzqy4", "pri_01mba9gd8k3f0fhd896n87hq6m",
];
const templateTxn = "txn_01hvcc93znj3mpqt1tenkjb04y";

for (const priceId of templatePrices) {
  test("a full refund of one-time template price " + priceId + " is ignored and never touches BUY SMART billing", async () => {
    const h = setup({ transactionLookup: () => json({ data: { id: templateTxn, subscription_id: null, items: [{ price: { id: priceId }, quantity: 1 }] } }) });
    for (const eventType of ["adjustment.created", "adjustment.updated"]) {
      const response = await h.send({ transaction_id: templateTxn, subscription_id: null }, eventType);
      assert.equal(response.status, 200);
      assert.match(await response.text(), /Ignored; adjustment is not for a BUY SMART plan/);
    }
    assert.equal(h.calls.filter(c => c.url.includes("/rpc/")).length, 0);
    assert.equal(h.cancels().length, 0);
  });
}

test("a full refund of a BUY SMART plan transaction is still applied and cancels the subscription", async () => {
  const h = setup();
  const response = await h.send({ transaction_id: templateTxn });
  assert.equal(response.status, 200);
  assert.ok(h.calls.some(c => c.transactionLookup));
  assert.ok(h.calls.some(c => c.url.endsWith("/rpc/apply_paddle_adjustment")));
  assert.equal(h.cancels().length, 1);
});

test("a failed transaction lookup returns 500 so Paddle retries a genuine refund", async () => {
  const h = setup({ transactionLookup: () => new Response("unavailable", { status: 503 }) });
  const response = await h.send({ transaction_id: templateTxn });
  assert.equal(response.status, 500);
  assert.equal(h.calls.filter(c => c.url.includes("/rpc/")).length, 0);
});

test("transaction.completed for a one-time template price is acknowledged without billing changes", async () => {
  const h = setup();
  const response = await h.send({ id: templateTxn, subscription_id: null, items: [{ price: { id: templatePrices[0] }, quantity: 1 }] }, "transaction.completed");
  assert.equal(response.status, 200);
  assert.equal(h.calls.length, 0);
});
