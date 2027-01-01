import test from "node:test";
import assert from "node:assert/strict";
import { verifyPaddleSignature } from "../supabase/functions/_shared/paddle-webhook-signature.js";

const hex = bytes => [...new Uint8Array(bytes)].map(value => value.toString(16).padStart(2, "0")).join("");
async function sign(body, secret, timestamp) {
  const key = await crypto.subtle.importKey(
    "raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]
  );
  const digest = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(timestamp + ":" + body));
  return "ts=" + timestamp + ";h1=" + hex(digest);
}

test("accepts a valid Paddle HMAC signature over the exact raw request body", async () => {
  const body = '{"event_id":"evt_example","event_type":"subscription.updated"}';
  const secret = "pdl_ntfset_example";
  const timestamp = String(Math.floor(Date.now() / 1000));
  const header = await sign(body, secret, timestamp);
  assert.equal(await verifyPaddleSignature(body, header, secret), true);
});

test("rejects a body altered after signing", async () => {
  const body = '{"event_id":"evt_example"}';
  const secret = "pdl_ntfset_example";
  const timestamp = String(Math.floor(Date.now() / 1000));
  const header = await sign(body, secret, timestamp);
  assert.equal(await verifyPaddleSignature(body + " ", header, secret), false);
});

test("rejects signatures outside Paddle's five-second replay tolerance", async () => {
  const body = '{"event_id":"evt_example"}';
  const secret = "pdl_ntfset_example";
  const timestamp = String(Math.floor(Date.now() / 1000) - 6);
  const header = await sign(body, secret, timestamp);
  assert.equal(await verifyPaddleSignature(body, header, secret), false);
});

test("rejects malformed headers and missing secrets", async () => {
  assert.equal(await verifyPaddleSignature("{}", "not-a-signature", "secret"), false);
  const timestamp = String(Math.floor(Date.now() / 1000));
  const header = await sign("{}", "secret", timestamp);
  assert.equal(await verifyPaddleSignature("{}", header, ""), false);
});
