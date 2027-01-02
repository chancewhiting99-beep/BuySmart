export const LAUNCH_EXPIRES_AT = Date.parse("2027-01-15T23:59:00Z");
const USD = { starter: 900, pro: 1900, advanced: 3900 };

export function launchOfferActive(available = null, now = Date.now()) {
  return now < LAUNCH_EXPIRES_AT && available !== false;
}

export function firstMonthPrices(preview, plan, currency = "USD") {
  currency = currency || "USD";
  const subtotal = preview?.totals?.subtotal;
  const regular = subtotal != null && subtotal !== "" && Number.isFinite(Number(subtotal))
    ? Number(subtotal)
    : (currency === "USD" ? USD[plan] : undefined);
  if (regular == null) return null;
  const formatter = new Intl.NumberFormat("en-US", { style: "currency", currency });
  const digits = formatter.resolvedOptions().maximumFractionDigits ?? 2;
  return {
    first: formatter.format(Math.round(regular / 2) / 10 ** digits),
    regular: formatter.format(regular / 10 ** digits),
  };
}
