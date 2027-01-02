import { readFileSync } from "node:fs";
import test from "node:test";
import assert from "node:assert/strict";
import { buildGrowthPack, formatGrowthPack, calculatePromoGuardrail, assessOfferClarity, reviewMarketingClaims } from "../src/growth-studio.js";
import { buildGrowthPack as buildServerGrowthPack } from "../supabase/functions/_shared/growth-studio.js";
import { formatGrowthPack as formatBrowserPack, calculatePromoGuardrail as calculateBrowserGuardrail } from "../src/growth-studio-client.js";

const sample = {
  business: "Northstar Goods",
  product: "Checkout Recovery Kit",
  audience: "small ecommerce stores",
  problem: "visitors abandon checkout before paying",
  offer: "Recover more high-intent checkout opportunities",
  proof: "",
  cta: "See the workflow",
  channel: "digital_product"
};

test("builds a coordinated campaign and digital asset kit", () => {
  const pack = buildGrowthPack(sample);
  assert.equal(pack.social.length, 3);
  assert.equal(pack.emails.length, 6);
  assert.ok(pack.emails.some(x => x.sequenceType === "transactional"));
  assert.ok(pack.emails.filter(x => x.sequenceType === "marketing").every(x => /consent|permission/i.test(x.consentRequired)));
  assert.equal(pack.calendar.length, 7);
  assert.equal(pack.automation.length, 5);
  assert.ok(pack.automation.every(x => x.condition && x.ifTrue && x.ifFalse && x.exitConditions && x.exceptionHandling));
  assert.equal(pack.trackingPlan.length, 6);
  assert.match(pack.utmPlan.campaign, /northstar-goods-checkout-recovery-kit/);
  assert.match(pack.digitalAsset.format, /Completed, editable buyer action guide/);
  assert.equal(pack.digitalAsset.steps.length, 6);
  assert.equal(pack.digitalAsset.worksheet.length, 7);
  assert.equal(pack.digitalAsset.checklist.length, 10);
  assert.ok(pack.digitalAsset.steps.every(step => step.instructions.length >= 4));
});

test("does not invent customer proof", () => {
  const pack = buildGrowthPack(sample);
  assert.equal(pack.proof, "");
  assert.equal(pack.proofStatus, "missing");
  assert.equal(pack.landing.proof, null);
  assert.doesNotMatch(pack.landing.subheadline, /Add a real customer result|Do not invent proof/);
  assert.doesNotMatch(pack.social.map(x => x.copy).join(" "), /Do not invent proof|customer result/);
  assert.match(pack.proofNote, /makes no testimonial, customer-result, performance or popularity claim/);
  assert.match(formatGrowthPack(pack), /No proof supplied/);
});

test("uses supplied proof in the assets", () => {
  const pack = buildGrowthPack({ ...sample, proof: "Includes a tested 4-step checklist." });
  assert.equal(pack.landing.proof, "Includes a tested 4-step checklist.");
  assert.match(pack.social[1].copy, /tested 4-step checklist/);
});

test("formats the campaign kit for export", () => {
  const formatted = formatGrowthPack(buildGrowthPack(sample));
  assert.match(formatted, /Landing page package/);
  assert.match(formatted, /Trust and terms to complete/);
  assert.match(formatted, /Email lifecycle drafts/);
  assert.match(formatted, /Completed buyer action guide/);
  assert.match(formatted, /Worksheets/);
  assert.match(formatted, /Worked example/);
  assert.match(formatted, /Completion checklist/);
  assert.match(formatted, /Customer journey and follow-up blueprint/);
  assert.match(formatted, /Seven-day campaign plan/);
  assert.match(formatted, /Draft only/);
});

test("calculates the maximum discount while protecting target contribution", () => {
  const result = calculatePromoGuardrail({
    price: 100, costOfGoods: 35, feeRate: 0.13, shipping: 8,
    otherCosts: 2, targetContribution: 20, plannedDiscountRate: 10
  });
  assert.ok(Math.abs(result.maxDiscountAmount - 25.2873563218) < 0.001);
  assert.ok(Math.abs(result.plannedContribution - 33.3) < 0.001);
  assert.equal(result.safe, true);
});

test("flags a planned discount that falls below target contribution", () => {
  const result = calculatePromoGuardrail({
    price: 100, costOfGoods: 35, feeRate: 0.13, shipping: 8,
    otherCosts: 2, targetContribution: 20, plannedDiscountRate: 30
  });
  assert.equal(result.safe, false);
  assert.ok(result.plannedContribution < result.targetContribution);
});

