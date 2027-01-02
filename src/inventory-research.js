// Helpers for the restored Inventory and Amazon research (Keepa) workspace tabs.
// Pure functions so they can be unit tested without a browser or network.

// Amazon research ("marketplace") is intentionally not routable until revenue pays for Keepa.
export const WORKSPACE_TABS = ["growth", "crm", "inventory", "billing"];

export function normalizeTab(tab) {
  return WORKSPACE_TABS.includes(tab) ? tab : "growth";
}

const MAX_PAST_DUE_ACCESS_MS = 30 * 24 * 60 * 60 * 1000;

// Mirrors the inventory database trigger and Paddle's payment-recovery policy.
export function hasPaidPlan(entitlement, now = Date.now()) {
  if (!entitlement || !["pro", "advanced", "power"].includes(entitlement.plan)) return false;
  if (entitlement.status === "past_due") {
    const synced = Date.parse(entitlement.updated_at || "");
    return Number.isFinite(synced) && synced <= now && now - synced <= MAX_PAST_DUE_ACCESS_MS;
  }
  if (!["active", "trialing"].includes(entitlement.status)) return false;
  const periodEnd = Date.parse(entitlement.current_period_end || "");
  return Number.isFinite(periodEnd) && periodEnd > now;
}

// Mirrors the deployed keepa-search Pro check (supabase/functions/_shared/pro-entitlement.js):
// Pro and Advanced must be active or trialing with a future period end, or past_due synced within 30 days.
// Legacy Power keeps the simple active/trialing rule.
export function hasMarketplaceProAccess(entitlement, now = Date.now()) {
  if (!entitlement) return false;
  if (entitlement.plan === "power") return ["active", "trialing"].includes(entitlement.status);
  if (!["pro", "advanced"].includes(entitlement.plan)) return false;
  if (entitlement.status === "past_due") {
    const synced = Date.parse(entitlement.updated_at || "");
    return Number.isFinite(synced) && synced <= now && now - synced <= MAX_PAST_DUE_ACCESS_MS;
  }
  if (!["active", "trialing"].includes(entitlement.status)) return false;
  const periodEnd = Date.parse(entitlement.current_period_end || "");
  return Number.isFinite(periodEnd) && periodEnd > now;
}

export const FREE_ACTIVE_INVENTORY_LIMIT = 5;

export function inventoryAllowance(items, entitlement) {
  const active = (items || []).filter(x => x && x.status !== "sold").length;
  if (hasPaidPlan(entitlement)) return { paid: true, active, limit: null, remaining: null };
  return { paid: false, active, limit: FREE_ACTIVE_INVENTORY_LIMIT, remaining: Math.max(0, FREE_ACTIVE_INVENTORY_LIMIT - active) };
}

export function inventoryErrorMessage(message) {
  const text = String(message || "");
  if (text.includes("FREE_ACTIVE_INVENTORY_LIMIT")) {
    return "Free and Starter accounts can keep up to 5 active inventory items. Record a sale or delete an item to make room. Pro and Advanced remove this limit.";
  }
  if (text.includes("SALE_RECORD_INCOMPLETE")) {
    return "Record the actual sale price, fees, other costs and sold date before closing an item.";
  }
  if (text.includes("FREE_INVENTORY_STATUS_GUARD")) {
    return "Add the item to inventory first, then record its sale.";
  }
  return text || "The inventory change could not be saved.";
}

const money = value => Number(value);

export function validateInventoryItem(input) {
  const name = String(input?.item_name ?? "").trim();
  const purchase = money(input?.purchase_cost);
  const sale = money(input?.expected_sale_price);
  const marketplace = String(input?.marketplace ?? "").trim();
  if (!name) return { ok: false, error: "Enter an item name." };
  if (name.length > 240) return { ok: false, error: "Item names can be up to 240 characters." };
  if (!Number.isFinite(purchase) || purchase < 0) return { ok: false, error: "Enter a purchase cost of zero or more." };
  if (!Number.isFinite(sale) || sale < 0) return { ok: false, error: "Enter an expected sale price of zero or more." };
  if (marketplace.length > 120) return { ok: false, error: "Marketplace names can be up to 120 characters." };
  return {
    ok: true,
    row: {
      item_name: name,
      purchase_cost: purchase,
      expected_sale_price: sale,
      marketplace: marketplace || null,
      status: "researching",
    },
  };
}

