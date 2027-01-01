// Cancels the Paddle subscription after an approved full refund has revoked Pro.
// BUY SMART uses Paddle Live only, matching paddle-checkout and paddle-portal-session.
const PADDLE_API_BASE = "https://api.paddle.com";

/**
 * @param {any} event
 * @param {any} decision
 */
export function shouldCancelAfterRefund(event, decision) {
  const data = event?.data;
  return ["adjustment.created", "adjustment.updated"].includes(event?.event_type) &&
    decision?.outcome === "process" &&
    decision.revokesPro === true &&
    data?.action === "refund" &&
    data?.status === "approved" &&
    data?.type === "full" &&
    typeof decision.subscriptionId === "string" &&
    /^sub_[a-z0-9]{26}$/i.test(decision.subscriptionId);
}

/**
 * @param {number} status
 * @param {any} error
 */
function isAlreadyCanceledError(status, error) {
  if (status < 400 || status >= 500 || status === 401 || status === 403) return false;
  const code = typeof error?.code === "string" ? error.code : "";
  const detail = typeof error?.detail === "string" ? error.detail : "";
  return code === "subscription_is_canceled_action_invalid" ||
    code === "subscription_already_canceled" ||
    /subscription.{0,40}already cancel+ed|already cancel+ed.{0,20}subscription/i.test(detail);
}

/**
 * Best-effort cancellation. Failures are logged and stored; they do not undo
 * access revocation or cause the webhook to return a retryable error.
 * @param {{
 *   event: any,
 *   decision: any,
 *   apiKey: string | undefined,
 *   supabaseUrl: string,
 *   serviceRoleKey: string,
 *   fetchImpl?: typeof fetch,
 *   logger?: Pick<Console, "error" | "warn">
 * }} options
 */
export async function cancelSubscriptionAfterRefund(options) {
  const { event, decision, apiKey, supabaseUrl, serviceRoleKey } = options;
  if (!shouldCancelAfterRefund(event, decision)) return { status: "skipped" };

  const fetchImpl = options.fetchImpl ?? fetch;
  const logger = options.logger ?? console;
  const subscriptionId = decision.subscriptionId;
  const context = {
    subscription_id: subscriptionId,
    adjustment_id: decision.adjustmentId,
    event_id: event.event_id,
  };

  /** @param {string} name @param {Record<string, unknown>} body */
  async function rpc(name, body) {
    const response = await fetchImpl(supabaseUrl + "/rest/v1/rpc/" + name, {
      method: "POST",
      headers: {
        apikey: serviceRoleKey,
        authorization: "Bearer " + serviceRoleKey,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        p_subscription_id: subscriptionId,
        p_adjustment_id: decision.adjustmentId,
        p_event_id: event.event_id,
        ...body,
      }),
      signal: AbortSignal.timeout(5000),
    });
    if (!response.ok) throw new Error(name + " returned HTTP " + response.status);
    return response;
  }

  /** @type {string} */
  let status = "failed";
  /** @type {string | null} */
  let error = null;
  /** @type {number | null} */
  let httpStatus = null;

  try {
    let begin = "cancel";
    try {
      const response = await rpc("begin_paddle_refund_cancellation", {});
      begin = await response.json();
    } catch {
      // Still attempt cancellation so a recording outage does not leave the
      // customer subscribed. Paddle rejects a second cancellation safely.
      logger.error("Paddle refund cancellation: could not read cancellation state", context);
    }

    if (begin === "already_canceled") return { status: "already_canceled" };
    if (begin !== "cancel") {
      error = begin === "not_suspended" ? "subscription_not_suspended" : "unexpected_cancellation_state";
    } else if (!apiKey) {
      error = "missing_PADDLE_API_KEY";
    } else {
      const response = await fetchImpl(
        PADDLE_API_BASE + "/subscriptions/" + encodeURIComponent(subscriptionId) + "/cancel",
        {
          method: "POST",
          headers: {
            Authorization: "Bearer " + apiKey,
            "Paddle-Version": "1",
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ effective_from: "immediately" }),
          signal: AbortSignal.timeout(10000),
        },
      );
      httpStatus = response.status;
      const payload = await response.json().catch(() => null);
      if (response.ok) {
        if (payload?.data?.status === "canceled" &&
            (payload.data.id == null || payload.data.id === subscriptionId)) {
          status = "canceled";
        } else {
          error = "unexpected_paddle_response";
        }
      } else if (isAlreadyCanceledError(response.status, payload?.error)) {
        status = "already_canceled";
      } else {
        const code = payload?.error?.code;
        error = typeof code === "string" && /^[a-z0-9_]{1,100}$/i.test(code)
          ? "paddle_error_" + code
          : "paddle_http_" + response.status;
      }
    }
  } catch (cause) {
    error = cause instanceof Error && (cause.name === "TimeoutError" || cause.name === "AbortError")
      ? "paddle_timeout"
      : "paddle_request_failed";
  }

  if (status === "failed") {
    logger.error("Paddle refund cancellation failed; manual review required", {
      ...context, error, http_status: httpStatus,
    });
  }

  try {
    await rpc("record_paddle_refund_cancellation", {
      p_status: status,
      p_error: error,
      p_http_status: httpStatus,
    });
  } catch {
    logger.error("Paddle refund cancellation: could not record result", {
      ...context, status, error, http_status: httpStatus,
    });
  }
  return { status, error, httpStatus };
}