test("flags offers that miss target contribution even at full price", () => {
  const result = calculatePromoGuardrail({
    price: 100, costOfGoods: 55, feeRate: 0.13, shipping: 8,
    otherCosts: 2, targetContribution: 50, plannedDiscountRate: 0
  });
  assert.equal(result.canMeetTargetAtFullPrice, false);
  assert.equal(result.safe, false);
  assert.equal(result.maxDiscountAmount, 0);
});

test("rejects invalid promotion assumptions", () => {
  assert.throws(() => calculatePromoGuardrail({
    price: 100, costOfGoods: 35, feeRate: 1, shipping: 8,
    otherCosts: 2, targetContribution: 20, plannedDiscountRate: 10
  }), /fee below 100%/);
});


test("creates buyer-specific messaging without inventing buyer facts", () => {
  const pack = buildGrowthPack(sample);
  assert.match(pack.positioning, /small ecommerce stores/);
  assert.match(pack.positioning, /visitors abandon checkout before paying/);
  assert.match(pack.social[0].copy, /For small ecommerce stores: if this sounds familiar/);
  assert.match(pack.emails[1].body, /actual scope, setup required, ongoing effort and total cost/);
  assert.equal(pack.buyerSnapshot.audience, sample.audience);
  assert.ok(pack.buyerSnapshot.unknowns.includes("Exact deliverables and scope"));
});

test("uses optional product details and supplied proof without overstating them", () => {
  const pack = buildGrowthPack({
    ...sample,
    included: "Editable checklist, 4 video lessons",
    differentiator: "Includes a guided setup review",
    proof: "A customer-approved quote from a named case study."
  });
  assert.deepEqual(pack.included, ["Editable checklist", "4 video lessons"]);
  assert.match(pack.landing.bullets.join(" "), /Editable checklist; 4 video lessons/);
  assert.match(pack.landing.bullets.join(" "), /guided setup review/);
  assert.equal(pack.proofStatus, "owner_supplied");
  assert.match(pack.proofNote, /Verify permission, accuracy, context and substantiation/);
  assert.match(pack.social[1].copy, /customer-approved quote/);
  assert.match(pack.emails[0].body, /You asked us to send information/);
});

test("keeps objections unanswered until real product terms are confirmed", () => {
  const pack = buildGrowthPack({ ...sample, objection: "Can I use this with Shopify?" });
  assert.equal(pack.objections.length, 1);
  assert.equal(pack.objections[0].question, "Can I use this with Shopify?");
  assert.match(pack.objections[0].response, /Do not guess/);
  assert.match(pack.objections[0].evidenceNeeded, /requirements/);
});

test("one primary CTA stays consistent across the core assets", () => {
  const pack = buildGrowthPack(sample);
  assert.equal(pack.landing.cta, sample.cta);
  assert.match(pack.social[0].copy, /See the workflow/);
  assert.match(pack.social[2].copy, /See the workflow/);
  assert.match(pack.emails[2].body, /See the workflow/);
});

test("produces a complete practical buyer action guide instead of an outline", () => {
  const pack = buildGrowthPack(sample);
  assert.match(pack.digitalAsset.format, /Completed, editable buyer action guide/);
  assert.match(pack.digitalAsset.introduction, /clear, manageable decision/);
  assert.match(pack.digitalAsset.steps[0].instructions.join(" "), /observed/);
  assert.match(pack.digitalAsset.workedExample.label, /Illustrative example only/);
  assert.match(pack.digitalAsset.safetyNote, /does not promise sales/);
  assert.match(formatGrowthPack(pack), /Decision record template/);
});

test("includes review guardrails and consent-aware automation", () => {
  const pack = buildGrowthPack(sample);
  assert.ok(pack.reviewChecklist.length >= 5);
  assert.match(pack.automation[1].trigger, /affirmative opt-in/);
  assert.match(pack.automation[1].condition, /suppression check passes/);
  assert.match(pack.automation[3].condition, /authentic/);
  assert.match(formatGrowthPack(pack), /\*\*Consent:\*\*/i);
  assert.ok(pack.emails.every(x => x.timing && x.trigger && x.eligibility && x.suppression && x.stopConditions));
  assert.ok(pack.emails.some(x => x.stage.includes("Purchase confirmation") && x.sequenceType === "transactional"));
  assert.match(formatGrowthPack(pack), /Pre-publication review/);
});

