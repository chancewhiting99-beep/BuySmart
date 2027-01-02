export const LAUNCH_DISCOUNT_ID = "dsc_01mba3b70sbpns1xghh8njafqc";
export const LAUNCH_EXPIRES_AT = Date.parse("2027-01-15T23:59:00Z");

/**
 * @param {string} paddleKey
 * @param {typeof fetch} fetchImpl
 * @param {number} now
 * @returns {Promise<boolean | null>}
 */
export async function launchDiscountAvailable(paddleKey, fetchImpl = fetch, now = Date.now()) {
  if (now >= LAUNCH_EXPIRES_AT) return false;
  try {
    const response = await fetchImpl("https://api.paddle.com/discounts/" + LAUNCH_DISCOUNT_ID, {
      headers: { Authorization: "Bearer " + paddleKey, "Paddle-Version": "1" },
      signal: AbortSignal.timeout(5000),
    });
    if (!response.ok) return null;
    const discount = (await response.json())?.data;
    if (!discount) return null;
    return discount.id === LAUNCH_DISCOUNT_ID &&
      discount.status === "active" &&
      discount.enabled_for_checkout !== false &&
      (!discount.expires_at || Date.parse(discount.expires_at) > now) &&
      (discount.usage_limit == null || Number(discount.times_used ?? 0) < Number(discount.usage_limit)) &&
      discount.type === "percentage" && Number(discount.amount) === 50;
  } catch {
    return null;
  }
}

/**
 * @param {{paddleKey: string, interval: string, transaction: Record<string, unknown>, fetchImpl?: typeof fetch, now?: number}} options
 */
export async function createCheckoutTransaction({ paddleKey, interval, transaction, fetchImpl = fetch, now = Date.now() }) {
  const create = (/** @type {Record<string, unknown>} */ payload) => fetchImpl("https://api.paddle.com/transactions", {
    method: "POST",
    headers: { Authorization: "Bearer " + paddleKey, "Paddle-Version": "1", "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  const available = interval === "month" ? await launchDiscountAvailable(paddleKey, fetchImpl, now) : false;
  if (interval !== "month" || available === false || now >= LAUNCH_EXPIRES_AT) {
    const response = await create(transaction);
    return { response, discountApplied: false, offerUnavailable: interval === "month" && available === false };
  }
  const response = await create({ ...transaction, discount_id: LAUNCH_DISCOUNT_ID });
  // A rejected discount must not prevent the customer from opening checkout.
  // Do not retry server or network failures, which may already have created a transaction.
  if (!response.ok && [400, 404, 409, 422].includes(response.status)) {
    const fallback = await create(transaction);
    return { response: fallback, discountApplied: false, offerUnavailable: true };
  }
  if (!response.ok) return { response, discountApplied: false, offerUnavailable: false };
  const payload = await response.clone().json().catch(() => null);
  return {
    response,
    discountApplied: payload?.data?.discount_id === LAUNCH_DISCOUNT_ID,
    offerUnavailable: Boolean(payload?.data) && payload.data.discount_id !== LAUNCH_DISCOUNT_ID,
  };
}
