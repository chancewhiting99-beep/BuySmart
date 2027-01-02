const MAX_PAST_DUE_ACCESS_MS = 30 * 24 * 60 * 60 * 1000;

// Starter and Advanced are accepted only as grandfathered subscription
// records. They are not offered for new checkout and grant no reseller features.
export function hasActivePaidEntitlement(entitlement, now = Date.now()) {
  if (!entitlement || !["starter", "pro", "advanced"].includes(entitlement.plan)) return false;
  if (entitlement.status === "past_due") {
    const updated = Date.parse(entitlement.updated_at || "");
    return Number.isFinite(updated) && updated <= now && now - updated <= MAX_PAST_DUE_ACCESS_MS;
  }
  if (!["active", "trialing"].includes(entitlement.status)) return false;
  const periodEnd = Date.parse(entitlement.current_period_end || "");
  return Number.isFinite(periodEnd) && periodEnd > now;
}
