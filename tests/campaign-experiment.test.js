import test from "node:test";
import assert from "node:assert/strict";
import { recommendNextExperiment } from "../src/campaign-experiment.js";

test("does not infer a funnel diagnosis from missing counts", () => {
  const result = recommendNextExperiment({ landing_visits: 200, clicks: 20, leads: 5 });
  assert.equal(result.status, "insufficient_data");
  assert.deepEqual(result.missing, ["orders"]);
  assert.equal(result.experiment, null);
});

test("rejects invalid count values", () => {
  const result = recommendNextExperiment({ landing_visits: 200, clicks: -1, leads: 5, orders: 2 });
  assert.equal(result.status, "invalid_data");
  assert.ok(result.missing.includes("clicks"));
});

test("does not diagnose a small sample", () => {
  const result = recommendNextExperiment({ landing_visits: 60, clicks: 1, leads: 0, orders: 0 });
  assert.equal(result.status, "collecting_evidence");
  assert.match(result.experiment.minimumWindow, /7 days/);
});

test("suggests CTA test when click rate is low with a sufficient sample", () => {
  const result = recommendNextExperiment({ landing_visits: 500, clicks: 10, leads: 5, orders: 1 });
  assert.equal(result.status, "experiment_ready");
  assert.match(result.experiment.focus, /Message-to-destination/);
  assert.match(result.evidence, /owner-entered/);
});

test("suggests lead capture test when click engagement is present but lead capture is low", () => {
  const result = recommendNextExperiment({ landing_visits: 500, clicks: 100, leads: 10, orders: 4 });
  assert.match(result.experiment.focus, /Lead capture/);
  assert.match(result.experiment.guardrail, /Consent/);
});

test("suggests post-click journey test when order rate is low", () => {
  const result = recommendNextExperiment({ landing_visits: 500, clicks: 100, leads: 60, orders: 2 });
  assert.match(result.experiment.focus, /Post-click/);
});

test("does not claim causation or verified segment behavior", () => {
  const result = recommendNextExperiment({ landing_visits: 500, clicks: 100, leads: 60, orders: 15 });
  assert.match(result.evidence, /not proof of cause/);
  assert.match(result.evidence, /not a customer-segment analysis/);
});