test("normalizes control characters and whitespace in user-provided copy", () => {
  const pack = buildGrowthPack({ ...sample, problem: "checkout" + String.fromCharCode(10, 0) + " abandonment" });
  assert.equal(pack.problem, "checkout abandonment");
  assert.doesNotMatch(formatGrowthPack(pack), /\\u0000/);
});


test("frames buyer problems as quoted input rather than forcing awkward grammar", () => {
  const pack = buildGrowthPack(sample);
  assert.match(pack.positioning, /address this problem: “visitors abandon checkout before paying”/);
  assert.match(pack.landing.subheadline, /facing this problem: “visitors abandon checkout before paying”/);
  assert.match(pack.social[0].copy, /For small ecommerce stores: if this sounds familiar/);
  assert.match(pack.emails[1].body, /issue — “visitors abandon checkout before paying” —/);
  assert.match(pack.digitalAsset.promise, /this problem: “visitors abandon checkout before paying”/);
});

test("labels owner-provided outcome wording as a claim that needs substantiation", () => {
  const pack = buildGrowthPack(sample);
  assert.match(pack.offerNote, /owner-provided/);
  assert.match(formatGrowthPack(pack), /Substantiate measurable, comparative or time-bound outcome claims/);
});


test("scores offer detail coverage transparently without presenting it as a sales prediction", () => {
  const report = assessOfferClarity(sample);
  assert.equal(report.total, 10);
  assert.equal(report.score, 6);
  assert.equal(report.checks.find(x => x.key === "proof").status, "missing");
  assert.match(report.disclaimer, /does not measure copy quality, predict conversion or guarantee sales/);
  assert.equal(report.nextPriority, "Deliverables and scope");
});

test("offer detail coverage improves only when actual buyer-facing details are supplied", () => {
  const report = assessOfferClarity({
    ...sample, included: "Setup checklist, 3 guided lessons",
    differentiator: "Includes a live setup review", proof: "Permissioned customer quote",
    objection: "Will it work with Shopify?",
    objectionAnswer: "It supports Shopify stores using the documented checkout event integration.",
    cta: "View the setup guide"
  });
  assert.equal(report.score, 10);
  assert.ok(report.checks.every(x => x.status === "provided_needs_review"));
});

test("uses an owner-supplied objection answer but labels it for verification", () => {
  const pack = buildGrowthPack({
    ...sample, objection: "Will it work with Shopify?",
    objectionAnswer: "It supports Shopify stores using the documented checkout event integration."
  });
  assert.equal(pack.objections[0].response, "It supports Shopify stores using the documented checkout event integration.");
  assert.equal(pack.objections[0].responseStatus, "owner_supplied_needs_verification");
  assert.match(pack.objections[0].evidenceNeeded, /Verify this answer/);
});

test("keeps unanswered objections visibly unanswered when no verified answer is supplied", () => {
  const pack = buildGrowthPack({ ...sample, objection: "Can I cancel anytime?" });
  assert.equal(pack.objections[0].responseStatus, "answer_needed");
  assert.match(pack.objections[0].response, /Do not guess/);
});


test("flags common high-risk marketing claim language without claiming to fact-check it", () => {
  const review = reviewMarketingClaims({
    offer: "Guaranteed to double revenue in 7 days",
    differentiator: "The best checkout tool",
    proof: "Proven to increase conversion by 25%",
    included: "4 video lessons"
  });
  assert.equal(review.status, "review_required");
  assert.ok(review.findings.some(x => x.category === "guarantee or risk-free promise"));
  assert.ok(review.findings.some(x => x.category === "absolute or superiority claim"));
  assert.ok(review.findings.some(x => x.category === "proven-result claim"));
  assert.ok(review.findings.some(x => x.category === "quantified result or savings claim"));
  assert.ok(review.findings.some(x => x.category === "specific speed or time promise"));
  assert.match(review.disclaimer, /not a fact-check/);
});

test("does not flag ordinary concrete product inclusions as quantified performance claims", () => {
  const review = reviewMarketingClaims({
    offer: "A practical checkout review workflow",
    included: "4 video lessons, 2 worksheets and a setup checklist"
  });
  assert.equal(review.status, "no_keyword_flags");
  assert.equal(review.findings.length, 0);
});

