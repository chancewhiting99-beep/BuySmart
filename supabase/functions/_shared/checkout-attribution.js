// Server-side checkout attribution for SoldMargin.
// The browser may send first-touch campaign tags with a checkout request. Only short,
// sanitized strings are kept, under fixed keys, and they can never override the
// authoritative user_id, plan, interval or product set by the checkout function.

export const ATTRIBUTION_KEYS = ["utm_source", "utm_medium", "utm_campaign", "channel"];
export const MAX_ATTRIBUTION_LENGTH = 80;
const AUTHORITATIVE_KEYS = ["user_id", "plan", "interval", "product"];

export function cleanAttributionValue(value) {
  if (typeof value !== "string") return null;
  const cleaned = value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9 ._:+/-]/g, "")
    .slice(0, MAX_ATTRIBUTION_LENGTH)
    .trim();
  return cleaned || null;
}

export function sanitizeCheckoutAttribution(input) {
  const out = {};
  if (!input || typeof input !== "object" || Array.isArray(input)) return out;
  for (const key of ATTRIBUTION_KEYS) {
    const cleaned = cleanAttributionValue(input[key]);
    if (cleaned) out[key] = cleaned;
  }
  return out;
}

// authoritative: { user_id, plan, interval, product } built by the server.
// body: the parsed request body, which may contain an "attribution" object.
export function buildCheckoutCustomData(authoritative, body) {
  const base = {};
  for (const key of AUTHORITATIVE_KEYS) base[key] = authoritative[key];
  const attribution = sanitizeCheckoutAttribution(body && typeof body === "object" ? body.attribution : undefined);
  // Attribution first, authoritative last: server values always win.
  return { ...attribution, ...base };
}
