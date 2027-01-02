import test from "node:test";
import assert from "node:assert/strict";
import { createPaddleCheckoutOpener } from "../src/paddle-checkout.js";

test("initializes Paddle Live once and opens the prepared transaction", () => {
  const calls = [];
  let paddleEventCallback;
  const paddle = {
    Initialize: config => { paddleEventCallback = config.eventCallback; calls.push(["initialize", { token: config.token }]); },
    Checkout: { open: config => calls.push(["open", config]) },
    PricePreview: async () => ({})
  };
  const open = createPaddleCheckoutOpener();
  const events = [];
  open({ paddle, clientToken: "live_public_client_token", transactionId: "txn_01h04vsbhqc62t8hmd4z3b578c", customerEmail: "buyer@example.com", successUrl: "https://buy-smart-s6np.onrender.com/welcome", onEvent: event => events.push(["first", event.name]) });
  paddleEventCallback({ name: "checkout.closed" });
  open({ paddle, clientToken: "live_public_client_token", transactionId: "txn_01h04vsbhqc62t8hmd4z3b579d", customerEmail: "buyer@example.com", successUrl: "https://buy-smart-s6np.onrender.com/welcome", onEvent: event => events.push(["second", event.name]) });
  paddleEventCallback({ name: "checkout.completed" });
  assert.deepEqual(calls, [
    ["initialize", { token: "live_public_client_token" }],
    ["open", { transactionId: "txn_01h04vsbhqc62t8hmd4z3b578c", customer: { email: "buyer@example.com" }, settings: { displayMode: "overlay", variant: "one-page", successUrl: "https://buy-smart-s6np.onrender.com/welcome" } }],
    ["open", { transactionId: "txn_01h04vsbhqc62t8hmd4z3b579d", customer: { email: "buyer@example.com" }, settings: { displayMode: "overlay", variant: "one-page", successUrl: "https://buy-smart-s6np.onrender.com/welcome" } }]
  ]);
  assert.deepEqual(events, [["first", "checkout.closed"], ["second", "checkout.completed"]]);
});

test("refuses to open checkout without a loaded Paddle.js instance", () => {
  const open = createPaddleCheckoutOpener();
  assert.throws(() => open({
    paddle: undefined,
    clientToken: "live_public_client_token",
    transactionId: "txn_01h04vsbhqc62t8hmd4z3b578c", customerEmail: "buyer@example.com", successUrl: "https://buy-smart-s6np.onrender.com/welcome"
  }), /Paddle.js has not loaded/);
});

test("refuses sandbox or missing client-side tokens in the live-only integration", () => {
  const open = createPaddleCheckoutOpener();
  const paddle = { Initialize() {}, Checkout: { open() {} }, PricePreview() {} };
  assert.throws(() => open({ paddle, clientToken: "test_sandbox_token", transactionId: "txn_01h04vsbhqc62t8hmd4z3b578c", customerEmail: "buyer@example.com", successUrl: "https://buy-smart-s6np.onrender.com/welcome" }), /Live client-side token/);
  assert.throws(() => open({ paddle, clientToken: "", transactionId: "txn_01h04vsbhqc62t8hmd4z3b579d", customerEmail: "buyer@example.com", successUrl: "https://buy-smart-s6np.onrender.com/welcome" }), /Live client-side token/);
});

test("rejects malformed transaction references before opening checkout", () => {
  const open = createPaddleCheckoutOpener();
  const paddle = { Initialize() {}, Checkout: { open() {} } };
  assert.throws(() => open({ paddle, clientToken: "live_public_client_token", transactionId: "not-a-transaction", customerEmail: "buyer@example.com", successUrl: "https://buy-smart-s6np.onrender.com/welcome" }), /invalid transaction reference/);
});

test("rejects invalid customer emails and non-production success redirects", () => {
  const open = createPaddleCheckoutOpener();
  const paddle = { Initialize() {}, Checkout: { open() {} }, PricePreview() {} };
  const base = { paddle, clientToken: "live_public_client_token", transactionId: "txn_01h04vsbhqc62t8hmd4z3b578c" };
  assert.throws(() => open({ ...base, customerEmail: "not-an-email", successUrl: "https://buy-smart-s6np.onrender.com/welcome" }), /customer email/);
  assert.throws(() => open({ ...base, customerEmail: "buyer@example.com", successUrl: "https://example.com/welcome" }), /success URL/);
});
