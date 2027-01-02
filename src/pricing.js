import { createClient } from "@supabase/supabase-js";
import { createSupabaseFetch } from "./supabase-fetch.js";
import { createPaddleCheckoutOpener, initializePaddle as initializePaddleSdk } from "./paddle-checkout.js";
import { trackFunnelEvent, pageViewEventFor, currentFirstTouch, checkoutAttribution } from "./analytics.js";
import { LAUNCH_EXPIRES_AT, launchOfferActive, firstMonthPrices } from "./launch-offer.js";
import { clearCheckoutIntent, intentFromSearch, loginPath, planLabel, planName, saveCheckoutIntent } from "./checkout-return.js";

const APP_URL = window.location.origin;
const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL;
const db = createClient(
  SUPABASE_URL,
  import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY || import.meta.env.VITE_SUPABASE_ANON_KEY,
  { global: { fetch: createSupabaseFetch(SUPABASE_URL) } }
);
const openCheckout = createPaddleCheckoutOpener();
const tiers = [
  { name: "Starter", key: "starter", description: "A practical first campaign workflow.", features: ["5 complete campaign kits each calendar month", "Growth Studio planning and readiness checks", "Private saved campaign drafts", "Margin-safe promotion planner", "Manual Growth Scorecard"] },
  { name: "Pro", key: "pro", description: "A repeatable campaign engine for growing sellers.", features: ["25 complete campaign kits each calendar month (instead of 5)", "All Starter planning and draft features", "Buyer and offer briefs", "Landing-page, email and social drafts", "Seven-day launch plan and follow-up blueprint"] },
  { name: "Advanced", key: "advanced", description: "More campaign capacity for an active growth team.", features: ["100 complete campaign kits each calendar month (instead of 25)", "All Pro features", "Private campaign library and billing portal"] }
];
const priceIds = {};
let countryCode = null;
let paddleInitialized = false;
let signedInUser = null;
const returnedIntent = intentFromSearch(window.location.search, true);
let interval = returnedIntent?.interval || "month";
let previews = new Map();
let previewCurrency = "USD";
let launchAvailable = null;
const launchBanner = document.querySelector("#launch-offer");
const launchDetails = document.querySelector("#launch-offer-details");

function updateLaunchBanner() {
  if (!launchBanner) return;
  launchBanner.hidden = !launchOfferActive(launchAvailable);
  if (launchDetails) {
    launchDetails.textContent = interval === "year"
      ? "Plans only. Enter LAUNCH50 at checkout for yearly plans; it is not applied automatically. Tax is extra."
      : "Plans only. Applied automatically to monthly plans at checkout. Tax is extra.";
  }
}

function priceMarkup(tier, preview) {
  const amount = preview?.formattedTotals?.subtotal || "Loading local price…";
  const offer = interval === "month" && launchOfferActive(launchAvailable) && preview
    ? firstMonthPrices(preview, tier.key, previewCurrency) : null;
  if (offer) {
        return '<div class="price" data-price-for="' + escapeHtml(tier.key) + '">' + escapeHtml(offer.first) +
      ' <small>first month</small></div><p class="launch-regular">then ' + escapeHtml(amount) +
      ' / month, plus applicable tax</p>';
  }
  return '<div class="price" data-price-for="' + escapeHtml(tier.key) + '">' + escapeHtml(amount) +
    ' <small>' + (interval === "month" ? "/ month" : "/ year") + '</small></div>';
}

function removeLaunchOffer() {
  launchAvailable = false;
  updateLaunchBanner();
  for (const el of app.querySelectorAll(".launch-regular")) {
    const price = el.previousElementSibling;
    const tier = tiers.find(t => t.key === price?.dataset.priceFor);
    const preview = tier ? previews.get(priceIds[tier.key + "_" + interval]) : null;
    if (price && preview) {
      price.textContent = preview.formattedTotals.subtotal + " ";
      const small = document.createElement("small");
      small.textContent = "/ month";
      price.append(small);
    }
    el.remove();
  }
}