test("adds claim review to the generated pack and export", () => {
  const pack = buildGrowthPack({ ...sample, offer: "Guaranteed to double revenue" });
  assert.equal(pack.claimReview.status, "review_required");
  assert.match(formatGrowthPack(pack), /Marketing claim review — keyword screen only/);
  assert.match(formatGrowthPack(pack), /does not verify claims/);
});

test("server-only generator and browser-safe export utilities stay in parity", () => {
  const sourcePack = buildGrowthPack(sample);
  const serverPack = buildServerGrowthPack(sample);
  assert.deepEqual(serverPack, sourcePack);
  assert.equal(formatBrowserPack(serverPack), formatGrowthPack(sourcePack));
  const assumptions = {
    price: 100, costOfGoods: 35, feeRate: 0.13, shipping: 8,
    otherCosts: 2, targetContribution: 20, plannedDiscountRate: 10
  };
  assert.deepEqual(calculateBrowserGuardrail(assumptions), calculatePromoGuardrail(assumptions));
});

[["local", buildGrowthPack], ["server", buildServerGrowthPack]].forEach(([name, generate]) => {
  test(name + " generator uses the supplied product mechanism in how it works", () => {
    const pack = generate({ ...sample, mechanism: "  Scan the saved cart.\nShow the store owner recovery steps.  " });
    assert.deepEqual(pack.landing.howItWorks, ["Scan the saved cart. Show the store owner recovery steps."]);
    assert.ok(formatGrowthPack(pack).includes("## How it works\n1. Scan the saved cart. Show the store owner recovery steps."));
    assert.equal(formatBrowserPack(pack), formatGrowthPack(pack));
  });

  test(name + " generator keeps the default how it works steps when no mechanism is supplied", () => {
    const defaults = ["Review the problem and intended buyer.", "Check the confirmed inclusions, requirements and exclusions.", "Choose the next step only if the offer fits your situation."];
    assert.deepEqual(generate(sample).landing.howItWorks, defaults);
    for (const mechanism of ["", "   ", null]) {
      assert.deepEqual(generate({ ...sample, mechanism }).landing.howItWorks, defaults);
    }
  });
});

test("keeps the Markdown export URL alive briefly so the browser can start downloading", () => {
  const ui = readFileSync(new URL("../src/growth-studio-ui.js", import.meta.url), "utf8");
  assert.match(ui, /link\.click\(\);[\s\S]*?setTimeout\(\(\) => URL\.revokeObjectURL\(url\), 1000\)/);
});

test("optional product mechanism input is collected and accepted by the generation endpoint", () => {
  const ui = readFileSync(new URL("../src/growth-studio-ui.js", import.meta.url), "utf8");
  const endpoint = readFileSync(new URL("../supabase/functions/generate-growth-pack/index.ts", import.meta.url), "utf8");
  assert.match(ui, /How does your product actually work\? \(optional\)<\/label><textarea id="growth-mechanism"/);
  assert.match(ui, /mechanism: document\.querySelector\("#growth-mechanism"\)\.value/);
  assert.match(endpoint, /mechanism: 800/);
});


test("describes paid campaign generation as server-side and allowance-verified", () => {
  const ui = readFileSync(new URL("../src/growth-studio-ui.js", import.meta.url), "utf8");
  assert.match(ui, /generated securely on the server after your monthly allowance is verified/);
  assert.match(ui, /active Starter, Pro or Advanced subscription/);
  assert.match(ui, /Checking your monthly allowance and building kit/);
  assert.match(ui, /readFunctionError/);
  assert.match(ui, /usage\.remaining/);
  assert.doesNotMatch(ui, /Pro campaign kit|Pro subscription|starter generator runs locally/i);
});


test("scorecard captures product costs and new customers without treating blanks as zero", () => {
  const ui = readFileSync(new URL("../src/growth-studio-ui.js", import.meta.url), "utf8");
  assert.match(ui, /scorecard-product-cost/);
  assert.match(ui, /scorecard-other-costs/);
  assert.match(ui, /scorecard-new-customers/);
  assert.match(ui, /product_cost: optionalValue\("scorecard-product-cost"\)/);
  assert.match(ui, /other_variable_costs: optionalValue\("scorecard-other-costs"\)/);
  assert.match(ui, /new_customers: optionalValue\("scorecard-new-customers"\)/);
  assert.match(ui, /Blank means unknown—not zero/);
  assert.match(ui, /Actual CAC uses distinct new customers, not total orders/);
});

