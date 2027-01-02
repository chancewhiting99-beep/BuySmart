import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { clearCheckoutIntent, intentFromSearch, loginPath, parseCheckoutIntent, pricingPath, readCheckoutIntent, saveCheckoutIntent } from "../src/checkout-return.js";

test("checkout return preserves every plan and billing interval", () => {
  for (const plan of ["starter", "pro", "advanced"]) {
    for (const interval of ["month", "year"]) {
      const intent = { plan, interval };
      const login = new URL(loginPath(intent), "https://example.com");
      const pricing = new URL(pricingPath(intent), "https://example.com");
      assert.equal(login.hash, "#/login");
      assert.equal(pricing.pathname, "/pricing.html");
      assert.deepEqual(intentFromSearch(login.search), intent);
      assert.deepEqual(intentFromSearch(pricing.search, true), intent);
    }
  }
});

test("checkout return rejects invalid destinations", () => {
  for (const value of [null, {}, { plan: "https://evil.example", interval: "month" },
    { plan: "__proto__", interval: "month" }, { plan: "pro", interval: "week" }]) {
    assert.equal(parseCheckoutIntent(value), null);
  }
});

test("saved checkout selection survives confirmation and expires", () => {
  const data = new Map();
  globalThis.localStorage = {
    getItem: key => data.get(key) ?? null,
    setItem: (key, value) => data.set(key, value),
    removeItem: key => data.delete(key)
  };
  try {
    saveCheckoutIntent({ plan: "advanced", interval: "year" }, 100000);
    assert.deepEqual(readCheckoutIntent(101000), { plan: "advanced", interval: "year" });
    assert.equal(readCheckoutIntent(100000 + 86400000), null);
    saveCheckoutIntent({ plan: "starter", interval: "month" }, 100000);
    clearCheckoutIntent();
    assert.equal(readCheckoutIntent(100000), null);
  } finally {
    delete globalThis.localStorage;
  }
  assert.doesNotThrow(() => saveCheckoutIntent({ plan: "pro", interval: "month" }));
  assert.equal(readCheckoutIntent(), null);
});

test("pricing and authentication are connected by checkout return", () => {
  const read = file => readFileSync(new URL("../" + file, import.meta.url), "utf8");
  assert.ok(read("src/pricing.js").includes("window.location.assign(loginPath(intent))"));
  assert.ok(read("src/main.js").includes("window.location.replace(destination)"));
});

test("main entry point does not call its shadowed URL binding as a constructor", () => {
  const main = readFileSync(new URL("../src/main.js", import.meta.url), "utf8");
  assert.equal(main.includes("new URL("), false);
});
