const finiteNonNegative = value => Number.isFinite(Number(value)) && Number(value) >= 0;
const wholeNonNegative = value => finiteNonNegative(value) && Number.isInteger(Number(value));

/**
 * Produces one conservative, reversible campaign experiment from owner-entered
 * scorecard data. Thresholds are heuristics, not industry benchmarks or causal claims.
 */
export function recommendNextExperiment(metrics = {}) {
  const requiredCounts = ["landing_visits", "clicks", "leads", "orders"];
  const missing = requiredCounts.filter(key => metrics[key] === undefined || metrics[key] === null || metrics[key] === "");
  if (missing.length) {
    return {
      status: "insufficient_data",
      evidence: "Manual scorecard data is incomplete.",
      missing,
      recommendation: "Complete the missing campaign counts before diagnosing the funnel.",
      experiment: null
    };
  }
  const invalid = requiredCounts.filter(key => !wholeNonNegative(metrics[key]));
  if (invalid.length) {
    return {
      status: "invalid_data",
      evidence: "One or more campaign counts are invalid.",
      missing: invalid,
      recommendation: "Correct the invalid counts before using a funnel diagnosis.",
      experiment: null
    };
  }
  const visits = Number(metrics.landing_visits);
  const clicks = Number(metrics.clicks);
  const leads = Number(metrics.leads);
  const orders = Number(metrics.orders);
  if (visits === 0) {
    return {
      status: "insufficient_data",
      evidence: "There are no recorded landing-page visits.",
      missing: ["landing_visits"],
      recommendation: "Verify the traffic denominator and event definitions before changing the campaign.",
      experiment: null
    };
  }
  const rates = {
    clickThrough: clicks / visits,
    leadCapture: leads / visits,
    visitToOrder: orders / visits
  };
  const smallSample = visits < 100;
  let focus, hypothesis, change, primaryMetric, guardrail;
  if (smallSample) {
    return {
      status: "collecting_evidence",
      evidence: visits + " manually reported visits; fewer than the 100-visit heuristic used by this preview.",
      rates,
      recommendation: "Keep the campaign stable and collect a larger, consistently measured sample before diagnosing a funnel leak.",
      experiment: {
        focus: "Measurement and sample collection",
        hypothesis: "A larger, consistently measured sample will make the largest funnel friction point easier to distinguish.",
        change: "Do not change multiple campaign elements. Verify event definitions and collect at least 100 visits across a comparable period.",
        primaryMetric: "Landing visits and the existing funnel event counts",
        guardrail: "Keep spend and offer unchanged; investigate any tracking discrepancy.",
        minimumWindow: "At least 7 days and 100 visits, whichever takes longer",
        stopCondition: "Stop and repair measurement if counts are duplicated, missing, or use mismatched periods."
      }
    };
  }
  if (rates.clickThrough < 0.05) {
    focus = "Message-to-destination engagement";
    hypothesis = "The campaign message or call to action may not make the next step clear or compelling.";
    change = "Test one clearer, benefit-led call to action while keeping the audience, offer and destination unchanged.";
    primaryMetric = "Product clicks per landing-page visit";
    guardrail = "Orders per visit and bounce/exit signals, if reliably available";
  } else if (rates.leadCapture < 0.05 && leads < visits) {
    focus = "Lead capture";
    hypothesis = "The value exchange or lead form may create too much friction for visitors.";
    change = "Test one concise explanation of the opt-in benefit and reduce nonessential form fields; keep consent language clear.";
    primaryMetric = "Verified, consented leads per landing-page visit";
    guardrail = "Consent quality, unsubscribe/complaint signals and order rate";
  } else if (rates.visitToOrder < 0.01) {
    focus = "Post-click purchase journey";
    hypothesis = "Visitors may need clearer product proof, total-cost information or checkout reassurance.";
    change = "Test one trust or purchase-clarity improvement on the destination page; keep traffic and offer stable.";
    primaryMetric = "Orders per landing-page visit";
    guardrail = "Refunds, cancellations and contribution before product cost";
  } else {
    focus = "Controlled offer or creative iteration";
    hypothesis = "The current funnel does not show an obvious severe leak under these simple heuristics; a controlled variant may reveal an improvement.";
    change = "Test one new creative angle or offer presentation against the current version, changing only one variable.";
    primaryMetric = "Orders per landing-page visit";
    guardrail = "Contribution before product cost, refunds and campaign spend";
  }
  return {
    status: "experiment_ready",
    evidence: "Based on " + visits + " owner-entered landing visits. This is a heuristic diagnosis, not proof of cause and not a customer-segment analysis.",
    rates,
    recommendation: "Run one small, reversible test focused on " + focus.toLowerCase() + ".",
    experiment: {
      focus, hypothesis, change, primaryMetric, guardrail,
      minimumWindow: "At least 7 days and 100 visits, whichever takes longer",
      stopCondition: "Stop if tracking becomes inconsistent, consent or customer safety is affected, or the guardrail materially worsens."
    }
  };
}
