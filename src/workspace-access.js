export const WORKSPACE_TABS = ["growth", "crm", "billing"];

export function normalizeTab(tab) {
  return WORKSPACE_TABS.includes(tab) ? tab : "growth";
}

const MAX_PAST_DUE_ACCESS_MS = 30 * 24 * 60 * 60 * 1000;

export function hasPaidPlan(entitlement, now = Date.now()) {
  if (!entitlement || !["starter", "pro", "advanced"].includes(entitlement.plan)) return false;
  if (entitlement.status === "past_due") {
    const synced = Date.parse(entitlement.updated_at || "");
    return Number.isFinite(synced) && synced <= now && now - synced <= MAX_PAST_DUE_ACCESS_MS;
  }
  if (!["active", "trialing"].includes(entitlement.status)) return false;
  const periodEnd = Date.parse(entitlement.current_period_end || "");
  return Number.isFinite(periodEnd) && periodEnd > now;
}