test("scorecard history reports incomplete contribution and actual new-customer CAC honestly", () => {
  const ui = readFileSync(new URL("../src/growth-studio-ui.js", import.meta.url), "utf8");
  assert.match(ui, /calculateCampaignEconomics\(row\)/);
  assert.match(ui, /contributionAfterListedVariableCosts === null \? "Incomplete"/);
  assert.match(ui, /economics\.actualCAC === null \? "—"/);
  assert.match(ui, /product_cost,other_variable_costs,new_customers/);
});


test("campaign economics migration preserves unknown historical values as NULL", () => {
  const migration = readFileSync(new URL("../supabase/migrations/20270102100000_growth_campaign_economics.sql", import.meta.url), "utf8");
  assert.match(migration, /add column if not exists product_cost numeric\(12,2\)/);
  assert.match(migration, /add column if not exists other_variable_costs numeric\(12,2\)/);
  assert.match(migration, /add column if not exists new_customers integer/);
  assert.doesNotMatch(migration, /product_cost numeric\(12,2\) not null|other_variable_costs numeric\(12,2\) not null|new_customers integer not null/);
  assert.match(migration, /NULL means the owner has not supplied the figure/);
});


test("scorecard collects first-purchase metrics separately from total campaign outcomes", () => {
  const ui = readFileSync(new URL("../src/growth-studio-ui.js", import.meta.url), "utf8");
  for (const id of ["scorecard-first-orders","scorecard-first-revenue","scorecard-first-discounts","scorecard-first-refunds"]) {
    assert.match(ui, new RegExp(id));
  }
  assert.match(ui, /first_time_orders: optionalValue\("scorecard-first-orders"\)/);
  assert.match(ui, /first_time_gross_revenue: optionalValue\("scorecard-first-revenue"\)/);
  assert.match(ui, /firstTimeNetRevenue/);
  assert.match(ui, /Repeat-customer net revenue \(derived\)/);
  assert.match(ui, /first_time_orders,first_time_gross_revenue,first_time_discounts,first_time_refunds/);
});

test("first-order outcomes migration preserves unknown history as NULL", () => {
  const migration = readFileSync(new URL("../supabase/migrations/20270102110000_first_order_outcomes.sql", import.meta.url), "utf8");
  assert.match(migration, /add column if not exists first_time_orders integer/);
  assert.match(migration, /add column if not exists first_time_gross_revenue numeric/);
  assert.match(migration, /add column if not exists first_time_discounts numeric/);
  assert.match(migration, /add column if not exists first_time_refunds numeric/);
  assert.doesNotMatch(migration, /not null|default 0/i);
});


test("scorecard collects all first-purchase variable costs and displays cohort contribution", () => {
  const ui = readFileSync(new URL("../src/growth-studio-ui.js", import.meta.url), "utf8");
  for (const id of ["scorecard-first-product-cost","scorecard-first-fulfillment","scorecard-first-fees","scorecard-first-other-costs"]) {
    assert.match(ui, new RegExp(id));
  }
  assert.match(ui, /first_time_product_cost: optionalValue\("scorecard-first-product-cost"\)/);
  assert.match(ui, /first_time_fulfillment_cost: optionalValue\("scorecard-first-fulfillment"\)/);
  assert.match(ui, /first_time_platform_fees: optionalValue\("scorecard-first-fees"\)/);
  assert.match(ui, /first_time_other_variable_costs: optionalValue\("scorecard-first-other-costs"\)/);
  assert.match(ui, /First-time cohort contribution after campaign spend/);
  assert.match(ui, /first_time_product_cost,first_time_fulfillment_cost,first_time_platform_fees,first_time_other_variable_costs/);
});

test("first-time contribution migration keeps all cohort cost fields nullable", () => {
  const migration = readFileSync(new URL("../supabase/migrations/20270102120000_first_order_contribution.sql", import.meta.url), "utf8");
  for (const column of ["first_time_product_cost","first_time_fulfillment_cost","first_time_platform_fees","first_time_other_variable_costs"]) {
    assert.match(migration, new RegExp("add column if not exists " + column + " numeric"));
  }
  assert.doesNotMatch(migration, /not null|default 0/i);
});
