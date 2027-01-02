const ALLOWED_CHANNELS = new Set(["email", "sms"]);
const ALLOWED_PURPOSES = new Set(["marketing", "transactional", "service_update"]);

const nonEmpty = value => typeof value === "string" && value.trim().length > 0;
const timestamp = value => {
  const parsed = Date.parse(value);
  return Number.isFinite(parsed) ? parsed : null;
};
const isObject = value => value !== null && typeof value === "object" && !Array.isArray(value);

function latestRelevant(events, predicate) {
  const relevant = events.filter(predicate);
  if (relevant.some(event => timestamp(event.occurred_at) === null)) {
    return { invalid: true, event: null };
  }
  if (!relevant.length) return { invalid: false, event: null };
  const newest = Math.max(...relevant.map(event => timestamp(event.occurred_at)));
  const tied = relevant.filter(event => timestamp(event.occurred_at) === newest);
  // Any restrictive event wins a timestamp tie.
  const restrictive = tied.find(event => event.action === "revoked" || event.action === "suppressed");
  return { invalid: false, event: restrictive || tied[0] };
}

/**
 * Fail-closed, read-only authorization decision for one contact/channel/purpose.
 * This function never sends, schedules, or mutates data.
 */
export function evaluateMarketingEligibility({
  userId,
  contact,
  channel,
  purpose,
  consentEvents = [],
  suppressionEvents = []
} = {}) {
  if (!nonEmpty(userId) || !contact || contact.user_id !== userId) {
    return { eligible: false, reason: "tenant_mismatch" };
  }
  if (!ALLOWED_CHANNELS.has(channel) || !ALLOWED_PURPOSES.has(purpose)) {
    return { eligible: false, reason: "unsupported_scope" };
  }
  if (!Array.isArray(consentEvents) || !Array.isArray(suppressionEvents)) {
    return { eligible: false, reason: "evidence_unavailable" };
  }

  const destination = channel === "email" ? contact.email : contact.phone;
  if (!nonEmpty(destination)) {
    return { eligible: false, reason: "missing_destination" };
  }

  const scope = event =>
    event && event.user_id === userId &&
    event.contact_id === contact.id &&
    event.channel === channel && event.purpose === purpose;

  const consent = latestRelevant(consentEvents, scope);
  if (consent.invalid) return { eligible: false, reason: "consent_history_invalid" };
  if (!consent.event || consent.event.action !== "granted") {
    return { eligible: false, reason: "no_current_consent" };
  }
  if (!nonEmpty(consent.event.consent_text) || !nonEmpty(consent.event.policy_version)) {
    return { eligible: false, reason: "consent_evidence_incomplete" };
  }

  const suppressionScope = event =>
    event && event.user_id === userId &&
    event.contact_id === contact.id &&
    (event.channel === channel || event.channel === "all") &&
    (event.purpose === null || event.purpose === undefined || event.purpose === purpose);

  const suppression = latestRelevant(suppressionEvents, suppressionScope);
  if (suppression.invalid) return { eligible: false, reason: "suppression_history_invalid" };
  if (suppression.event) {
    if (suppression.event.action !== "released") {
      return { eligible: false, reason: "active_suppression", suppressionEventId: suppression.event.id ?? null };
    }
    if (suppression.event.source !== "manual" || !isObject(suppression.event.evidence) ||
        Object.keys(suppression.event.evidence).length === 0) {
      return { eligible: false, reason: "suppression_release_unverified" };
    }
  }

  return {
    eligible: true,
    reason: "eligible",
    consentEventId: consent.event.id ?? null,
    suppressionEventId: suppression.event?.id ?? null
  };
}
