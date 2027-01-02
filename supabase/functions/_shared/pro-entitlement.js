const MAX_PAST_DUE_ACCESS_MS = 30 * 24 * 60 * 60 * 1000;

// Legacy Starter/Advanced subscriptions retain marketing Pro access only;
// new subscriptions can be created only through the Pro checkout flow.
export function hasActiveProEntitlement(entitlement, now = Date.now()) {
  if (!entitlement || !["starter", "pro", "advanced"].includes(entitlement.plan)) return false;
  if (entitlement.status === "past_due") {
    const lastSyncedAt = Date.parse(entitlement.updated_at || "");
    return Number.isFinite(lastSyncedAt) && lastSyncedAt <= now &&
      now - lastSyncedAt <= MAX_PAST_DUE_ACCESS_MS;
  }
  if (!["active", "trialing"].includes(entitlement.status)) return false;
  const periodEnd = Date.parse(entitlement.current_period_end || "");
  return Number.isFinite(periodEnd) && periodEnd > now;
}