const app = document.querySelector("#pricing-app");
const status = message => { const el = document.querySelector("#pricing-status"); if (el) el.textContent = message; };
const escapeHtml = value => String(value ?? "").replace(/[&<>"']/g, ch => ({ "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;" }[ch]));

function render() {
  updateLaunchBanner();
  app.innerHTML = `
    <div class="billing-switch" role="group" aria-label="Billing interval">
      <button type="button" data-interval="month" aria-pressed="${interval === "month"}" class="${interval === "month" ? "selected" : ""}">Monthly</button>
      <button type="button" data-interval="year" aria-pressed="${interval === "year"}" class="${interval === "year" ? "selected" : ""}">Yearly <span>Save 2 months</span></button>
    </div>
    <div class="plans pricing-plans">
      ${tiers.map(tier => {
        const id = priceIds[tier.key + "_" + interval];
        const preview = id ? previews.get(id) : null;
        const amount = preview?.formattedTotals?.subtotal || "Loading local price…";
        const unit = interval === "month" ? "/ month" : "/ year";
        return `<section class="plan ${tier.key === "pro" ? "pro" : ""}">
          <div class="plan-kicker">${tier.key === "pro" ? "MOST POPULAR" : tier.key === "advanced" ? "HIGH CAPACITY" : "GET STARTED"}</div>
          <h2>${tier.name}</h2><p>${tier.description}</p>
          <div class="price" data-price-for="${tier.key}">${escapeHtml(amount)} <small>${unit}</small></div>
          <ul>${tier.features.map(feature => `<li>${escapeHtml(feature)}</li>`).join("")}</ul>
          <button type="button" class="subscribe-button ${tier.key === "pro" ? "primary" : ""}" data-plan="${tier.key}" ${!id ? "disabled" : ""}>${signedInUser ? "Subscribe to " + tier.name : "Sign in to subscribe"}</button>
        </section>`;
      }).join("")}
    </div>
    <p class="pricing-footnote">Prices are localized by Paddle. The displayed price is Paddle’s localized subtotal estimate; final tax and payment details are confirmed in checkout. Campaign kits are editable drafts and require your review. Some provider-backed capabilities require configured third-party credentials. SoldMargin does not send messages, publish posts, connect a store or guarantee business results.</p>`;
  app.querySelectorAll("[data-interval]").forEach(button => button.addEventListener("click", async () => {
    interval = button.dataset.interval;
    render();
  }));
  app.querySelectorAll("[data-plan]").forEach(button => button.addEventListener("click", () => subscribe(button)));
}

async function loadConfiguration() {
  const { data, error } = await db.functions.invoke("paddle-pricing-config", { body: {} });
  if (error || !data?.price_ids) throw new Error(data?.error || error?.message || "Paddle pricing is not configured yet.");
  Object.assign(priceIds, data.price_ids);
  launchAvailable = typeof data.launch_offer_available === "boolean" ? data.launch_offer_available : null;
  countryCode = typeof data.country_code === "string" && /^[A-Z]{2}$/.test(data.country_code) && data.country_code !== "OT"
    ? data.country_code : null;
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

async function loadPreviews() {
  await initializePaddle();
  const items = Object.values(priceIds)
    .filter(id => typeof id === "string" && /^pri_[a-z0-9]{26}$/i.test(id))
    .map(priceId => ({ priceId, quantity: 1 }));
  if (items.length !== 6) throw new Error("All six Paddle Live recurring price IDs must be configured before localized pricing can be shown.");

  // PricePreview supports multiple prices and billing cycles in one pricing-page request.
  const request = { items };
  if (countryCode) request.address = { countryCode };
  const result = await window.Paddle.PricePreview(request);
  const lineItems = result?.data?.details?.lineItems;
  if (!Array.isArray(lineItems) || lineItems.length !== 6) {
    throw new Error("Paddle did not return all six localized price previews.");
  }
  previewCurrency = result?.data?.currencyCode || "USD";
  previews = new Map(lineItems.map(item => [item.price?.id, item]));
  if (items.some(({ priceId }) => !previews.get(priceId)?.formattedTotals?.subtotal)) {
    throw new Error("Paddle did not return a valid localized total for every plan.");
  }
}

async function subscribe(button) {
  if (!signedInUser) {
    const intent = { plan: button.dataset.plan, interval };
    saveCheckoutIntent(intent);
    window.location.assign(loginPath(intent));
    return;
  }
  const plan = button.dataset.plan;
  const selectedPriceId = priceIds[plan + "_" + interval];
  if (!selectedPriceId || !previews.has(selectedPriceId)) { status("This plan’s localized Paddle price is unavailable. Refresh and try again."); return; }
  button.disabled = true;
  const previous = button.textContent;
  button.textContent = "Preparing secure checkout…";
  try {
    // First-touch campaign tags go to the server, which merges them into the Paddle transaction's custom_data.
    const attribution = checkoutAttribution(currentFirstTouch());
    const { data, error } = await db.functions.invoke("paddle-checkout", { body: { plan, interval, attribution } });
    if (error || !data?.transaction_id) throw new Error(data?.error || error?.message || "Paddle could not prepare checkout.");
    openCheckout({
      paddle: window.Paddle,
      clientToken: import.meta.env.VITE_PADDLE_CLIENT_TOKEN,
      transactionId: data.transaction_id,
      customerEmail: signedInUser.email,
      successUrl: APP_URL + "/welcome",
      onEvent: event => {
        if (event?.name === "checkout.completed") trackFunnelEvent("checkout_completed");
        if (event?.name === "checkout.completed") status("Payment received by Paddle. SoldMargin will activate your plan after the signed subscription webhook is verified.");
        if (event?.name === "checkout.error") status("Paddle reported a checkout error. No paid access is granted until the signed subscription event is verified.");
      }
    });
    button.textContent = "Paddle Checkout opened";
    trackFunnelEvent("checkout_opened");
    status("Secure one-page checkout opened. Your plan activates after Paddle’s signed subscription event is processed.");
    if (data.offer_unavailable) {
      removeLaunchOffer();
      status("The launch offer could not be applied. Secure checkout opened at the regular price.");
    }
  } catch (error) {
    status(error.message || "Checkout could not be opened.");
    button.disabled = false;
    button.textContent = previous;
  }
}

async function start() {
  try {
    const { data } = await db.auth.getUser();
    signedInUser = data?.user || null;
    await loadConfiguration();
    await loadPreviews();
    render();
    if (signedInUser && returnedIntent) {
      clearCheckoutIntent();
      status("You are signed in. Select Subscribe to " + planName(returnedIntent) + " to continue with " + planLabel(returnedIntent) + ".");
    } else {
      status(countryCode ? "Localized pricing for " + countryCode + "." : "Paddle is automatically detecting your location for localized pricing.");
    }
  } catch (error) {
    render();
    status(error.message || "Pricing is temporarily unavailable.");
  }
}
start();
{
  const viewEvent = pageViewEventFor(window.location.pathname);
  if (viewEvent) trackFunnelEvent(viewEvent);
}

updateLaunchBanner();
function checkLaunchExpiry() {
  const remaining = LAUNCH_EXPIRES_AT - Date.now();
  if (remaining <= 0) {
    removeLaunchOffer();
    return;
  }
  setTimeout(checkLaunchExpiry, Math.min(remaining, 2147483647));
}
checkLaunchExpiry();
document.addEventListener("visibilitychange", updateLaunchBanner);
