import { initializePaddle } from "./paddle-checkout.js";
import { TEMPLATE_PRODUCTS, TRANSACTION_ID_PATTERN, downloadRequestUrl, templateCheckoutOptions } from "./templates-catalog.js";

const SITE_ORIGIN = "https://buy-smart-s6np.onrender.com";
const status = message => { const el = document.querySelector("#templates-status"); if (el) el.textContent = message; };
let paddleReady = false;

function liveToken() {
  const token = import.meta.env.VITE_PADDLE_CLIENT_TOKEN;
  if (!token || !token.startsWith("live_")) throw new Error("Paddle Live client token is not configured.");
  return token;
}

function successPageUrl(txn) {
  return "/templates/success?txn=" + encodeURIComponent(txn);
}

function ensurePaddle() {
  if (paddleReady) return;
  if (!window.Paddle) throw new Error("Paddle.js did not load. Refresh the page and try again.");
  initializePaddle(window.Paddle, liveToken(), event => {
    if (event?.name === "checkout.completed") {
      const txn = event.data?.transaction_id;
      if (typeof txn === "string" && TRANSACTION_ID_PATTERN.test(txn)) window.location.assign(successPageUrl(txn));
    }
  });
  paddleReady = true;
}

function setupBuyButtons() {
  const buttons = document.querySelectorAll("[data-template]");
  if (!buttons.length) return;
  let ready = true;
  try { liveToken(); } catch { ready = false; }
  buttons.forEach(button => {
    const slug = button.dataset.template;
    const product = TEMPLATE_PRODUCTS[slug];
    if (!ready || !product) {
      button.disabled = true;
      return;
    }
    button.addEventListener("click", () => {
      try {
        ensurePaddle();
        window.Paddle.Checkout.open(templateCheckoutOptions(slug, SITE_ORIGIN));
        status("Secure checkout opened for " + product.name + " (" + product.price + ", one-time).");
      } catch (error) {
        status(error.message || "Checkout could not be opened.");
      }
    });
  });
  status(ready ? "Secure Paddle checkout is ready. Choose a template to buy." : "Checkout is temporarily unavailable. Email chancewhiting99@gmail.com for help.");
}

function setupDownloadPage() {
  const box = document.getElementById("downloadBox");
  if (!box) return;
  const txn = (new URLSearchParams(window.location.search).get("txn") || "").trim();
  const titleEl = document.getElementById("statusTitle");
  const msgEl = document.getElementById("statusMsg");
  const linkEl = document.getElementById("downloadLink");
  const retryBtn = document.getElementById("retryBtn");
  const refEl = document.getElementById("orderRef");
  if (refEl && TRANSACTION_ID_PATTERN.test(txn)) refEl.textContent = "Order reference: " + txn;
  const show = (title, message) => { if (titleEl) titleEl.textContent = title; if (msgEl) msgEl.textContent = message; };

  if (!TRANSACTION_ID_PATTERN.test(txn)) {
    show("Missing order reference", "Open the download link from your checkout confirmation, or email chancewhiting99@gmail.com with your receipt.");
    return;
  }

  let attempts = 0;
  async function check() {
    attempts++;
    if (retryBtn) retryBtn.hidden = true;
    try {
      const res = await fetch(downloadRequestUrl(txn));
      const data = await res.json().catch(() => ({}));
      if (res.ok && typeof data.downloadUrl === "string" && data.downloadUrl.startsWith("https://")) {
        show("Your download is ready", (data.productName || "Your template") + " is ready. This private download link expires in 15 minutes; refresh this page anytime for a fresh link.");
        if (linkEl) {
          linkEl.href = data.downloadUrl;
          linkEl.textContent = "Download " + (data.fileName || "file");
          linkEl.hidden = false;
        }
        return;
      }
      if (res.status === 410) {
        show("Order refunded", "This order was refunded, so the download link is no longer active.");
        return;
      }
      if (res.status === 202 && attempts < 8) {
        show("Confirming your payment…", "Paddle is finalizing your receipt. Checking again automatically…");
        setTimeout(check, 3000);
        return;
      }
      show("Your file is almost ready", data.message || "We could not confirm the download yet. Try again in a moment, or email chancewhiting99@gmail.com with your order reference.");
      if (retryBtn) retryBtn.hidden = false;
    } catch {
      show("Connection error", "Could not reach the download server. Click Try again, or email chancewhiting99@gmail.com with your order reference.");
      if (retryBtn) retryBtn.hidden = false;
    }
  }
  if (retryBtn) retryBtn.addEventListener("click", check);
  check();
}

setupBuyButtons();
setupDownloadPage();
