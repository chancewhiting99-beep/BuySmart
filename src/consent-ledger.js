const CHANNELS = new Set(["email", "sms"]);
const PURPOSES = new Set(["marketing", "transactional", "service_update"]);
const SUPPRESSION_CHANNELS = new Set(["email", "sms", "all"]);
const REASONS = new Set(["unsubscribe", "complaint", "hard_bounce", "manual_request", "legal_requirement", "provider_block"]);
const nonEmpty = value => typeof value === "string" && value.trim().length > 0;

export function buildConsentLedgerInsert({ userId, contactId, channel, purpose, action, consentText, policyVersion } = {}) {
  if (!nonEmpty(userId) || !nonEmpty(contactId)) return { error: "Choose a contact from your CRM." };
  if (!CHANNELS.has(channel) || !PURPOSES.has(purpose)) return { error: "Choose a supported channel and purpose." };
  if (!["granted", "revoked"].includes(action)) return { error: "Choose grant or withdrawal." };
  if (action === "granted" && (!nonEmpty(consentText) || !nonEmpty(policyVersion))) {
    return { error: "A consent grant needs the exact disclosure shown to the person and a policy version." };
  }
  return { data: {
    user_id: userId, contact_id: contactId, channel, purpose, action, source: "manual",
    consent_text: action === "granted" ? consentText.trim() : null,
    policy_version: action === "granted" ? policyVersion.trim() : null,
    evidence: { recorded_via: "BUY SMART CRM", entry_method: "owner_recorded" }
  } };
}

export function buildSuppressionLedgerInsert({ userId, contactId, channel, purpose, action, reason, evidence } = {}) {
  if (!nonEmpty(userId) || !nonEmpty(contactId)) return { error: "Choose a contact from your CRM." };
  if (!SUPPRESSION_CHANNELS.has(channel) || (purpose !== null && purpose !== "" && !PURPOSES.has(purpose))) {
    return { error: "Choose a supported suppression scope." };
  }
  if (!["suppressed", "released"].includes(action) || !REASONS.has(reason)) return { error: "Choose a valid action and reason." };
  const evidenceObject = evidence && typeof evidence === "object" && !Array.isArray(evidence) ? evidence : {};
  if (action === "released" && Object.keys(evidenceObject).length === 0) {
    return { error: "A release requires documented review evidence. A release does not restore marketing eligibility without fresh consent." };
  }
  return { data: {
    user_id: userId, contact_id: contactId, channel, purpose: purpose || null, action, reason,
    source: "manual", evidence: evidenceObject
  } };
}
