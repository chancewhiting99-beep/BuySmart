import test from "node:test";
import assert from "node:assert/strict";
import { createPaddleCheckoutOpener } from "../src/paddle-checkout.js";

test("initializes Paddle Live once and opens the prepared transaction", () => {
  const calls = [];
  let paddleEventCallback;
  const paddle = {
    Initialize: config => { paddleEventCallback = config.eventCallback; calls.push(["initialize", { token: config.token }]); },
    Checkout: { open: config => calls.push(["open", config]) }
  };
  const open = createPaddleCheckoutOpener();
  const events = [];
  open({ paddle, clientToken: "live_public_client_token", transactionId: "txn_01h04vsbhqc62t8hmd4z3b578c", onEvent: event => events.push(["first", event.name]) });
  paddleEventCallback({ name: "checkout.closed" });
  open({ paddle, clientToken: "live_public_client_token", transactionId: "txn_01h04vsbhqc62t8hmd4z3b579d", onEvent: event => events.push(["second", event.name]) });
  paddleEventCallback({ name: "checkout.completed" });
  assert.deepEqual(calls, [
    ["initialize", { token: "live_public_client_token" }],
    ["open", { transactionId: "txn_01h04vsbhqc62t8hmd4z3b578c" }],
    ["open", { transactionId: "txn_01h04vsbhqc62t8hmd4z3b579d" }]
  ]);
  assert.deepEqual(events, [["first", "checkout.closed"], ["second", "checkout.completed"]]);
});

test("refuses to open checkout without a loaded Paddle.js instance", () => {
  const open = createPaddleCheckoutOpener();
  assert.throws(() => open({
    paddle: undefined,
    clientToken: "live_public_client_token",
    transactionId: "txn_01h04vsbhqc62t8hmd4z3b578c"
  }), /Paddle.js has not loaded/);
});

test("refuses sandbox or missing client-side tokens in the live-only integration", () => {
  const open = createPaddleCheckoutOpener();
  const paddle = { Initialize() {}, Checkout: { open() {} } };
  assert.throws(() => open({ paddle, clientToken: "test_sandbox_token", transactionId: "txn_01h04vsbhqc62t8hmd4z3b578c" }), /Live client-side token/);
  assert.throws(() => open({ paddle, clientToken: "", transactionId: "txn_01h04vsbhqc62t8hmd4z3b579d" }), /Live client-side token/);
});

test("rejects malformed transaction references before opening checkout", () => {
  const open = createPaddleCheckoutOpener();
  const paddle = { Initialize() {}, Checkout: { open() {} } };
  assert.throws(() => open({ paddle, clientToken: "live_public_client_token", transactionId: "not-a-transaction" }), /invalid transaction reference/);
});
