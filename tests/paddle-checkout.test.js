import test from "node:test";
import assert from "node:assert/strict";
import { createPaddleCheckoutOpener } from "../src/paddle-checkout.js";

test("initializes Paddle Live once and opens the prepared transaction", () => {
  const calls = [];
  const paddle = {
    Initialize: config => calls.push(["initialize", config]),
    Checkout: { open: config => calls.push(["open", config]) }
  };
  const open = createPaddleCheckoutOpener();
  open({ paddle, clientToken: "live_public_client_token", transactionId: "txn_01abc123" });
  open({ paddle, clientToken: "live_public_client_token", transactionId: "txn_01abc456" });
  assert.deepEqual(calls, [
    ["initialize", { token: "live_public_client_token" }],
    ["open", { transactionId: "txn_01abc123" }],
    ["open", { transactionId: "txn_01abc456" }]
  ]);
});

test("refuses to open checkout without a loaded Paddle.js instance", () => {
  const open = createPaddleCheckoutOpener();
  assert.throws(() => open({
    paddle: undefined,
    clientToken: "live_public_client_token",
    transactionId: "txn_01abc123"
  }), /Paddle.js has not loaded/);
});

test("refuses sandbox or missing client-side tokens in the live-only integration", () => {
  const open = createPaddleCheckoutOpener();
  const paddle = { Initialize() {}, Checkout: { open() {} } };
  assert.throws(() => open({ paddle, clientToken: "test_sandbox_token", transactionId: "txn_01abc123" }), /Live client-side token/);
  assert.throws(() => open({ paddle, clientToken: "", transactionId: "txn_01abc123" }), /Live client-side token/);
});

test("rejects malformed transaction references before opening checkout", () => {
  const open = createPaddleCheckoutOpener();
  const paddle = { Initialize() {}, Checkout: { open() {} } };
  assert.throws(() => open({ paddle, clientToken: "live_public_client_token", transactionId: "not-a-transaction" }), /invalid transaction reference/);
});
