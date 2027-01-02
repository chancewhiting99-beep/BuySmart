// Helpers for the restored Inventory workspace tab.
// Pure functions so they can be unit tested without a browser or network.

export const WORKSPACE_TABS = ["growth", "crm", "inventory", "agents", "billing"];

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

// Any active paid tier, including Starter. Used to confirm a subscription after checkout.
export function hasActivePaidSubscription(entitlement, now = Date.now()) {
  if (!entitlement || !["starter", "pro", "advanced", "power"].includes(entitlement.plan)) return false;
  return hasPaidPlan({ ...entitlement, plan: "pro" }, now);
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
