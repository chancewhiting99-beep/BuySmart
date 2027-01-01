export function createPaddleCheckoutOpener() {
  let initialized = false;
  let activeEventCallback = () => {};
  return ({ paddle, clientToken, transactionId, customerEmail, successUrl, onEvent }) => {
    if (!paddle || typeof paddle.Initialize !== "function" ||
        typeof paddle.Checkout?.open !== "function") {
      throw new Error("Paddle.js has not loaded. Refresh the page and try again.");
    }
    if (typeof clientToken !== "string" || !clientToken.startsWith("live_")) {
      throw new Error("Paddle Live client-side token is not configured. Checkout remains unavailable.");
    }
    if (typeof transactionId !== "string" || !/^txn_[a-z0-9]{26}$/i.test(transactionId)) {
      throw new Error("Paddle returned an invalid transaction reference. No checkout was opened.");
    }
    if (typeof customerEmail !== "string" || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(customerEmail)) {
      throw new Error("A verified signed-in customer email is required before checkout.");
    }
    const success = new URL(successUrl);
    if (success.protocol !== "https:" || success.pathname !== "/welcome") {
      throw new Error("Checkout success URL must be the secure BUY SMART welcome page.");
    }
    activeEventCallback = typeof onEvent === "function" ? onEvent : () => {};
    if (!initialized) {
      paddle.Initialize({
        token: clientToken,
        eventCallback: event => activeEventCallback(event),
      });
      initialized = true;
    }
    paddle.Checkout.open({
      transactionId,
      customer: { email: customerEmail },
      settings: {
        displayMode: "overlay",
        variant: "one-page",
        successUrl: success.href,
      },
    });
  };
}
