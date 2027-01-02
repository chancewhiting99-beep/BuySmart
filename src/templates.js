import { initializePaddle } from "./paddle-checkout.js";
import {
  EMAIL_PATTERN, TEMPLATE_PRODUCTS, TRANSACTION_ID_PATTERN, describeDownloadResponse, downloadRequestUrl,
  normalizeTransactionId, templateCheckoutOptions,
} from "./templates-catalog.js";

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

// Shared by /templates/success and /templates/download. Calls templateshop-download,
// which checks the transaction with Paddle before returning a signed link.
function createDownloadChecker({ txn, email, retryWhilePending }) {
  const titleEl = document.getElementById("statusTitle");
  const msgEl = document.getElementById("statusMsg");
  const linkEl = document.getElementById("downloadLink");
  const retryBtn = document.getElementById("retryBtn");
  const refEl = document.getElementById("orderRef");
  if (refEl) refEl.textContent = "Order reference: " + txn;
  const show = (title, message) => { if (titleEl) titleEl.textContent = title; if (msgEl) msgEl.textContent = message; };
  let attempts = 0;

  async function check() {
    attempts++;
    if (retryBtn) retryBtn.hidden = true;
    if (linkEl) linkEl.hidden = true;
    try {
      const res = await fetch(downloadRequestUrl(txn, email), { cache: "no-store" });
      const data = await res.json().catch(() => ({}));
      const outcome = describeDownloadResponse(res.status, data);
      if (outcome.kind === "ready") {
        show(outcome.title, outcome.message);
        if (linkEl) {
          linkEl.href = data.downloadUrl;
          linkEl.textContent = "Download " + (data.fileName || "file");
          linkEl.hidden = false;
        }
        return;
      }
      if (outcome.kind === "not_paid" && retryWhilePending && attempts < 8) {
        show("Confirming your payment…", "Paddle is finalizing your receipt. Checking again automatically…");
        setTimeout(check, 3000);
        return;
      }
      show(outcome.title, outcome.message);
      if (retryBtn && ["not_paid", "error", "rate_limited"].includes(outcome.kind)) retryBtn.hidden = false;
    } catch {
      show("Connection error", "Could not reach the download server. Click Try again, or email chancewhiting99@gmail.com with your order reference.");
      if (retryBtn) retryBtn.hidden = false;
    }
  }
  if (retryBtn) retryBtn.onclick = check;
  return check;
}

function setupDownloadPage() {
  const box = document.getElementById("downloadBox");
  if (!box) return;
  const txn = normalizeTransactionId(new URLSearchParams(window.location.search).get("txn"));
  const titleEl = document.getElementById("statusTitle");
  const msgEl = document.getElementById("statusMsg");
  if (!TRANSACTION_ID_PATTERN.test(txn)) {
    if (titleEl) titleEl.textContent = "Missing order reference";
    if (msgEl) msgEl.innerHTML = 'Open the download link from your checkout confirmation, or use <a href="/templates/download">Find your template download</a> with the transaction ID from your Paddle receipt.';
    return;
  }
  createDownloadChecker({ txn, retryWhilePending: true })();
}

function setupRecoveryPage() {
  const form = document.getElementById("recoveryForm");
  if (!form) return;
  const result = document.getElementById("recoveryResult");
  const txnInput = document.getElementById("recoveryTxn");
  const emailInput = document.getElementById("recoveryEmail");
  const titleEl = document.getElementById("statusTitle");
  const msgEl = document.getElementById("statusMsg");
  const prefill = normalizeTransactionId(new URLSearchParams(window.location.search).get("txn"));
  if (prefill && txnInput) txnInput.value = prefill;

  function showFormError(title, message) {
    if (result) result.hidden = false;
    if (titleEl) titleEl.textContent = title;
    if (msgEl) msgEl.textContent = message;
    for (const id of ["downloadLink", "retryBtn"]) { const el = document.getElementById(id); if (el) el.hidden = true; }
  }

  form.addEventListener("submit", event => {
    event.preventDefault();
    const txn = normalizeTransactionId(txnInput?.value);
    const email = String(emailInput?.value ?? "").trim().toLowerCase();
    if (!TRANSACTION_ID_PATTERN.test(txn)) {
      showFormError("Check your transaction ID", "Enter the transaction ID from your Paddle receipt email. It starts with txn_ followed by 26 letters and numbers.");
      txnInput?.focus();
      return;
    }
    if (email && (email.length > 254 || !EMAIL_PATTERN.test(email))) {
      showFormError("Check your email", "That email address does not look right. Correct it or leave it blank.");
      emailInput?.focus();
      return;
    }
    if (result) result.hidden = false;
    if (titleEl) titleEl.textContent = "Looking up your order…";
    if (msgEl) msgEl.textContent = "Checking your order with Paddle.";
    createDownloadChecker({ txn, email, retryWhilePending: false })();
  });

  if (prefill && TRANSACTION_ID_PATTERN.test(prefill)) form.requestSubmit();
}

setupBuyButtons();
setupDownloadPage();
setupRecoveryPage();
