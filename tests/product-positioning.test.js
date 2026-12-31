import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

test("static fallback describes the reseller profit workspace", async () => {
  const html = await readFile(new URL("../index.html", import.meta.url), "utf8");
  assert.match(html, /RESELLER SOURCING & PROFIT WORKSPACE/);
  assert.match(html, /Know the deal before you/);
  assert.doesNotMatch(html, /ECOMMERCE MARKETING AUTOMATION|repeatable revenue|campaign assets/i);
});

test("sign-in copy matches the reseller product", async () => {
  const source = await readFile(new URL("../src/main.js", import.meta.url), "utf8");
  const start = source.indexOf("function authView(");
  const end = source.indexOf("\nfunction ", start + 1);
  assert.notEqual(start, -1, "authView must exist");
  const authView = source.slice(start, end === -1 ? undefined : end);
  assert.match(authView, /Private reseller decision workspace/);
  assert.match(authView, /evaluate deals, review price evidence and manage inventory/);
  assert.doesNotMatch(authView, /Growth operations for online businesses|campaign assets|growth system/);
});
