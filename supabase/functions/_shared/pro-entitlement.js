export function hasActiveProEntitlement(entitlement, now = Date.now()) {
  if (!entitlement || entitlement.plan !== "pro" ||
      !["active", "trialing", "past_due"].includes(entitlement.status)) return false;
  const periodEnd = Date.parse(entitlement.current_period_end || "");
  return Number.isFinite(periodEnd) && periodEnd > now;
}
