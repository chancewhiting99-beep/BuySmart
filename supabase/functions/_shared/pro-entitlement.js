export function hasActiveProEntitlement(entitlement, now = Date.now()) {
  if (!entitlement || entitlement.plan !== "pro") return false;
  // Paddle's automatically-collected past_due state retains full access while
  // payment recovery runs. Paddle later changes it to paused or canceled.
  if (entitlement.status === "past_due") return true;
  if (!["active", "trialing"].includes(entitlement.status)) return false;
  const periodEnd = Date.parse(entitlement.current_period_end || "");
  return Number.isFinite(periodEnd) && periodEnd > now;
}
