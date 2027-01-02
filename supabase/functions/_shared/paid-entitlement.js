export function hasActivePaidEntitlement(entitlement, now = Date.now()) {
  if (!entitlement || !["starter", "pro", "advanced", "power"].includes(entitlement.plan)) return false;
  if (entitlement.status === "past_due") {
    const updated = Date.parse(entitlement.updated_at || "");
    return Number.isFinite(updated) && updated <= now && now - updated <= 30 * 24 * 60 * 60 * 1000;
  }
  if (!["active", "trialing"].includes(entitlement.status)) return false;
  const periodEnd = Date.parse(entitlement.current_period_end || "");
  return Number.isFinite(periodEnd) && periodEnd > now;
}
