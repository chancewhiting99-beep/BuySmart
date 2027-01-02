// One-time reseller template products sold on /templates through Paddle Live.
// Price IDs are public identifiers, not secrets. These are separate from the
// SoldMargin subscription plans and never go through paddle-checkout.
export const TEMPLATE_PRODUCTS = Object.freeze({
  "pnl-spreadsheet": Object.freeze({ name: "Reseller Profit & Loss Spreadsheet", price: "$9", priceId: "pri_01mba9dreq2pab693xnrw85vpy" }),
  "inventory-tracker": Object.freeze({ name: "Reseller Inventory Tracker", price: "$7", priceId: "pri_01mba9f9hbe0x61dvgdepny8en" }),
  "listing-pack": Object.freeze({ name: "Reseller Listing Template Pack", price: "$5", priceId: "pri_01mba9fwdk1q38dfcktk0hzqy4" }),
  "complete-bundle": Object.freeze({ name: "Complete Reseller Template Bundle (All 3)", price: "$15", priceId: "pri_01mba9gd8k3f0fhd896n87hq6m" }),
});

export const TEMPLATE_DOWNLOAD_ENDPOINT = "https://tunexspwrroyssgdwaqs.supabase.co/functions/v1/templateshop-download";
export const TEMPLATE_SUCCESS_PATH = "/templates/success";
export const TRANSACTION_ID_PATTERN = /^txn_[a-z0-9]{26}$/i;

export function templateCheckoutOptions(slug, origin) {
  const product = Object.prototype.hasOwnProperty.call(TEMPLATE_PRODUCTS, slug) ? TEMPLATE_PRODUCTS[slug] : null;
  if (!product || !/^pri_[a-z0-9]{26}$/i.test(product.priceId)) throw new Error("Unknown template.");
  return {
    items: [{ priceId: product.priceId, quantity: 1 }],
    settings: {
      displayMode: "overlay",
      variant: "one-page",
      theme: "light",
      successUrl: origin + TEMPLATE_SUCCESS_PATH + "?txn={transaction_id}",
    },
  };
}

export const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function normalizeTransactionId(value) {
  return String(value ?? "").trim().toLowerCase();
}

export function downloadRequestUrl(txn, email) {
  let url = TEMPLATE_DOWNLOAD_ENDPOINT + "?txn=" + encodeURIComponent(txn);
  if (email) url += "&email=" + encodeURIComponent(email);
  return url;
}

// Maps a templateshop-download response to a buyer-friendly outcome.
export function describeDownloadResponse(status, data = {}) {
  const error = data && typeof data.error === "string" ? data.error : "";
  if (status === 200 && typeof data.downloadUrl === "string" && data.downloadUrl.startsWith("https://")) {
    return { kind: "ready", title: "Your download is ready", message: (data.productName || "Your template") + " is ready. This private download link expires in 15 minutes; come back to this page anytime for a fresh link." };
  }
  if (status === 410 || error === "refunded") {
    return { kind: "refunded", title: "Order refunded", message: "This order was refunded, so the download is no longer available. See the Refund Policy, or email chancewhiting99@gmail.com if you think this is a mistake." };
  }
  if (status === 404 || error === "not_found") {
    return { kind: "not_found", title: "Order not found", message: "Paddle has no order with this transaction ID. Check that you copied the full ID (txn_ followed by 26 letters and numbers) from your Paddle receipt email." };
  }
  if (status === 202 || error === "not_paid" || error === "pending") {
    return { kind: "not_paid", title: "Payment not confirmed", message: "Paddle has not confirmed this payment yet. If you just paid, wait a minute and try again. If the payment did not go through, no file is available for this order." };
  }
  if (status === 403 || error === "not_templateshop") {
    return { kind: "not_template", title: "Not a template order", message: "This order is not for a reseller template, so there is no template download for it. SoldMargin subscriptions are managed from your account." };
  }
  if (status === 400) {
    return { kind: "invalid", title: "Check your details", message: error === "invalid_email" ? "That email address does not look right. Correct it or leave it blank." : "That order reference is not valid. It should start with txn_ followed by 26 letters and numbers." };
  }
  if (status === 429) {
    return { kind: "rate_limited", title: "Too many attempts", message: "Too many download requests were made in a short time. Please wait a few minutes and try again." };
  }
  return { kind: "error", title: "Download not available yet", message: (data && data.message) || "We could not prepare the download yet. Try again in a moment, or email chancewhiting99@gmail.com with your order reference." };
}
