import { validateEmail, validateNewPassword } from "./auth-validation.js";

export const RESET_ROUTE = "/reset-password";
export const RESET_COOLDOWN_SECONDS = 60;
export const RESET_NEUTRAL_MESSAGE = "If an account exists, we sent a link to reset your password. Check your inbox and spam folder.";
export const RESET_INVALID_MESSAGE = "This password reset link is invalid or has expired. Request a new link to choose a new password.";
const COOLDOWN_KEY = "buysmart-password-reset-sent-at";
const RECOVERY_KEY = "buysmart-password-recovery-user";

export function passwordResetRedirect(origin) {
  // Supabase replaces the fragment when returning an error. The query marker
  // keeps the purpose of the link identifiable in that case.
  return origin + "/?reset=1#" + RESET_ROUTE;
}

function safeStorage(kind) {
  try { return globalThis[kind] || null; } catch { return null; }
}

export function resetCooldownRemaining(now = Date.now(), storage = safeStorage("localStorage")) {
  try {
    const sent = Number(storage?.getItem(COOLDOWN_KEY) || 0);
    if (!sent) return 0;
    return Math.max(0, Math.min(RESET_COOLDOWN_SECONDS, Math.ceil((sent + RESET_COOLDOWN_SECONDS * 1000 - now) / 1000)));
  } catch { return 0; }
}

export function rememberRecovery(userId) {
  try {
    const s = safeStorage("sessionStorage");
    if (userId) s?.setItem(RECOVERY_KEY, userId);
    else s?.removeItem(RECOVERY_KEY);
  } catch {}
}

export function savedRecoveryUser() {
  try { return safeStorage("sessionStorage")?.getItem(RECOVERY_KEY) || null; } catch { return null; }
}

export function createResetRequester(auth, { now = () => Date.now(), storage } = {}) {
  let pending = false;
  let memorySentAt = 0;
  const getStorage = () => storage !== undefined ? storage : safeStorage("localStorage");
  const remaining = () => {
    const local = memorySentAt ? Math.max(0, Math.ceil((memorySentAt + RESET_COOLDOWN_SECONDS * 1000 - now()) / 1000)) : 0;
    return Math.max(local, resetCooldownRemaining(now(), getStorage()));
  };
  return {
    remaining,
    isPending: () => pending,
    async request(email, origin) {
      const clean = String(email ?? "").trim();
      const emailError = validateEmail(clean);
      if (emailError) return { ok: false, field: "email", message: emailError };
      if (pending) return { ok: false, pending: true, message: "Sending reset link…" };
      const wait = remaining();
      if (wait > 0) return { ok: false, cooldown: true, message: "Please wait " + wait + " seconds before requesting another reset link." };
      pending = true;
      memorySentAt = now();
      try { getStorage()?.setItem(COOLDOWN_KEY, String(memorySentAt)); } catch {}
      try {
        await auth.resetPasswordForEmail(clean, { redirectTo: passwordResetRedirect(origin) });
      } catch {
        // Use the same response whether or not an account exists.
      } finally {
        pending = false;
      }
      return { ok: true, message: RESET_NEUTRAL_MESSAGE };
    },
  };
}

