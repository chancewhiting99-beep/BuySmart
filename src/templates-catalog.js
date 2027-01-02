// One-time reseller template products sold on /templates through Paddle Live.
// Price IDs are public identifiers, not secrets. These are separate from the
// BUY SMART subscription plans and never go through paddle-checkout.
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

export function downloadRequestUrl(txn) {
  return TEMPLATE_DOWNLOAD_ENDPOINT + "?txn=" + encodeURIComponent(txn);
}
