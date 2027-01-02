import test from "node:test";
import assert from "node:assert/strict";
import { evaluateMarketingEligibility } from "../src/consent-eligibility.js";

const now = "2027-01-01T12:00:00.000Z";
const contact = { id: "contact-1", user_id: "user-1", email: "buyer@example.com", phone: "+15555550123" };
const grant = (overrides = {}) => ({
  id: "consent-1", user_id: "user-1", contact_id: "contact-1",
  channel: "email", purpose: "marketing", action: "granted",
  consent_text: "I agree to receive marketing emails.", policy_version: "2027-01",
  occurred_at: now, ...overrides
});
const evaluate = (overrides = {}) => evaluateMarketingEligibility({
  userId: "user-1", contact, channel: "email", purpose: "marketing",
  consentEvents: [grant()], suppressionEvents: [], ...overrides
});

test("a matching, evidenced grant is eligible", () => {
  assert.equal(evaluate().eligible, true);
  assert.equal(evaluate().reason, "eligible");
});

test("a CRM contact or website inquiry without consent is ineligible", () => {
  assert.equal(evaluate({ consentEvents: [] }).reason, "no_current_consent");
});

test("consent is isolated by channel and purpose", () => {
  assert.equal(evaluate({ channel: "sms" }).reason, "no_current_consent");
  assert.equal(evaluate({ purpose: "transactional" }).reason, "no_current_consent");
});

test("revocation overrides an earlier grant", () => {
  const revoked = grant({ id: "revoke-1", action: "revoked", consent_text: null, policy_version: null,
    occurred_at: "2027-01-01T12:01:00.000Z" });
  assert.equal(evaluate({ consentEvents: [grant(), revoked] }).reason, "no_current_consent");
});

test("restrictive consent event wins an exact timestamp tie", () => {
  const revoked = grant({ id: "revoke-1", action: "revoked", consent_text: null, policy_version: null });
  assert.equal(evaluate({ consentEvents: [grant(), revoked] }).reason, "no_current_consent");
});

test("an active channel-wide suppression overrides consent", () => {
  const suppression = { id: "s-1", user_id: "user-1", contact_id: "contact-1",
    channel: "all", purpose: null, action: "suppressed", reason: "complaint",
    source: "provider_webhook", occurred_at: "2027-01-01T12:01:00.000Z" };
  assert.equal(evaluate({ suppressionEvents: [suppression] }).reason, "active_suppression");
});

test("an import cannot release a suppression", () => {
  const suppression = { id: "s-1", user_id: "user-1", contact_id: "contact-1",
    channel: "email", purpose: null, action: "suppressed", reason: "hard_bounce",
    source: "provider_webhook", occurred_at: "2027-01-01T12:00:00.000Z" };
  const release = { ...suppression, id: "s-2", action: "released", source: "import",
    evidence: { imported: true }, occurred_at: "2027-01-01T12:01:00.000Z" };
  assert.equal(evaluate({ suppressionEvents: [suppression, release] }).reason, "suppression_release_unverified");
});

test("a documented manual release can clear a prior suppression", () => {
  const suppression = { id: "s-1", user_id: "user-1", contact_id: "contact-1",
    channel: "email", purpose: null, action: "suppressed", reason: "unsubscribe",
    source: "provider_webhook", occurred_at: "2027-01-01T12:00:00.000Z" };
  const release = { ...suppression, id: "s-2", action: "released", source: "manual",
    evidence: { review: "fresh affirmative request" }, occurred_at: "2027-01-01T12:01:00.000Z" };
  const freshGrant = grant({ id: "fresh-consent", occurred_at: "2027-01-01T12:02:00.000Z" });
  assert.equal(evaluate({ consentEvents: [grant(), freshGrant], suppressionEvents: [suppression, release] }).eligible, true);
});


test("a narrow release cannot clear a broader global suppression", () => {
  const globalBlock = { id: "global", user_id: "user-1", contact_id: "contact-1",
    channel: "all", purpose: null, action: "suppressed", reason: "unsubscribe",
    source: "provider_webhook", occurred_at: "2027-01-01T12:00:00.000Z" };
  const narrowRelease = { id: "narrow", user_id: "user-1", contact_id: "contact-1",
    channel: "email", purpose: "marketing", action: "released", reason: "manual_request",
    source: "manual", evidence: { review: "new permission" }, occurred_at: "2027-01-01T12:01:00.000Z" };
  assert.equal(evaluate({ suppressionEvents: [globalBlock, narrowRelease] }).reason, "active_suppression");
});

test("a channel-wide release cannot clear a purpose-wide suppression", () => {
  const purposeBlock = { id: "purpose", user_id: "user-1", contact_id: "contact-1",
    channel: "all", purpose: "marketing", action: "suppressed", reason: "legal_requirement",
    source: "manual", occurred_at: "2027-01-01T12:00:00.000Z" };
  const channelRelease = { id: "channel-release", user_id: "user-1", contact_id: "contact-1",
    channel: "email", purpose: null, action: "released", reason: "manual_request",
    source: "manual", evidence: { review: "checked" }, occurred_at: "2027-01-01T12:01:00.000Z" };
  assert.equal(evaluate({ suppressionEvents: [purposeBlock, channelRelease] }).reason, "active_suppression");
});

