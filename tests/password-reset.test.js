import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import {
  createResetRequester, parseRecoveryCallback, prepareRecoveryCallback,
  resolveRecovery, saveNewPassword, passwordResetRedirect, RESET_NEUTRAL_MESSAGE,
} from "../src/password-reset.js";
import { validateNewPassword } from "../src/auth-validation.js";
import { classifyHash } from "../src/app-routes.js";

function memoryStorage() {
  const m = new Map();
  return { getItem: k => m.get(k) ?? null, setItem: (k, v) => m.set(k, v), removeItem: k => m.delete(k) };
}
const loc = href => new URL(href, "https://buy-smart-s6np.onrender.com");

test("reset requests validate email, use the current origin, and enforce a cooldown", async () => {
  let time = 100000;
  const calls = [];
  const storage = memoryStorage();
  const requester = createResetRequester({
    resetPasswordForEmail: async (...args) => { calls.push(args); return { error: null }; },
  }, { now: () => time, storage });
  for (const bad of ["", "  ", "not-an-email"]) {
    assert.equal((await requester.request(bad, "https://buy-smart-s6np.onrender.com")).ok, false);
  }
  assert.equal(calls.length, 0);
  const first = requester.request(" seller@example.com ", "https://buy-smart-s6np.onrender.com");
  assert.equal((await requester.request("seller@example.com", "https://buy-smart-s6np.onrender.com")).pending, true);
  assert.deepEqual(await first, { ok: true, message: RESET_NEUTRAL_MESSAGE });
  assert.deepEqual(calls[0], ["seller@example.com", { redirectTo: "https://buy-smart-s6np.onrender.com/?reset=1#/reset-password" }]);
  assert.equal((await requester.request("seller@example.com", "http://localhost:5173")).cooldown, true);
  assert.equal(createResetRequester({}, { now: () => time, storage }).remaining(), 60);
  time += 60000;
  assert.equal((await requester.request("seller@example.com", "http://localhost:5173")).ok, true);
  assert.equal(passwordResetRedirect("http://localhost:5173"), "http://localhost:5173/?reset=1#/reset-password");
});

test("reset requests show the same neutral message when Supabase returns or throws an error", async () => {
  for (const resetPasswordForEmail of [
    async () => ({ error: { message: "User not found" } }),
    async () => { throw new Error("network"); },
  ]) {
    const requester = createResetRequester({ resetPasswordForEmail }, { storage: memoryStorage() });
    assert.deepEqual(await requester.request("seller@example.com", "https://buy-smart-s6np.onrender.com"), { ok: true, message: RESET_NEUTRAL_MESSAGE });
  }
});

test("recovery callbacks support implicit fragments appended to the hash route and PKCE codes", () => {
  const implicit = "#access_token=access&refresh_token=refresh&expires_in=3600&token_type=bearer&type=recovery";
  assert.deepEqual(parseRecoveryCallback(loc("/?reset=1#/reset-password" + implicit)), { kind: "implicit", accessToken: "access", refreshToken: "refresh" });
  assert.deepEqual(parseRecoveryCallback(loc("/" + implicit)), { kind: "implicit", accessToken: "access", refreshToken: "refresh" });
  assert.deepEqual(parseRecoveryCallback(loc("/?reset=1&code=abc#/reset-password")), { kind: "pkce", code: "abc", flowId: "" });
  assert.deepEqual(parseRecoveryCallback(loc("/?reset=1#error=access_denied&error_code=otp_expired")), { kind: "error" });
  assert.deepEqual(parseRecoveryCallback(loc("/?reset=1&error=access_denied&error_code=otp_expired#/reset-password")), { kind: "error" });
  assert.equal(parseRecoveryCallback(loc("/#access_token=a&refresh_token=r&type=signup")), null);
  assert.equal(parseRecoveryCallback(loc("/#value")), null);
  assert.equal(parseRecoveryCallback(loc("/#/login")), null);
  assert.deepEqual(classifyHash("#/reset-password"), { kind: "route", route: "/reset-password" });

  const win = {
    location: { pathname: "/", search: "?reset=1", hash: "#/reset-password" + implicit },
    history: { state: null, replaceState(_s, _t, url) { const u = loc(url); win.location.search = u.search; win.location.hash = u.hash; } },
  };
  assert.equal(prepareRecoveryCallback(win).kind, "implicit");
  assert.equal(new URLSearchParams(win.location.hash.slice(1)).get("access_token"), "access");
  assert.equal(win.location.search, "");
});

const user = { id: "user-1" };
test("only a valid recovery link enables password changes", async () => {
  const implicit = { kind: "implicit", accessToken: "access", refreshToken: "refresh" };
  const auth = {
    initialize: async () => ({ error: null }),
    getUser: async token => token === "bad" ? { data: { user: null }, error: { message: "expired" } } : { data: { user }, error: null },
    getSession: async () => ({ data: { session: { access_token: "access", user } } }),
    setSession: async () => ({ data: { session: null }, error: { message: "invalid" } }),
    exchangeCodeForSession: async code => code === "good"
      ? { data: { session: { user }, redirectType: "recovery" }, error: null }
      : { data: { session: null }, error: { message: "expired" } },
  };
  assert.deepEqual(await resolveRecovery(auth, implicit, null), { ok: true, user });
  assert.deepEqual(await resolveRecovery(auth, { kind: "pkce", code: "good" }, null), { ok: true, user });
  assert.deepEqual(await resolveRecovery(auth, { kind: "pkce", code: "bad" }, null), { ok: false });
  // An existing session must not make an invalid emailed link valid.
  assert.deepEqual(await resolveRecovery(auth, { ...implicit, accessToken: "bad" }, null), { ok: false });
  assert.deepEqual(await resolveRecovery(auth, { kind: "error" }, null), { ok: false });
  assert.deepEqual(await resolveRecovery(auth, { kind: "saved" }, null), { ok: false });
  assert.deepEqual(await resolveRecovery(auth, { kind: "saved" }, "user-1"), { ok: true, user });
});

test("new password requires six characters, confirmation, and the recovery user", async () => {
  const updates = [];
  const auth = {
    getUser: async () => ({ data: { user }, error: null }),
    updateUser: async attrs => { updates.push(attrs); return { data: { user }, error: null }; },
  };
  assert.equal(validateNewPassword("", "").ok, false);
  assert.equal(validateNewPassword("12345", "12345").ok, false);
  assert.equal(validateNewPassword("123456", "654321").message, "The passwords do not match.");
  assert.equal((await saveNewPassword(auth, "user-1", "123", "123")).ok, false);
  assert.equal((await saveNewPassword(auth, "user-2", "123456", "123456")).expired, true);
  assert.equal(updates.length, 0);
  assert.equal((await saveNewPassword(auth, "user-1", "123456", "123456")).ok, true);
  assert.deepEqual(updates, [{ password: "123456" }]);
});

test("login page and auth listener wire up password recovery", async () => {
  const source = await readFile(new URL("../src/main.js", import.meta.url), "utf8");
  assert.match(source, /id="forgot-password"[^>]*>Forgot password\?<\/button>/);
  assert.match(source, /event==="PASSWORD_RECOVERY"/);
  assert.ok(source.indexOf("prepareRecoveryCallback(window)") < source.indexOf("const db=createClient("));
});
