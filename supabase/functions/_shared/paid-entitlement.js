const MAX_PAST_DUE_ACCESS_MS = 30 * 24 * 60 * 60 * 1000;

export function hasActivePaidEntitlement(entitlement, now = Date.now()) {
  if (!entitlement || entitlement.plan !== "pro") return false;
  if (entitlement.status === "past_due") {
    const updated = Date.parse(entitlement.updated_at || "");
    return Number.isFinite(updated) && updated <= now && now - updated <= MAX_PAST_DUE_ACCESS_MS;
  }
  if (!["active", "trialing"].includes(entitlement.status)) return false;
  const periodEnd = Date.parse(entitlement.current_period_end || "");
  return Number.isFinite(periodEnd) && periodEnd > now;
}