test("a manual suppression release without fresh consent remains blocked", () => {
  const suppression = { id: "s-1", user_id: "user-1", contact_id: "contact-1",
    channel: "email", purpose: null, action: "suppressed", reason: "unsubscribe",
    source: "provider_webhook", occurred_at: "2027-01-01T12:00:00.000Z" };
  const release = { ...suppression, id: "s-2", action: "released", source: "manual",
    evidence: { review: "checked" }, occurred_at: "2027-01-01T12:01:00.000Z" };
  assert.equal(evaluate({ suppressionEvents: [suppression, release] }).reason, "fresh_consent_required_after_suppression");
});

test("unknown or invalid evidence fails closed", () => {
  assert.equal(evaluate({ consentEvents: [grant({ occurred_at: "not-a-date" })] }).reason, "consent_history_invalid");
  assert.equal(evaluate({ suppressionEvents: [{ user_id: "user-1", contact_id: "contact-1",
    channel: "email", purpose: "marketing", action: "suppressed", occurred_at: "not-a-date" }] }).reason,
    "suppression_history_invalid");
});

test("tenant mismatch and missing destination fail closed", () => {
  assert.equal(evaluate({ contact: { ...contact, user_id: "other-user" } }).reason, "tenant_mismatch");
  assert.equal(evaluate({ contact: { ...contact, email: "" } }).reason, "missing_destination");
});

test("incomplete grant evidence and unsupported scopes fail closed", () => {
  assert.equal(evaluate({ consentEvents: [grant({ consent_text: "" })] }).reason, "consent_evidence_incomplete");
  assert.equal(evaluate({ channel: "push" }).reason, "unsupported_scope");
});

test("migration creates owner-scoped append-only ledgers with explicit grants", async () => {
  const { readFile } = await import("node:fs/promises");
  const migration = await readFile(new URL("../supabase/migrations/20270102060000_consent_suppression_ledgers.sql", import.meta.url), "utf8");
  assert.match(migration, /create table if not exists public\.crm_contact_consent_events/);
  assert.match(migration, /create table if not exists public\.crm_contact_suppression_events/);
  assert.match(migration, /enable row level security/gi);
  assert.match(migration, /revoke all on table public\.crm_contact_consent_events from public, anon, authenticated/i);
  assert.match(migration, /revoke all on table public\.crm_contact_suppression_events from public, anon, authenticated/i);
  assert.match(migration, /grant select, insert on table public\.crm_contact_consent_events to authenticated/i);
  assert.match(migration, /grant select, insert on table public\.crm_contact_suppression_events to authenticated/i);
  assert.match(migration, /source <> 'provider_webhook'/);
  assert.match(migration, /crm_consent_provider_event_uidx/);
  assert.match(migration, /crm_suppression_provider_event_uidx/);
  assert.match(migration, /on delete set null/i);
  assert.doesNotMatch(migration, /grant .*update|grant .*delete/i);
});


test("server-side eligibility RPC is read-only, fail-closed and service-role-only", async () => {
  const { readFile } = await import("node:fs/promises");
  const migration = await readFile(new URL("../supabase/migrations/20270102070000_crm_contact_eligibility_rpc.sql", import.meta.url), "utf8");
  assert.ok(migration.includes("create or replace function public.evaluate_crm_contact_eligibility"));
  assert.ok(migration.includes("security definer"));
  assert.ok(migration.includes("set search_path = pg_catalog"));
  assert.ok(migration.includes("where c.id = p_contact_id"));
  assert.ok(migration.includes("and c.user_id = p_user_id"));
  assert.ok(migration.includes("order by e.occurred_at desc, (e.action = 'revoked') desc"));
  assert.ok(migration.includes("order by e.occurred_at desc, (e.action = 'suppressed') desc"));
  assert.ok(migration.includes("fresh_consent_required_after_suppression"));
  assert.ok(migration.includes("grant execute on function public.evaluate_crm_contact_eligibility(uuid, uuid, text, text)"));
  assert.ok(migration.includes("to service_role"));
  assert.ok(migration.includes("from public, anon, authenticated"));
  assert.ok(!migration.includes("to authenticated;"));
  assert.ok(!/\\b(send|dispatch|schedule)_/i.test(migration));
});

test("feature migrations are versioned after the current production and staged-index baseline", async () => {
  const { readdir } = await import("node:fs/promises");
  const files = await readdir(new URL("../supabase/migrations/", import.meta.url));
  const expected = [
    "20270102030000_growth_campaign_economics.sql",
    "20270102040000_first_order_outcomes.sql",
    "20270102050000_first_order_contribution.sql",
    "20270102060000_consent_suppression_ledgers.sql",
    "20270102070000_crm_contact_eligibility_rpc.sql"
  ];
  for (const file of expected) assert.ok(files.includes(file), file);
  const versions = expected.map(file => file.slice(0, 14));
  assert.deepEqual(versions, [...versions].sort());
  assert.ok(versions.every(version => version > "20270102020000"));
});