export function validateSaleRecord(sale, fees, other) {
  const values = [sale, fees, other].map(v => (v === null || v === undefined || String(v).trim() === "" ? NaN : Number(v)));
  if (values.some(v => !Number.isFinite(v) || v < 0) || values[0] <= 0) {
    return { ok: false, error: "Enter a sale price above zero and valid non-negative costs." };
  }
  return { ok: true, values };
}

export function validateSearchQuery(query) {
  const term = String(query ?? "").trim();
  if (term.length < 2) return { ok: false, error: "Enter at least 2 characters." };
  return { ok: true, term: term.slice(0, 120) };
}

// Turns keepa-search responses, including the deployed function's error bodies,
// into a clear customer-facing message. Never exposes secret names.
export function keepaErrorMessage(status, body) {
  const serverText = String(body?.error || "");
  if (status === 503 && /not configured/i.test(serverText)) {
    return "Amazon research is not set up yet because the data provider has not been connected. Nothing was charged and no search was run. Please try again later.";
  }
  if (status === 503) return "Amazon research is temporarily unavailable. Please try again later.";
  if (status === 402 || /subscription is required for paid marketplace research/i.test(serverText)) {
    return "Amazon US marketplace research is included with BUY SMART Pro and Advanced (and legacy Power accounts). Your account does not have an active eligible subscription.";
  }
  if (status === 401) return "Your session has expired. Sign in again to search.";
  if (status === 429) return "Too many searches. Wait a minute and try again.";
  if (status === 400 && serverText) return serverText;
  if (status === 502) return "The Amazon data provider did not respond successfully. Please try again later.";
  return serverText || "Amazon research is unavailable right now. Please try again later.";
}

// Reads the HTTP status and JSON body from a supabase-js functions.invoke error.
export async function readFunctionError(error) {
  const response = error && typeof error === "object" ? error.context : null;
  if (!response || typeof response.status !== "number") return { status: 0, body: null };
  let body = null;
  try {
    body = typeof response.clone === "function" ? await response.clone().json() : await response.json();
  } catch {
    body = null;
  }
  return { status: response.status, body };
}

// Keepa stats arrays are indexed by price type, in cents. -1 means no data.
const KEEPA_PRICE_INDEX = { amazon: 0, new: 1, used: 2, salesRank: 3 };
const KEEPA_STAT_WINDOWS = [["current", "Current"], ["avg30", "30-day avg"], ["avg90", "90-day avg"], ["avg180", "180-day avg"]];

function keepaValue(stats, window, index, kind) {
  const list = stats && Array.isArray(stats[window]) ? stats[window] : null;
  if (!list) return null;
  const raw = Number(list[index]);
  if (!Number.isFinite(raw) || raw < 0) return null;
  return kind === "rank" ? raw : raw / 100;
}

export function summarizeKeepaStats(stats) {
  if (!stats || typeof stats !== "object") return [];
  const rows = [];
  for (const [window, label] of KEEPA_STAT_WINDOWS) {
    const amazon = keepaValue(stats, window, KEEPA_PRICE_INDEX.amazon, "price");
    const neu = keepaValue(stats, window, KEEPA_PRICE_INDEX.new, "price");
    const used = keepaValue(stats, window, KEEPA_PRICE_INDEX.used, "price");
    const rank = keepaValue(stats, window, KEEPA_PRICE_INDEX.salesRank, "rank");
    if ([amazon, neu, used, rank].every(v => v === null)) continue;
    rows.push({ label, amazon, new: neu, used, salesRank: rank });
  }
  return rows;
}
