const validPositive = value => Number.isFinite(Number(value)) && Number(value) > 0;
const validDate = value => typeof value === "string" && Number.isFinite(Date.parse(value));

export function classifyComparableEvidence(record, verificationEvents = []) {
  const events = verificationEvents.filter(event =>
    event.comparable_sale_id === record.id &&
    event.verification_status === "verified" &&
    validPositive(event.verified_sold_price) &&
    validDate(event.verified_sale_at)
  );
  const verified = events.sort((a, b) => Date.parse(b.checked_at || 0) - Date.parse(a.checked_at || 0))[0];

  if (record.sale_status === "sold" && verified) {
    return {
      category: "verified_completed_sale",
      label: "Verified completed sale",
      price: Number(verified.verified_sold_price),
      saleAt: verified.verified_sale_at,
      provider: verified.provider || "Verified source"
    };
  }
  if (record.sale_status === "asking" || record.evidence_type === "active_listing") {
    return { category: "active_asking_price", label: "Active asking price — not a sale", price: Number(record.sold_price) };
  }
  if (record.evidence_type === "retail_catalog") {
    return { category: "retail_price_reference", label: "Retail catalog / price-history reference", price: Number(record.sold_price) };
  }
  if (record.sale_status === "sold") {
    return { category: "user_reported_sale", label: "User-reported sale — unverified", price: Number(record.sold_price) };
  }
  return { category: "unknown", label: "Unknown evidence type", price: Number(record.sold_price) };
}

export function summarizeComparableEvidence(records, verificationEvents = []) {
  const counts = {
    verified_completed_sale: 0,
    user_reported_sale: 0,
    active_asking_price: 0,
    retail_price_reference: 0,
    unknown: 0
  };
  for (const record of records) {
    const classification = classifyComparableEvidence(record, verificationEvents);
    counts[classification.category] += 1;
  }
  return counts;
}