// Supabase's implicit flow appends "#access_token=..." to the redirect URL,
// producing "#/reset-password#access_token=...&type=recovery".
export function parseRecoveryCallback(loc) {
  const query = new URLSearchParams(loc.search || "");
  const rawHash = String(loc.hash || "").replace(/^#/, "");
  let hashText = rawHash;
  let route = rawHash;
  const double = /^\/?reset-password[#?&](.*)$/.exec(rawHash);
  if (double) {
    route = RESET_ROUTE;
    hashText = double[1];
  }
  const hash = new URLSearchParams(hashText);
  const get = key => query.get(key) || hash.get(key) || "";
  const marked = query.get("reset") === "1" || route === RESET_ROUTE || route === "reset-password";
  const hasError = Boolean(get("error") || get("error_code") || get("error_description"));
  const isRecovery = marked || hash.get("type") === "recovery" || query.get("type") === "recovery";
  if (!isRecovery) return null;
  if (hasError) return { kind: "error" };
  if (get("code")) return { kind: "pkce", code: get("code"), flowId: get("sb_flow_id") };
  if (get("access_token") || get("refresh_token") || hash.get("type") === "recovery") {
    return { kind: "implicit", accessToken: get("access_token"), refreshToken: get("refresh_token") };
  }
  return { kind: "saved" };
}

// Let Supabase process implicit recovery links and emit PASSWORD_RECOVERY,
// including links where its tokens were appended after the hash route.
// The default client uses implicit flow, so PKCE codes are exchanged below.
export function prepareRecoveryCallback(win) {
  const callback = parseRecoveryCallback(win.location);
  if (!callback) return null;
  const pathname = win.location.pathname;
  if (callback.kind === "implicit" && callback.accessToken && callback.refreshToken) {
    const raw = String(win.location.hash || "").replace(/^#/, "");
    const match = /^\/?reset-password[#?&](.*)$/.exec(raw);
    const params = new URLSearchParams(match ? match[1] : raw);
    const query = new URLSearchParams(win.location.search || "");
    for (const key of ["access_token", "refresh_token", "expires_in", "expires_at", "token_type", "type"]) {
      if (query.get(key)) params.set(key, query.get(key));
    }
    win.history.replaceState(win.history.state, "", pathname + "#" + params.toString());
  } else {
    win.history.replaceState(win.history.state, "", pathname + "#" + RESET_ROUTE);
  }
  return callback;
}

export async function resolveRecovery(auth, callback, savedUser = savedRecoveryUser()) {
  if (!callback || callback.kind === "error") return { ok: false };
  try {
    if (callback.kind === "pkce") {
      const { data, error } = await auth.exchangeCodeForSession(
        callback.code,
        callback.flowId ? { flowId: callback.flowId } : undefined
      );
      if (error || !data?.session?.user) return { ok: false };
      if (data.redirectType && data.redirectType !== "recovery") return { ok: false };
      return { ok: true, user: data.session.user };
    }
    if (callback.kind === "implicit") {
      if (!callback.accessToken || !callback.refreshToken) return { ok: false };
      await auth.initialize();
      const { data: verified, error: verifyError } = await auth.getUser(callback.accessToken);
      if (verifyError || !verified?.user) return { ok: false };
      const { data: current } = await auth.getSession();
      if (current?.session?.access_token === callback.accessToken && current.session.user?.id === verified.user.id) {
        return { ok: true, user: verified.user };
      }
      const { data, error } = await auth.setSession({
        access_token: callback.accessToken,
        refresh_token: callback.refreshToken,
      });
      if (error || !data?.session?.user || data.session.user.id !== verified.user.id) return { ok: false };
      return { ok: true, user: data.session.user };
    }
    if (callback.kind === "saved" && savedUser) {
      const { data, error } = await auth.getUser();
      if (!error && data?.user?.id === savedUser) return { ok: true, user: data.user };
    }
  } catch {}
  return { ok: false };
}

export async function saveNewPassword(auth, userId, password, confirmation) {
  const check = validateNewPassword(password, confirmation);
  if (!check.ok) return { ok: false, ...check };
  try {
    const { data, error } = await auth.getUser();
    if (error || !userId || data?.user?.id !== userId) {
      return { ok: false, expired: true, message: RESET_INVALID_MESSAGE };
    }
    const result = await auth.updateUser({ password: check.password });
    if (result.error) {
      const code = String(result.error.code || "");
      const msg = String(result.error.message || "");
      if (code === "same_password" || /different from the old password/i.test(msg)) {
        return { ok: false, field: "new-password", message: "Choose a password that is different from your current password." };
      }
      if (code === "weak_password") {
        return { ok: false, field: "new-password", message: "Choose a stronger password with at least 6 characters." };
      }
      if (code === "session_not_found" || code === "session_expired" || result.error.status === 401 || /session.*missing/i.test(msg)) {
        return { ok: false, expired: true, message: RESET_INVALID_MESSAGE };
      }
      return { ok: false, message: "Could not update your password. Please try again." };
    }
    return { ok: true, user: result.data?.user || data.user };
  } catch {
    return { ok: false, message: "Could not update your password. Check your connection and try again." };
  }
}
