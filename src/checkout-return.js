const KEY = "soldmargin.checkout-return.v1";
const MAX_AGE = 24 * 60 * 60 * 1000;
const PLANS = new Map([["starter", "Starter"], ["pro", "Pro"], ["advanced", "Advanced"]]);

export function parseCheckoutIntent(value) {
  if (!value || !PLANS.has(value.plan) || !["month", "year"].includes(value.interval)) return null;
  return { plan: value.plan, interval: value.interval };
}
export function intentFromSearch(search, returning = false) {
  const q = new URLSearchParams(search || "");
  return parseCheckoutIntent(returning
    ? { plan: q.get("plan"), interval: q.get("interval") }
    : { plan: q.get("checkout_plan"), interval: q.get("checkout_interval") });
}
export function checkoutQuery(intent) {
  return new URLSearchParams({ checkout_plan: intent.plan, checkout_interval: intent.interval }).toString();
}
export function loginPath(intent) { return "/?" + checkoutQuery(intent) + "#/login"; }
export function pricingPath(intent) {
  return "/pricing.html?" + new URLSearchParams({ plan: intent.plan, interval: intent.interval }).toString();
}
export function planName(intent) { return PLANS.get(intent.plan); }
export function planLabel(intent) {
  return planName(intent) + (intent.interval === "year" ? " (yearly)" : " (monthly)");
}
export function saveCheckoutIntent(intent, now = Date.now()) {
  const valid = parseCheckoutIntent(intent);
  if (!valid) return;
  try { globalThis.localStorage.setItem(KEY, JSON.stringify({ ...valid, savedAt: now })); } catch {}
}
export function clearCheckoutIntent() {
  try { globalThis.localStorage.removeItem(KEY); } catch {}
}
export function readCheckoutIntent(now = Date.now()) {
  try {
    const value = JSON.parse(globalThis.localStorage.getItem(KEY) || "null");
    const intent = parseCheckoutIntent(value);
    if (intent && typeof value.savedAt === "number" && now >= value.savedAt && now - value.savedAt < MAX_AGE) return intent;
    if (value) clearCheckoutIntent();
  } catch {}
  return null;
}
