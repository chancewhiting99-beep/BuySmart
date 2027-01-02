let paddleInitialized = false;
let activeEventCallback = () => {};

export function initializePaddle(paddle, clientToken, onEvent = () => {}) {
  if (!paddle || typeof paddle.Initialize !== "function" ||
      typeof paddle.Checkout?.open !== "function" || typeof paddle.PricePreview !== "function") {
    throw new Error("Paddle.js has not loaded. Refresh the page and try again.");
  }
  if (typeof clientToken !== "string" || !clientToken.startsWith("live_")) {
    throw new Error("Paddle Live client-side token is not configured. Checkout remains unavailable.");
  }
  activeEventCallback = typeof onEvent === "function" ? onEvent : () => {};
  if (!paddleInitialized) {
    paddle.Initialize({ token: clientToken, eventCallback: event => activeEventCallback(event) });
    paddleInitialized = true;
  }
}

export function createPaddleCheckoutOpener() {
  return ({ paddle, clientToken, transactionId, customerEmail, successUrl, onEvent }) => {
    if (!paddle || typeof paddle.Checkout?.open !== "function") {
      throw new Error("Paddle.js has not loaded. Refresh the page and try again.");
    }
    if (typeof transactionId !== "string" || !/^txn_[a-z0-9]{26}$/i.test(transactionId)) {
      throw new Error("Paddle returned an invalid transaction reference. No checkout was opened.");
    }
    if (typeof customerEmail !== "string" || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(customerEmail)) {
      throw new Error("A verified signed-in customer email is required before checkout.");
    }
    let success;
    try { success = new URL(successUrl); } catch { throw new Error("Checkout success URL is invalid."); }
    if (success.protocol !== "https:" || success.pathname !== "/welcome" || success.origin !== "https://buy-smart-s6np.onrender.com") {
      throw new Error("Checkout success URL must be the secure SoldMargin welcome page.");
    }
    initializePaddle(paddle, clientToken, onEvent);
    paddle.Checkout.open({
      transactionId,
      customer: { email: customerEmail },
      settings: { displayMode: "overlay", variant: "one-page", successUrl: success.href },
    });
  };
}
