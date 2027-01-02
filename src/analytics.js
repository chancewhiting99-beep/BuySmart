// Cookieless, privacy-friendly funnel analytics for BUY SMART.
// Stores only a funnel step, first-touch campaign tags (UTM) and the referring site's host name.
// No cookies, no IP address, no account id, no email, and no full URLs are collected.

export const FUNNEL_EVENTS = ["landing_view", "pricing_view", "checkout_opened", "checkout_completed"];
export const FIRST_TOUCH_KEY = "buysmart.first_touch.v1";
const UTM_KEYS = ["utm_source", "utm_medium", "utm_campaign"];
const MAX_TAG = 80;

export function cleanTag(value) {
  if (typeof value !== "string") return null;
  const cleaned = value.trim().toLowerCase().replace(/[^a-z0-9 ._:+/-]/g, "").slice(0, MAX_TAG).trim();
  return cleaned || null;
}

export function referrerHost(referrer, ownHost) {
  if (typeof referrer !== "string" || !referrer) return null;
  try {
    const host = new URL(referrer).hostname.toLowerCase().replace(/^www\./, "");
    if (!host || host === String(ownHost || "").toLowerCase().replace(/^www\./, "")) return null;
    return host.slice(0, 120);
  } catch { return null; }
}

export function readTouchFromLocation(search, referrer, ownHost) {
  const params = new URLSearchParams(typeof search === "string" ? search : "");
  const touch = {};
  for (const key of UTM_KEYS) touch[key] = cleanTag(params.get(key));
  touch.referrer_host = referrerHost(referrer, ownHost);
  return touch;
}

// First touch wins: once a visit's source is stored, later pages in the same browser keep it.
export function resolveFirstTouch(storage, current) {
  let saved = null;
  try { saved = JSON.parse(storage?.getItem(FIRST_TOUCH_KEY) || "null"); } catch { saved = null; }
  if (saved && typeof saved === "object") {
    const touch = {};
    for (const key of [...UTM_KEYS, "referrer_host"]) touch[key] = cleanTag(saved[key]);
    return touch;
  }
  try { storage?.setItem(FIRST_TOUCH_KEY, JSON.stringify(current)); } catch { /* storage blocked: attribute this page only */ }
  return current;
}

export function channelFor(touch = {}) {
  return touch.utm_source || touch.referrer_host || "direct";
}

export function buildEventRow(eventName, touch = {}) {
  if (!FUNNEL_EVENTS.includes(eventName)) return null;
  return {
    event_name: eventName,
    utm_source: cleanTag(touch.utm_source),
    utm_medium: cleanTag(touch.utm_medium),
    utm_campaign: cleanTag(touch.utm_campaign),
    referrer_host: cleanTag(touch.referrer_host),
  };
}

// Flat keys only (Paddle recommends against nested custom data). Never includes personal data.
export function checkoutCustomData(touch = {}) {
  const data = { attribution_channel: channelFor(touch).slice(0, 120) };
  for (const key of UTM_KEYS) { const v = cleanTag(touch[key]); if (v) data[key] = v; }
  if (touch.referrer_host) data.referrer_host = cleanTag(touch.referrer_host);
  return data;
}

function browserStorage() {
  try { return window.localStorage; } catch { return null; }
}

export function currentFirstTouch() {
  if (typeof window === "undefined") return {};
  return resolveFirstTouch(browserStorage(), readTouchFromLocation(window.location.search, document.referrer, window.location.hostname));
}

export async function trackFunnelEvent(eventName, { supabaseUrl, anonKey, fetchImpl } = {}) {
  try {
    const row = buildEventRow(eventName, currentFirstTouch());
    const url = supabaseUrl ?? import.meta.env?.VITE_SUPABASE_URL;
    const key = anonKey ?? import.meta.env?.VITE_SUPABASE_PUBLISHABLE_KEY ?? import.meta.env?.VITE_SUPABASE_ANON_KEY;
    if (!row || !url || !key) return false;
    const send = fetchImpl ?? globalThis.fetch;
    const response = await send(String(url).replace(/\/$/, "") + "/rest/v1/site_funnel_events", {
      method: "POST",
      headers: { apikey: key, "content-type": "application/json", prefer: "return=minimal" },
      body: JSON.stringify(row),
      keepalive: true,
    });
    return response.ok;
  } catch { return false; }
}

export function pageViewEventFor(pathname) {
  const path = String(pathname || "/").replace(/\/+$/, "") || "/";
  if (path === "/" || path === "/index.html") return "landing_view";
  if (path === "/pricing" || path === "/pricing.html" || path === "/pricing/index.html") return "pricing_view";
  return null;
}
