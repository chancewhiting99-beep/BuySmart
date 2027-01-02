import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { buildConsentLedgerInsert, buildSuppressionLedgerInsert } from "../src/consent-ledger.js";

const base = { userId:"user-1", contactId:"contact-1", channel:"email", purpose:"marketing" };

test("a grant stores the exact supplied disclosure and policy version as owner-recorded evidence", () => {
  const result = buildConsentLedgerInsert({...base, action:"granted", consentText:"I agree to receive marketing emails.", policyVersion:"2027-01"});
  assert.equal(result.error, undefined);
  assert.equal(result.data.consent_text, "I agree to receive marketing emails.");
  assert.equal(result.data.policy_version, "2027-01");
  assert.equal(result.data.source, "manual");
  assert.equal(result.data.action, "granted");
  assert.equal("occurred_at" in result.data, false);
});

test("a withdrawal is appended without inventing a new consent grant", () => {
  const result = buildConsentLedgerInsert({...base, action:"revoked"});
  assert.equal(result.error, undefined);
  assert.equal(result.data.action, "revoked");
  assert.equal(result.data.consent_text, null);
  assert.equal(result.data.policy_version, null);
});

test("a grant without exact disclosure or policy version is rejected", () => {
  assert.match(buildConsentLedgerInsert({...base, action:"granted", consentText:"", policyVersion:"2027-01"}).error, /exact disclosure/);
  assert.match(buildConsentLedgerInsert({...base, action:"granted", consentText:"I agree.", policyVersion:""}).error, /exact disclosure/);
});

test("unsupported channels, purposes, actions and missing contacts are rejected", () => {
  assert.ok(buildConsentLedgerInsert({...base, contactId:"", action:"granted", consentText:"yes", policyVersion:"v1"}).error);
  assert.ok(buildConsentLedgerInsert({...base, channel:"push", action:"granted", consentText:"yes", policyVersion:"v1"}).error);
  assert.ok(buildConsentLedgerInsert({...base, purpose:"other", action:"granted", consentText:"yes", policyVersion:"v1"}).error);
  assert.ok(buildConsentLedgerInsert({...base, action:"deleted"}).error);
});

test("suppression events support contact-wide and scoped blocks", () => {
  const all = buildSuppressionLedgerInsert({...base, channel:"all", purpose:"", action:"suppressed", reason:"unsubscribe"});
  assert.equal(all.error, undefined);
  assert.equal(all.data.channel, "all");
  assert.equal(all.data.purpose, null);
  assert.equal(all.data.source, "manual");
});

test("a documented manual release requires evidence and preserves the fresh-consent warning", () => {
  const missing = buildSuppressionLedgerInsert({...base, action:"released", reason:"manual_request"});
  assert.match(missing.error, /fresh consent/);
  const released = buildSuppressionLedgerInsert({...base, action:"released", reason:"manual_request", evidence:{note:"Reviewed new affirmative request"}});
  assert.equal(released.error, undefined);
  assert.deepEqual(released.data.evidence, {note:"Reviewed new affirmative request"});
});

test("invalid suppression scopes and reasons are rejected", () => {
  assert.ok(buildSuppressionLedgerInsert({...base, channel:"push", action:"suppressed", reason:"unsubscribe"}).error);
  assert.ok(buildSuppressionLedgerInsert({...base, action:"suppressed", reason:"unknown"}).error);
});

test("CRM renders consent controls, appends ledger events and never offers a send action", async () => {
  const crm = await readFile(new URL("../src/crm.js", import.meta.url), "utf8");
  assert.match(crm, /crm-consent-form/);
  assert.match(crm, /crm-suppression-form/);
  assert.match(crm, /crm_contact_consent_events/);
  assert.match(crm, /crm_contact_suppression_events/);
  assert.match(crm, /\.insert\(built\.data\)/);
  assert.match(crm, /No message was sent/);
  assert.doesNotMatch(crm, /sendEmail|sendSms|dispatchMessage|\.functions\.invoke/);
});
