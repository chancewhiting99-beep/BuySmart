// Decides whether a Paddle adjustment (refund, credit, chargeback) belongs to a
// BUY SMART subscription before paddle-webhook applies it to BUY SMART billing.
//
// The same Paddle Live account also sells one-time products (for example the
// reseller templates on /templates). Their refunds must never revoke a BUY SMART
// plan, and must never make the webhook fail and retry: apply_paddle_adjustment
// raises when the customer has no BUY SMART billing mapping, and a one-time
// refund for a customer who also subscribes would otherwise be matched by
// customer ID and suspend that subscription.
//
// Pure helpers so they can be unit tested with Node and imported by Deno.

const TRANSACTION_ID = /^txn_[a-z0-9]{26}$/i;

export function adjustmentTransactionId(event) {
  const id = event?.data?.transaction_id;
  return typeof id === "string" && TRANSACTION_ID.test(id) ? id : null;
}

/**
 * @param {any} transaction Paddle transaction resource (GET /transactions/{id} -> data)
 * @param {Map<string, string>} priceToPlan configured BUY SMART plan price IDs
 * @returns {"buysmart" | "other" | "unknown"}
 */
export function classifyAdjustmentTransaction(transaction, priceToPlan) {
  if (!transaction || typeof transaction !== "object") return "unknown";
  const items = Array.isArray(transaction.items) ? transaction.items : null;
  if (!items || items.length === 0) return "unknown";
  const ids = items.map(item => item?.price?.id ?? item?.price_id);
  if (ids.some(id => typeof id !== "string" || !id)) return "unknown";
  return ids.some(id => priceToPlan.has(id)) ? "buysmart" : "other";
}
