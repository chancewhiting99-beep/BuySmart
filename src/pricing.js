import { createClient } from "@supabase/supabase-js";
import { createSupabaseFetch } from "./supabase-fetch.js";
import { createPaddleCheckoutOpener, initializePaddle as initializePaddleSdk } from "./paddle-checkout.js";

const APP_URL = window.location.origin;
const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL;
const db = createClient(
  SUPABASE_URL,
  import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY || import.meta.env.VITE_SUPABASE_ANON_KEY,
  { global: { fetch: createSupabaseFetch(SUPABASE_URL) } }
);
const openCheckout = createPaddleCheckoutOpener();
let priceId = null;
let checkoutEnabled = false;
let paddleInitialized = false;
let signedInUser = null;
let preview = null;

const app = document.querySelector("#pricing-app");
const status = message => { const el = document.querySelector("#pricing-status"); if (el) el.textContent = message; };
const escapeHtml = value => String(value ?? "").replace(/[&<>"']/g, ch => ({ "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;" }[ch]));

function render() {
  const amount = preview?.formattedTotals?.subtotal || "$19.00";
  const canCheckout = checkoutEnabled && Boolean(priceId) && Boolean(preview) && paddleInitialized;
  app.innerHTML = `
    <div class="plans pricing-plans">
      <section class="plan pro">
        <div class="plan-kicker">ONE CLEAR PAID PLAN</div>
        <h2>Pro</h2>
        <p>Complete campaign creation for a growing ecommerce or digital-product business.</p>
        <div class="price" data-price-for="pro">${escapeHtml(amount)} <small>/ month</small></div>
        <ul>
          <li>Complete buyer-focused campaign-kit generation</li>
          <li>Positioning, offer and buyer briefs</li>
          <li>Landing-page, email and social drafts</li>
          <li>Seven-day launch plan and follow-up blueprint</li>
          <li>Private campaign library and editable exports</li>
          <li>Margin-safe promotion planner and manual Growth Scorecard</li>
          <li>CRM &amp; Leads and buyer market insights</li>
        </ul>
        <button type="button" class="subscribe-button primary" id="subscribe-pro" ${canCheckout ? "" : "disabled"}>${!signedInUser ? "Sign in to subscribe" : canCheckout ? "Subscribe to Pro" : "Checkout not available yet"}</button>
      </section>
    </div>
    <p class="pricing-footnote">USD $19 per month, plus any applicable tax shown by Paddle at checkout. Campaign kits are editable drafts and require your review. BUY SMART does not send messages, publish posts, connect a store or guarantee business results.</p>`;
  const button = document.querySelector("#subscribe-pro");
  if (button) button.addEventListener("click", () => subscribe(button));
}

async function loadConfiguration() {
  const { data, error } = await db.functions.invoke("paddle-pricing-config", { body: {} });
  if (error || !data) throw new Error(data?.error || error?.message || "Paddle pricing is not available yet.");
  priceId = typeof data.price_id === "string" && /^pri_[a-z0-9]{26}$/i.test(data.price_id) ? data.price_id : null;
  checkoutEnabled = data.checkout_enabled === true && Boolean(priceId);
}

async function initializePaddle() {
  const token = import.meta.env.VITE_PADDLE_CLIENT_TOKEN;
  if (!token || !token.startsWith("live_")) throw new Error("Paddle Live client token is not configured.");
  if (!window.Paddle) throw new Error("Paddle.js did not load. Refresh the page and try again.");
  if (!paddleInitialized) {
    initializePaddleSdk(window.Paddle, token);
    paddleInitialized = true;
  }
}

async function loadPreview() {
  if (!checkoutEnabled || !priceId) return;
  await initializePaddle();
  const result = await window.Paddle.PricePreview({ items: [{ priceId, quantity: 1 }] });
  const lineItems = result?.data?.details?.lineItems;
  if (!Array.isArray(lineItems) || lineItems.length !== 1 || lineItems[0]?.price?.id !== priceId ||
      !lineItems[0]?.formattedTotals?.subtotal) {
    throw new Error("Paddle did not return a valid Pro price preview.");
  }
  preview = lineItems[0];
}

async function subscribe(button) {
  if (!signedInUser) { window.location.assign("/#/login"); return; }
  if (!checkoutEnabled || !priceId || !preview) {
    status("Pro is $19/month. Secure checkout is not open yet; no payment will be collected.");
    return;
  }
  button.disabled = true;
  const previous = button.textContent;
  button.textContent = "Preparing secure checkout…";
  try {
    const { data, error } = await db.functions.invoke("paddle-checkout", { body: { plan: "pro" } });
    if (error || !data?.transaction_id) throw new Error(data?.error || error?.message || "Paddle could not prepare checkout.");
    openCheckout({
      paddle: window.Paddle,
      clientToken: import.meta.env.VITE_PADDLE_CLIENT_TOKEN,
      transactionId: data.transaction_id,
      customerEmail: signedInUser.email,
      successUrl: APP_URL + "/welcome",
      onEvent: event => {
        if (event?.name === "checkout.completed") status("Payment received by Paddle. BUY SMART will activate Pro after the signed subscription webhook is verified.");
        if (event?.name === "checkout.error") status("Paddle reported a checkout error. No paid access is granted until the signed subscription event is verified.");
      }
    });
    button.textContent = "Paddle Checkout opened";
    status("Secure one-page checkout opened. Pro activates only after Paddle’s signed subscription event is processed.");
  } catch (error) {
    status(error.message || "Checkout could not be opened.");
    button.disabled = false;
    button.textContent = previous;
  }
}

async function start() {
  const { data } = await db.auth.getUser();
  signedInUser = data?.user || null;
  try {
    await loadConfiguration();
    await loadPreview();
    render();
    status(checkoutEnabled ? "Paddle Live Pro price preview loaded. Final tax is confirmed at checkout." : "Pro is $19/month. Checkout is not open yet; no payment will be collected.");
  } catch (error) {
    render();
    status("Pro is $19/month. Checkout is not available yet; no payment will be collected. " + (error.message || ""));
  }
}
start();
