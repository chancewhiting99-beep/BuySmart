import { formatGrowthPack, calculatePromoGuardrail } from "./growth-studio-client.js";
import { assessGrowthReadiness, preflightCampaign, inspectCampaignMetrics } from "./growth-intelligence.js";
import { recommendNextExperiment } from "./campaign-experiment.js";
import { assessOfferAudienceAlignment } from "./offer-audience-alignment.js";
import { calculateAcquisitionGuardrail, formatAcquisitionGuardrail } from "./acquisition-economics.js";
import { calculateCampaignEconomics } from "./campaign-economics.js";
import { readFunctionError } from "./inventory-research.js";

export async function mountGrowthStudio({ db, user, esc, notice }) {
  const panel = document.querySelector("#panel");
  panel.innerHTML = '<div class="grid">' +
    '<div class="card span-12"><div class="eyebrow">PROACTIVE GROWTH INTELLIGENCE</div><h3>Find the gaps before you launch</h3><p class="small muted">These checks use the information you enter. They do not access live store, ad or customer data, and they never publish, send or spend.</p><div class="fields"><div class="field"><label>Campaign destination URL</label><input id="preflight-destination" type="url" placeholder="https://yourstore.com/product"></div><div class="field"><label>Tracking readiness</label><select id="preflight-tracking"><option value="unknown">Not checked</option><option value="planned">Tracking plan documented</option><option value="verified">Events tested and verified</option></select></div><div class="field"><label>Primary customer channel</label><select id="preflight-channel"><option value="onsite">On-site / landing page</option><option value="social">Organic social</option><option value="paid">Paid advertising</option><option value="email">Email</option><option value="sms">SMS</option></select></div><div class="field"><label>Marketing consent status (email/SMS)</label><select id="preflight-consent"><option value="unknown">Not verified</option><option value="verified">Purpose- and channel-specific consent verified</option><option value="not_applicable">Not applicable to this campaign</option></select></div></div><div class="actions"><button id="growth-readiness">Check growth readiness</button><button class="primary" id="campaign-preflight">Run campaign preflight</button></div><div id="intelligence-result" aria-live="polite"></div></div>' +
    '<div class="card span-12"><h3>Margin-safe promotion planner</h3><p class="small muted">Calculate the maximum discount your product can support after product cost, channel fees, shipping and other variable costs—while protecting your target contribution.</p><div class="fields"><div class="field"><label>Selling price ($)</label><input id="margin-price" type="number" min="0.01" step=".01" value="100"></div><div class="field"><label>Product cost ($)</label><input id="margin-cogs" type="number" min="0" step=".01" value="35"></div><div class="field"><label>Marketplace / payment fee (%)</label><input id="margin-fee" type="number" min="0" max="99.9" step=".1" value="13"></div><div class="field"><label>Shipping and fulfillment ($)</label><input id="margin-shipping" type="number" min="0" step=".01" value="8"></div><div class="field"><label>Other variable costs / returns allowance ($)</label><input id="margin-other" type="number" min="0" step=".01" value="2"></div><div class="field"><label>Minimum contribution wanted ($)</label><input id="margin-target" type="number" min="0" step=".01" value="20"></div><div class="field"><label>Planned discount (%)</label><input id="margin-planned" type="number" min="0" max="100" step=".5" value="10"></div></div><div class="actions"><button class="primary" id="margin-calc">Check my promotion</button></div><div id="margin-result" class="notice">Enter your costs and check whether the planned promotion protects your target.</div></div>' +
    '<div class="card span-12" id="acquisition-guardrail"><div class="eyebrow">CUSTOMER ACQUISITION ECONOMICS</div><h3>How much can you afford to pay for a customer?</h3><p class="small muted">Calculate your break-even acquisition cost, your maximum customer-acquisition cost at the contribution you want to keep, and a campaign budget ceiling. Use your average order value after discounts and before sales tax. Every figure is an owner-entered assumption, not verified store data.</p><div class="fields"><div class="field"><label>Average order value after discounts ($)</label><input id="acq-aov" type="number" min="0.01" step=".01" placeholder="Required"></div><div class="field"><label>Product cost per order ($)</label><input id="acq-cogs" type="number" min="0" step=".01" placeholder="Required"></div><div class="field"><label>Shipping and fulfillment per order ($)</label><input id="acq-fulfillment" type="number" min="0" step=".01" placeholder="Required"></div><div class="field"><label>Payment / marketplace fee (%)</label><input id="acq-fee" type="number" min="0" max="99.9" step=".1" placeholder="Required"></div><div class="field"><label>Returns / refund allowance per order ($)</label><input id="acq-returns" type="number" min="0" step=".01" placeholder="Required"></div><div class="field"><label>Other variable costs per order ($)</label><input id="acq-other" type="number" min="0" step=".01" placeholder="Required"></div><div class="field"><label>Contribution you want to keep per order ($)</label><input id="acq-target" type="number" min="0" step=".01" placeholder="Required"></div><div class="field"><label>Planned customer acquisition cost ($, optional)</label><input id="acq-planned-cac" type="number" min="0" step=".01" placeholder="If known"></div><div class="field"><label>Expected new customers (optional)</label><input id="acq-customers" type="number" min="1" step="1" placeholder="To estimate campaign budget"></div></div><div class="actions"><button class="primary" id="acq-calculate">Calculate my acquisition ceiling</button></div><div id="acq-result" aria-live="polite" class="notice">Complete the required costs to see your customer-acquisition ceiling.</div><p class="small muted">This is contribution before fixed overhead and income taxes, not net profit. It assumes the fee rate applies to average order value and one initial order per newly acquired customer. Repeat-purchase value is excluded. Include expected return/refund cost as a per-order allowance. Do not count tax collected as revenue. If you do not know a cost, research it rather than entering zero.</p></div>' +
    '<div class="card span-8" id="first-campaign-builder"><div class="eyebrow">YOUR FIRST CAMPAIGN · GUIDED START</div><h3>Build a complete growth campaign kit</h3>' +
    '<p class="small muted">Start with one product and one buyer. Follow the three steps below; the checklist updates as you fill in the essentials.</p><div class="notice"><b>Step 1 — Define the buyer:</b> name the business, product, ideal customer and the costly problem they want solved.<br><b>Step 2 — Make the offer clear:</b> describe the outcome and add only proof you can genuinely support.<br><b>Step 3 — Build and review:</b> generate the kit, check every claim and save a private draft when it is ready.</div><div id="first-campaign-progress" class="small muted" aria-live="polite">Campaign setup: 0 of 5 essentials complete.</div><p class="small muted">Check your maximum safe discount, then turn one offer into landing-page copy, social posts, emails, a seven-day campaign plan, a follow-up blueprint and a measurement checklist. Your paid-plan campaign kit is generated securely on the server after your monthly allowance is verified; BUY SMART does not send campaigns or spend ad budget.</p>' +
    '<div class="fields">' +
    '<div class="field"><label>Business / brand name</label><input id="growth-business" maxlength="160" placeholder="Your business name"></div>' +
    '<div class="field"><label>Product or service</label><input id="growth-product" maxlength="160" placeholder="What are you selling?"></div>' +
    '<div class="field full"><label>Ideal customer</label><input id="growth-audience" maxlength="500" placeholder="e.g. independent online stores selling home goods"></div>' +
    '<div class="field full"><label>Expensive problem they need solved</label><textarea id="growth-problem" rows="2" maxlength="1000" placeholder="e.g. visitors view products but do not complete checkout"></textarea></div>' +
    '<div class="field full"><label>Buyer context or role (optional)</label><input id="growth-buyer-context" maxlength="300" placeholder="e.g. owner of a small online home-goods store"></div>' +
    '<div class="field full"><label>What makes them look for a solution now? (optional)</label><textarea id="growth-buying-trigger" rows="2" maxlength="500" placeholder="A change, event or recurring situation that starts the search"></textarea></div>' +
    '<div class="field full"><label>What outcome are they trying to achieve? (optional)</label><textarea id="growth-desired-outcome" rows="2" maxlength="500" placeholder="Describe the buyer’s desired practical outcome, not a guaranteed product result"></textarea></div>' +
    '<div class="field full"><label>What matters when they compare options? (optional)</label><textarea id="growth-decision-criteria" rows="2" maxlength="500" placeholder="Price, compatibility, setup time, support, quality, flexibility…"></textarea></div>' +
    '<div class="field full"><label>What do they use or do today? (optional)</label><textarea id="growth-current-alternative" rows="2" maxlength="500" placeholder="Existing tool, workaround, competitor category or doing nothing"></textarea></div>' +
    '<div class="field full"><label>What constraints shape the decision? (optional)</label><textarea id="growth-buyer-constraints" rows="2" maxlength="500" placeholder="Budget, time, skills, compatibility, stock or approval requirements"></textarea></div>' +
    '<div class="field full"><label>Who is not a good fit for this offer? (optional)</label><textarea id="growth-fit-boundary" rows="2" maxlength="500" placeholder="Needs, situations or requirements this offer does not support"></textarea></div>' +
    '<div class="field"><label>Basis for these buyer insights</label><select id="growth-research-basis"><option value="unknown">Not specified</option><option value="customer_interviews">Customer interviews / conversations</option><option value="surveys">Customer surveys</option><option value="support_conversations">Customer support conversations</option><option value="reviews">Customer reviews / feedback</option><option value="observed_behavior">Observed customer behavior</option><option value="owner_hypothesis">Owner hypothesis / market assumption</option></select></div>' +
    '<div class="field"><label>Number of customers / observations (optional)</label><input id="growth-research-sample-size" type="number" min="1" max="1000000" step="1" placeholder="Only if known"></div>' +
    '<p class="small muted">Use real customer patterns, not names or contact details. Do not enter sensitive personal traits. BUY SMART labels owner-reported evidence separately from assumptions; it does not independently verify research.</p>' +
    '<div class="field full"><button type="button" id="offer-audience-alignment">Review offer against buyer needs</button><div id="offer-audience-result" aria-live="polite"></div></div>' +
    '<div class="field full"><label>Offer / outcome</label><input id="growth-offer" maxlength="500" placeholder="e.g. Launch a conversion-ready product campaign in one afternoon"></div>' +
    '<div class="field full"><label>What is actually included? (optional)</label><textarea id="growth-included" rows="2" maxlength="1000" placeholder="List real deliverables, features, quantities or service scope. Separate items with commas."></textarea></div>' +
    '<div class="field full"><label>How does your product actually work? (optional)</label><textarea id="growth-mechanism" rows="2" maxlength="800" placeholder="Explain the method, steps or experience in plain language"></textarea></div>' +
    '<div class="field full"><label>What makes this offer meaningfully different? (optional)</label><textarea id="growth-differentiator" rows="2" maxlength="1000" placeholder="A specific, verifiable difference. Leave blank if you are not sure."></textarea></div>' +
    '<div class="field full"><label>What question or concern might stop a buyer? (optional)</label><input id="growth-objection" maxlength="300" placeholder="e.g. Will this work with my current store platform?"></div>' +
    '<div class="field full"><label>Verified answer to that concern (optional)</label><textarea id="growth-objection-answer" rows="2" maxlength="1000" placeholder="Answer only with confirmed product behavior, requirements and published terms. Leave blank if unsure."></textarea></div>' +
    '<div class="field full"><label>Real proof (optional)</label><textarea id="growth-proof" rows="2" maxlength="1000" placeholder="A genuine customer quote, case study, demonstration or product detail. Do not invent proof."></textarea></div>' +
    '<div class="field"><label>Call to action</label><input id="growth-cta" maxlength="120" value="See how it works"></div>' +
    '<div class="field"><label>Primary asset focus</label><select id="growth-channel"><option value="omnichannel">Full campaign kit</option><option value="social">Social-first campaign</option><option value="email">Email nurture</option><option value="landing_page">Landing page</option><option value="digital_product">Digital product launch</option></select></div>' +
    '</div><div class="actions"><button class="primary" id="generate-growth">Generate my campaign kit</button><button id="copy-growth" disabled>Copy complete kit</button><button id="download-growth" disabled>Download campaign kit (.md)</button><button id="save-growth" disabled>Save private draft</button></div><div class="notice">Full campaign-kit generation requires an active Starter, Pro or Advanced subscription. Free accounts can use offer planning, manual scorecards and contribution checks. Your monthly allowance is checked on the server: Starter includes 5 kits, Pro 25 and Advanced 100.</div><div id="growth-output"></div></div>' +
    '<div class="card span-4"><h3>What your kit includes</h3><p class="small muted">01 · Positioning statement</p><p class="small muted">02 · Landing page headline, subhead and benefits</p><p class="small muted">03 · Three social post drafts</p><p class="small muted">04 · Welcome, education and offer emails</p><p class="small muted">05 · Seven-day launch calendar</p><p class="small muted">06 · Trigger-based follow-up blueprint</p><p class="small muted">07 · Sales and contribution metrics</p><div class="notice">Draft only: nothing is published, sent or charged. Review all claims before use.</div></div>' +
    '<div class="card span-12"><div class="section-head"><h2>Your saved campaign assets</h2><span class="pill">Private to your account</span></div><div id="growth-library" class="small muted">Loading saved drafts…</div></div>' +
    '<div class="card span-12"><h3>Growth scorecard</h3><p class="small muted">Enter real campaign-period numbers from your store and channel analytics. This is manual attribution until store and marketing integrations are connected. Contribution = revenue minus refunds, discounts, fulfillment, platform fees and campaign spend.</p>' +
    '<div class="fields"><div class="field full"><label>Campaign asset</label><select id="scorecard-campaign"><option value="">Choose a saved campaign</option></select></div>' +
    '<div class="field"><label>Period start</label><input id="scorecard-start" type="date"></div><div class="field"><label>Period end</label><input id="scorecard-end" type="date"></div>' +
    '<div class="field"><label>Landing page visits</label><input id="scorecard-visits" type="number" min="0" step="1" placeholder="Enter measured value"></div><div class="field"><label>Leads / opt-ins</label><input id="scorecard-leads" type="number" min="0" step="1" placeholder="Enter measured value"></div>' +
    '<div class="field"><label>Product clicks</label><input id="scorecard-clicks" type="number" min="0" step="1" placeholder="Enter measured value"></div><div class="field"><label>Orders</label><input id="scorecard-orders" type="number" min="0" step="1" placeholder="Enter measured value"></div>' +
    '<div class="field"><label>Gross sales before discounts and refunds ($, exclude tax)</label><input id="scorecard-revenue" type="number" min="0" step=".01" placeholder="Enter measured value"></div><div class="field"><label>Refunds ($)</label><input id="scorecard-refunds" type="number" min="0" step=".01" placeholder="Enter measured value"></div>' +
    '<div class="field"><label>Discounts ($)</label><input id="scorecard-discounts" type="number" min="0" step=".01" placeholder="Enter measured value"></div><div class="field"><label>Fulfillment cost ($)</label><input id="scorecard-fulfillment" type="number" min="0" step=".01" placeholder="Enter measured value"></div>' +
    '<div class="field"><label>Platform / payment fees ($)</label><input id="scorecard-fees" type="number" min="0" step=".01" placeholder="Enter measured value"></div><div class="field"><label>Campaign spend ($)</label><input id="scorecard-spend" type="number" min="0" step=".01" placeholder="Enter measured value"></div>' +
    '<div class="field"><label>Total product cost / COGS for this period ($, optional)</label><input id="scorecard-product-cost" type="number" min="0" step=".01" placeholder="Leave blank if unknown"></div><div class="field"><label>Other variable costs not already listed ($, optional)</label><input id="scorecard-other-costs" type="number" min="0" step=".01" placeholder="Leave blank if unknown"></div>' +
    '<div class="field"><label>New customers attributed to this campaign (optional)</label><input id="scorecard-new-customers" type="number" min="0" step="1" placeholder="Distinct first-time buyers"></div>' +
    '<div class="field"><label>First-purchase orders (optional)</label><input id="scorecard-first-orders" type="number" min="0" step="1" placeholder="First orders only; exclude repeat orders"></div>' +
    '<div class="field"><label>First-purchase gross sales before discounts / refunds ($, optional)</label><input id="scorecard-first-revenue" type="number" min="0" step=".01" placeholder="Exclude tax; first orders only"></div>' +
    '<div class="field"><label>Discounts on first-purchase orders ($, optional)</label><input id="scorecard-first-discounts" type="number" min="0" step=".01" placeholder="Leave blank if unknown"></div>' +
    '<div class="field"><label>Refunds on first-purchase orders ($, optional)</label><input id="scorecard-first-refunds" type="number" min="0" step=".01" placeholder="Leave blank if unknown"></div>' +
    '<div class="field"><label>First-purchase product cost / COGS ($, optional)</label><input id="scorecard-first-product-cost" type="number" min="0" step=".01" placeholder="First-purchase orders only"></div>' +
    '<div class="field"><label>First-purchase shipping / fulfillment ($, optional)</label><input id="scorecard-first-fulfillment" type="number" min="0" step=".01" placeholder="First-purchase orders only"></div>' +
    '<div class="field"><label>First-purchase payment / marketplace fees ($, optional)</label><input id="scorecard-first-fees" type="number" min="0" step=".01" placeholder="First-purchase orders only"></div>' +
    '<div class="field"><label>Other first-purchase variable costs ($, optional)</label><input id="scorecard-first-other-costs" type="number" min="0" step=".01" placeholder="Exclude costs already counted above"></div></div>' +
    '<p class="small muted">Blank means unknown—not zero. Actual CAC uses distinct new customers, not total orders. First-time order count and revenue are tracked separately from repeat purchases. First-time net revenue and repeat revenue are shown only when first-time gross sales, discounts and refunds are all known. First-purchase contribution is available only when all first-purchase revenue deductions and four first-purchase cost categories are supplied, and first-purchase order count matches distinct new customers. The cohort result subtracts the full campaign spend, so it is a conservative campaign-level allocation—not causal attribution to each buyer. Fixed overhead, tax and omitted costs remain excluded. Use one consistent attribution method and avoid double-counting buyers across campaigns.</p>' +
    '<div class="actions"><button id="scorecard-calc">Calculate results</button><button class="primary" id="scorecard-save">Save scorecard</button></div><div id="scorecard-result"></div><div id="scorecard-history" class="small muted">Loading campaign history…</div></div></div>';

  const guideFields = [
    ["growth-business","Business / brand"],
    ["growth-product","Product or service"],
    ["growth-audience","Ideal customer"],
    ["growth-problem","Customer problem"],
    ["growth-offer","Offer / outcome"]
  ];
  const guideStatus = document.querySelector("#first-campaign-progress");
  const updateCampaignGuide = () => {
    const complete = guideFields.filter(([id]) => document.querySelector("#" + id).value.trim()).length;
    guideStatus.textContent = "Campaign setup: " + complete + " of 5 essentials complete. " +
      (complete === 5 ? "Ready to generate your first campaign kit." : "Complete the remaining essentials to create a useful first draft.");
    guideStatus.className = complete === 5 ? "notice" : "small muted";
  };
  guideFields.forEach(([id]) => document.querySelector("#" + id).addEventListener("input", updateCampaignGuide));
  updateCampaignGuide();

  let currentPack = null;
  let saved = [];
  let currentGuardrail = null;
  let currentAcquisitionGuardrail = null;
  const money = n => new Intl.NumberFormat("en-US",{style:"currency",currency:"USD"}).format(Number(n) || 0);
  const output = document.querySelector("#growth-output");
  const copyButton = document.querySelector("#copy-growth");
  const saveButton = document.querySelector("#save-growth");
  const downloadButton = document.querySelector("#download-growth");
  const invalidateGuardrail = () => {
    if (!currentGuardrail) return;
    currentGuardrail = null;
    const result = document.querySelector("#margin-result");
    result.className = "notice";
    result.textContent = "Inputs changed. Recalculate the promotion guardrail before generating a campaign kit.";
  };
  ["margin-price","margin-cogs","margin-fee","margin-shipping","margin-other","margin-target","margin-planned",
   "growth-business","growth-product","growth-audience","growth-problem","growth-offer"].forEach(id => {
    const field = document.querySelector("#" + id);
    if (field) field.addEventListener("input", invalidateGuardrail);
  });

  const intelligenceResult = document.querySelector("#intelligence-result");
  const readCampaignInputs = () => ({
    business: document.querySelector("#growth-business").value.trim(),
    product: document.querySelector("#growth-product").value.trim(),
    audience: document.querySelector("#growth-audience").value.trim(),
    problem: document.querySelector("#growth-problem").value.trim(),
    buyerContext: document.querySelector("#growth-buyer-context").value.trim(),
    buyingTrigger: document.querySelector("#growth-buying-trigger").value.trim(),
    desiredOutcome: document.querySelector("#growth-desired-outcome").value.trim(),
    decisionCriteria: document.querySelector("#growth-decision-criteria").value.trim(),
    currentAlternative: document.querySelector("#growth-current-alternative").value.trim(),
    buyerConstraints: document.querySelector("#growth-buyer-constraints").value.trim(),
    buyerObjection: document.querySelector("#growth-objection").value.trim(),
    fitBoundary: document.querySelector("#growth-fit-boundary").value.trim(),
    researchBasis: document.querySelector("#growth-research-basis").value,
    researchSampleSize: document.querySelector("#growth-research-sample-size").value,
    offer: document.querySelector("#growth-offer").value.trim(),
    proof: document.querySelector("#growth-proof").value.trim(),
    cta: document.querySelector("#growth-cta").value.trim(),
    destination: document.querySelector("#preflight-destination").value.trim(),
    tracking: document.querySelector("#preflight-tracking").value,
    channel: document.querySelector("#preflight-channel").value,
    consent: document.querySelector("#preflight-consent").value,
    economicsKnown: Boolean(currentGuardrail || currentAcquisitionGuardrail)
  });
  const renderChecks = report => {
    intelligenceResult.innerHTML = '<div class="notice ' + (report.blockers.length ? 'error' : report.warnings.length ? '' : 'success') + '"><b>' + esc(report.headline) + '</b>' + (report.score !== undefined ? '<div class="metric">' + report.score + '%</div>' : '') + '<p class="small">' + esc(report.summary) + '</p>' +
      (report.blockers.length ? '<h4>Blocking issues</h4><ul>' + report.blockers.map(x => '<li>' + esc(x) + '</li>').join('') + '</ul>' : '') +
      (report.warnings.length ? '<h4>Warnings / unknowns</h4><ul>' + report.warnings.map(x => '<li>' + esc(x) + '</li>').join('') + '</ul>' : '') +
      (report.strengths.length ? '<h4>What is in place</h4><ul>' + report.strengths.map(x => '<li>' + esc(x) + '</li>').join('') + '</ul>' : '') +
      '</div>';
  };
  document.querySelector("#growth-readiness").onclick = () => renderChecks(assessGrowthReadiness(readCampaignInputs()));
  document.querySelector("#campaign-preflight").onclick = () => renderChecks(preflightCampaign(readCampaignInputs()));
  document.querySelector("#offer-audience-alignment").onclick = () => {
    const input = readCampaignInputs();
    const report = assessOfferAudienceAlignment({
      ...input,
      included: document.querySelector("#growth-included").value.trim(),
      differentiator: document.querySelector("#growth-differentiator").value.trim(),
      objectionAnswer: document.querySelector("#growth-objection-answer").value.trim(),
      proof: document.querySelector("#growth-proof").value.trim()
    });
    const result = document.querySelector("#offer-audience-result");
    result.innerHTML = '<div class="notice"><b>Wording review only — not a fit score or market validation.</b><p class="small muted">' + esc(report.evidenceNote) + '</p><p class="small">Buyer attributes available: ' + report.summary.buyerAttributesAvailable + ' of ' + report.summary.buyerAttributesReviewed + ' · shared wording: ' + report.summary.textualOverlapCount + ' · no shared wording: ' + report.summary.noOverlapCount + ' · missing buyer context: ' + report.summary.missingBuyerContextCount + '</p><ul>' + report.rows.map(row => '<li><b>' + esc(row.label) + ' — ' + esc(row.statusLabel) + '</b><p class="small">' + esc(row.reviewQuestion) + '</p><p class="small muted">' + esc(row.nextStep) + (row.matchedTerms.length ? ' Shared terms: ' + esc(row.matchedTerms.join(', ')) + '.' : '') + '</p></li>').join('') + '</ul><p class="small muted">' + esc(report.privacyNote) + '</p></div>';
  };

  function renderPack(pack) {
    output.innerHTML = '<div class="growth-output card"><h3>Campaign kit preview</h3>' +
      '<div class="notice success">Draft generated. Replace placeholders and review before publishing.</div>' +
      '<h4>Positioning</h4><p>' + esc(pack.positioning) + '</p><p class="small muted">' + esc(pack.offerNote) + '</p>' +
      '<h4>Buyer decision snapshot</h4><p><b>Who this is for:</b> ' + esc(pack.buyerSnapshot.audience) + '</p><p><b>Problem:</b> ' + esc(pack.buyerSnapshot.problem) + '</p><p>' + esc(pack.buyerSnapshot.decisionContext) + '</p>' +
      '<h4>Buyer market insight profile</h4><p><b>' + pack.buyerInsights.coverage.score + '/' + pack.buyerInsights.coverage.total + ' attributes supplied (' + pack.buyerInsights.coverage.percentage + '% completeness)</b></p><p class="small muted">' + esc(pack.buyerInsights.coverage.disclaimer) + '</p><p><b>Evidence basis:</b> ' + esc(pack.buyerInsights.evidence.label) + '</p><p class="small muted">' + esc(pack.buyerInsights.evidence.note) + (pack.buyerInsights.evidence.sampleSize ? ' Owner-reported sample size: ' + pack.buyerInsights.evidence.sampleSize + '.' : '') + '</p><ul>' + pack.buyerInsights.attributes.map(x => '<li><b>' + esc(x.label) + ':</b> ' + esc(x.value || 'Unknown — ' + x.prompt) + '<br><span class="small muted">' + esc(x.statusLabel) + '</span></li>').join('') + '</ul>' +
      '<h4>How to align the offer message</h4>' + (pack.buyerInsights.messageGuidance.length ? '<ul>' + pack.buyerInsights.messageGuidance.map(x => '<li><b>' + esc(x.purpose) + ':</b> ' + esc(x.detail) + '</li>').join('') + '</ul>' : '<p class="small muted">Add customer context, buying triggers and decision criteria to make this guidance more specific.</p>') + '<p class="small muted">' + esc(pack.buyerInsights.privacyNote) + '</p>' +
      '<h4>Offer detail coverage · completeness, not a sales prediction</h4><p><b>' + pack.offerClarity.score + '/' + pack.offerClarity.total + ' details supplied (' + pack.offerClarity.coveragePercent + '%)</b></p><p class="small muted">' + esc(pack.offerClarity.disclaimer) + '</p><ul>' + pack.offerClarity.checks.map(x => '<li><b>' + esc(x.label) + ':</b> ' + esc(x.status === "missing" ? x.nextStep : "Provided — verify accuracy and support before publishing.") + '</li>').join("") + '</ul>' +
      '<h4>Marketing claim review · keyword screen only</h4><p class="small muted">' + esc(pack.claimReview.disclaimer) + '</p>' + (pack.claimReview.findings.length ? '<div class="notice error"><b>Review these phrases before publishing</b><ul>' + pack.claimReview.findings.map(x => '<li><b>' + esc(x.field) + ' — ' + esc(x.category) + ':</b> ' + esc(x.phrases.join(", ")) + '<br>' + esc(x.action) + '</li>').join("") + '</ul></div>' : '<div class="notice">No keyword flags detected. This does not verify claims or prove that copy is safe.</div>') +
      '<h4>Details to confirm before publishing</h4><ul>' + pack.buyerSnapshot.unknowns.map(x => '<li>' + esc(x) + '</li>').join('') + '</ul>' +
      '<h4>Proof integrity</h4><p>' + esc(pack.proofNote) + '</p>' +
      (pack.proof ? '<div class="growth-asset"><b>Owner-supplied proof — verify before use</b><p>' + esc(pack.proof) + '</p></div>' : '') +
      '<h4>Buyer questions that need real answers</h4>' + pack.objections.map(x => '<div class="growth-asset"><b>' + esc(x.question) + '</b><p>' + esc(x.response) + '</p><p class="small muted">Response status: ' + esc(x.responseStatus) + '</p><p class="small muted">' + esc(x.evidenceNeeded) + '</p></div>' ).join('') +
      (pack.promoGuardrail ? '<h4>Margin-safe promotion guardrail</h4><div class="growth-asset"><b>Maximum safe discount: ' + money(pack.promoGuardrail.maxDiscountAmount) + ' (' + pack.promoGuardrail.maxDiscountPercent.toFixed(1) + '%)</b><p>At the planned discount of ' + pack.promoGuardrail.plannedDiscountRate.toFixed(1) + '%, estimated contribution is ' + money(pack.promoGuardrail.plannedContribution) + ' against a target of ' + money(pack.promoGuardrail.targetContribution) + '. Status: ' + (pack.promoGuardrail.safe ? 'within target' : 'outside target') + '.</p><p class="small muted">Assumptions: selling price ' + money(pack.promoGuardrail.price) + '; product cost ' + money(pack.promoGuardrail.costOfGoods) + '; fee ' + (pack.promoGuardrail.feeRate * 100).toFixed(1) + '%; shipping/fulfillment ' + money(pack.promoGuardrail.shipping) + '; other costs ' + money(pack.promoGuardrail.otherCosts) + '. Owner-entered figures; tax is excluded unless included in other costs.</p></div>' : '') +
      '<h4>Complete landing-page package</h4><p><b>Title:</b> ' + esc(pack.landing.title) + '</p><p><b>Meta description:</b> ' + esc(pack.landing.metaDescription) + '</p><p><b>' + esc(pack.landing.headline) + '</b></p><p>' + esc(pack.landing.subheadline) + '</p><h5>Problem</h5><p>' + esc(pack.landing.problemSection) + '</p><h5>Intended benefits</h5><ul>' + pack.landing.benefits.map(x => '<li>' + esc(x) + '</li>').join("") + '</ul><h5>Inclusions and offer details</h5><ul>' + pack.landing.bullets.map(x => '<li>' + esc(x) + '</li>').join("") + '</ul><h5>How it works</h5><ol>' + pack.landing.howItWorks.map(x => '<li>' + esc(x) + '</li>').join("") + '</ol><h5>FAQ</h5>' + pack.landing.faq.map(x => '<p><b>' + esc(x.question) + '</b><br>' + esc(x.answer) + '</p>').join("") + '<h5>Trust and terms placeholders</h5><ul>' + pack.landing.trustAndTerms.map(x => '<li>' + esc(x) + '</li>').join("") + '</ul><p><b>CTA:</b> ' + esc(pack.landing.cta) + '</p>' +
      '<h4>Social campaign and creative briefs</h4>' + pack.social.map(x => '<div class="growth-asset"><b>' + esc(x.name) + ' · ' + esc(x.channel) + '</b><p><b>Purpose:</b> ' + esc(x.purpose) + '</p><p><b>Hook:</b> ' + esc(x.hook) + '</p><p>' + esc(x.copy) + '</p><p><b>Creative direction:</b> ' + esc(x.creativeDirection) + '</p><p><b>Alt text:</b> ' + esc(x.altText) + '</p></div>').join("") +
      '<h4>Email lifecycle package</h4>' + pack.emails.map(x => '<div class="growth-asset"><b>' + esc(x.stage) + ' · ' + esc(x.sequenceType) + '</b><p><b>Purpose:</b> ' + esc(x.purpose) + '</p><p><b>Timing:</b> ' + esc(x.timing) + '</p><p><b>Trigger:</b> ' + esc(x.trigger) + '</p><p><b>Eligibility:</b> ' + esc(x.eligibility) + '</p><p><b>Consent:</b> ' + esc(x.consentRequired) + '</p><p><b>Suppression:</b> ' + esc(x.suppression) + '</p><p><b>Stop conditions:</b> ' + esc(x.stopConditions) + '</p><p><b>Subject:</b> ' + esc(x.subject) + '</p><p><b>Preheader:</b> ' + esc(x.preheader) + '</p><p>' + esc(x.body).replaceAll("\n", "<br>") + '</p></div>').join("") +
      '<h4>Seven-day campaign plan</h4><ul>' + pack.calendar.map(x => '<li><b>' + esc(x.day) + ' · ' + esc(x.theme) + ':</b> ' + esc(x.brief) + ' <span class="small muted">Asset: ' + esc(x.asset) + ' · Buyer question: ' + esc(x.buyerQuestion) + '</span></li>').join("") + '</ul>' +
      '<h4>Customer journey and follow-up blueprint</h4>' + pack.automation.map((x,i) => '<div class="growth-asset"><b>' + (i+1) + '. ' + esc(x.name) + '</b><p><b>Trigger:</b> ' + esc(x.trigger) + '</p><p><b>Timing:</b> ' + esc(x.wait) + '</p><p><b>Condition:</b> ' + esc(x.condition) + '</p><p><b>If eligible:</b> ' + esc(x.ifTrue) + '</p><p><b>If not eligible:</b> ' + esc(x.ifFalse) + '</p><p><b>Success event:</b> ' + esc(x.successEvent) + '</p><p><b>Exit conditions:</b> ' + esc(x.exitConditions) + '</p><p><b>Exception handling:</b> ' + esc(x.exceptionHandling) + '</p><p><b>Approval:</b> ' + esc(x.approvalRequired) + '</p></div>').join("") + '<h4>Tracking and UTM plan</h4>' + pack.trackingPlan.map(x => '<div class="growth-asset"><b>' + esc(x.event) + '</b><p>' + esc(x.when) + '</p><p><b>Properties:</b> ' + esc(x.properties.join(", ")) + '</p><p>' + esc(x.rule) + '</p></div>').join("") + '<p><b>UTM campaign:</b> ' + esc(pack.utmPlan.campaign) + '</p><p><b>UTM rule:</b> ' + esc(pack.utmPlan.rule) + '</p>' +
      '<h4>Completed buyer action guide</h4><div class="growth-asset"><b>' + esc(pack.digitalAsset.title) + ' · ' + esc(pack.digitalAsset.format) + '</b><p>' + esc(pack.digitalAsset.audienceFit) + '</p><p>' + esc(pack.digitalAsset.promise) + '</p><p>' + esc(pack.digitalAsset.introduction) + '</p>' + pack.digitalAsset.steps.map((step,i) => '<h5>Step ' + (i+1) + ': ' + esc(step.title) + '</h5><p>' + esc(step.purpose) + '</p><ul>' + step.instructions.map(item => '<li>' + esc(item) + '</li>').join("") + '</ul><p><b>Output:</b> ' + esc(step.output) + '</p>').join("") + '<h5>Worksheets</h5>' + pack.digitalAsset.worksheet.map(section => '<h6>' + esc(section.label) + '</h6><p>' + esc(section.prompt) + '</p><ul>' + section.fields.map(field => '<li>' + esc(field) + ': ______________________________</li>').join("") + '</ul>').join("") + '<h5>Worked example</h5><p><b>' + esc(pack.digitalAsset.workedExample.label) + '</b></p><p>' + esc(pack.digitalAsset.workedExample.context) + '</p><ul>' + pack.digitalAsset.workedExample.method.map(item => '<li>' + esc(item) + '</li>').join("") + '</ul><p>' + esc(pack.digitalAsset.workedExample.lesson) + '</p><h5>Completion checklist</h5><ul>' + pack.digitalAsset.checklist.map(item => '<li>' + esc(item) + '</li>').join("") + '</ul><h5>Decision record template</h5><p>' + esc(pack.digitalAsset.decisionTemplate) + '</p><h5>Next step</h5><p>' + esc(pack.digitalAsset.nextStep) + '</p><p class="small muted">' + esc(pack.digitalAsset.safetyNote) + '</p></div><h4>What to measure</h4><ul>' + pack.metrics.map(x => '<li>' + esc(x) + '</li>').join("") + '</ul>' +
      '<h4>Before you publish</h4><ul>' + pack.reviewChecklist.map(x => '<li>' + esc(x) + '</li>').join('') + '</ul>' +
      '<p class="small muted">The automation is a blueprint, not an active connection to your store or email provider. Email marketing requires verified channel-specific consent and suppression checks before sending.</p></div>';
    copyButton.disabled = false;
    saveButton.disabled = false;
    downloadButton.disabled = false;
  }

  document.querySelector("#margin-calc").onclick = () => {
    try {
      const number = id => Number(document.querySelector("#" + id).value);
      currentGuardrail = calculatePromoGuardrail({
        price:number("margin-price"),
        costOfGoods:number("margin-cogs"),
        feeRate:number("margin-fee")/100,
        shipping:number("margin-shipping"),
        otherCosts:number("margin-other"),
        targetContribution:number("margin-target"),
        plannedDiscountRate:number("margin-planned")
      });
      const g = currentGuardrail;
      const result = document.querySelector("#margin-result");
      result.className = "notice " + (g.safe ? "success" : "error");
      result.innerHTML = "<b>" + (g.safe ? "Planned promotion is within your target." : "Planned promotion misses your target.") + "</b><br>" +
        "Maximum safe discount: <b>" + money(g.maxDiscountAmount) + " (" + g.maxDiscountPercent.toFixed(1) + "%)</b><br>" +
        "Contribution at planned discount: <b>" + money(g.plannedContribution) + "</b> · Target: " + money(g.targetContribution) +
        (g.canMeetTargetAtFullPrice ? "" : "<br>Your target is not met even at full price. Revisit price or costs.");
    } catch (error) {
      currentGuardrail = null;
      const result = document.querySelector("#margin-result");
      result.className = "notice error";
      result.textContent = error.message;
    }
  };

  const acquisitionInputIds = ["acq-aov","acq-cogs","acq-fulfillment","acq-fee","acq-returns","acq-other","acq-target","acq-planned-cac","acq-customers"];
  acquisitionInputIds.forEach(id => document.querySelector("#" + id).addEventListener("input", () => {
    currentAcquisitionGuardrail = null;
    const result = document.querySelector("#acq-result");
    result.className = "notice";
    result.textContent = "Inputs changed. Recalculate the acquisition ceiling before using this result.";
  }));
  document.querySelector("#acq-calculate").onclick = () => {
    try {
      const value = id => {
        const raw = document.querySelector("#" + id).value.trim();
        return raw === "" ? "" : Number(raw);
      };
      currentAcquisitionGuardrail = calculateAcquisitionGuardrail({
        averageOrderValue:value("acq-aov"),
        productCost:value("acq-cogs"),
        fulfillmentCost:value("acq-fulfillment"),
        paymentFeeRate:value("acq-fee") === "" ? "" : value("acq-fee") / 100,
        returnAllowance:value("acq-returns"),
        otherVariableCosts:value("acq-other"),
        targetContribution:value("acq-target"),
        plannedCAC:value("acq-planned-cac"),
        expectedCustomers:value("acq-customers")
      });
      const g = currentAcquisitionGuardrail;
      const f = formatAcquisitionGuardrail(g);
      const result = document.querySelector("#acq-result");
      result.className = "notice " + (g.viableAtTarget && (g.plannedCACWithinTarget !== false) ? "success" : "error");
      result.innerHTML = '<b>' + (g.viableAtTarget ? "Your target contribution is achievable before acquisition cost." : "Your target contribution is not achievable with these inputs, even before advertising.") + '</b>' +
        '<div class="grid"><div class="card span-4"><div class="small muted">Contribution before marketing</div><div class="metric">' + esc(f.contributionBeforeMarketing) + '</div></div>' +
        '<div class="card span-4"><div class="small muted">Maximum CAC at your target</div><div class="metric">' + esc(f.maxAllowableCAC) + '</div></div>' +
        '<div class="card span-4"><div class="small muted">Break-even CAC</div><div class="metric">' + esc(f.breakEvenCAC) + '</div></div>' +
        '<div class="card span-4"><div class="small muted">Break-even ROAS (ad-only equivalent)</div><div class="metric">' + esc(f.breakEvenROAS) + '</div></div>' +
        '<div class="card span-4"><div class="small muted">Target ROAS (ad-only equivalent)</div><div class="metric">' + esc(f.targetROAS) + '</div></div>' +
        '<div class="card span-4"><div class="small muted">Maximum acquisition budget at expected new customers</div><div class="metric">' + esc(f.maximumAcquisitionBudget) + '</div></div></div>' +
        (g.plannedCAC === null ? '<p class="small muted">Enter your planned CAC to check whether a proposed acquisition cost preserves your target.</p>' :
          '<p><b>Planned CAC:</b> ' + money(g.plannedCAC) + ' · <b>Contribution after planned CAC:</b> ' + money(g.contributionAfterPlannedCAC) + ' · ' +
          (g.plannedCACWithinTarget ? '<span class="good">Within target</span>' : '<span class="bad">Above your allowable CAC by ' + money(g.plannedCAC - g.maxAllowableCAC) + '</span>') + '</p>') +
        (g.targetShortfall > 0.005 ? '<p><b>Target shortfall:</b> ' + money(g.targetShortfall) + ' per order before acquisition. Review price, product cost or fulfillment assumptions.</p>' : '') +
        '<p class="small muted">Calculated from the assumptions shown. ROAS equivalents divide gross order value by the CAC ceiling. Use them as paid-media ROAS targets only when the CAC amount represents paid media alone; blended CAC also includes sales labor, software, content, agency and other acquisition costs. These are planning ratios, not platform-reported results.</p>';
    } catch (error) {
      currentAcquisitionGuardrail = null;
      const result = document.querySelector("#acq-result");
      result.className = "notice error";
      result.textContent = error.message;
    }
  };

  document.querySelector("#generate-growth").onclick = async () => {
    const input = {
      business: document.querySelector("#growth-business").value,
      product: document.querySelector("#growth-product").value,
      audience: document.querySelector("#growth-audience").value,
      problem: document.querySelector("#growth-problem").value,
      buyerContext: document.querySelector("#growth-buyer-context").value,
      buyingTrigger: document.querySelector("#growth-buying-trigger").value,
      desiredOutcome: document.querySelector("#growth-desired-outcome").value,
      decisionCriteria: document.querySelector("#growth-decision-criteria").value,
      currentAlternative: document.querySelector("#growth-current-alternative").value,
      buyerConstraints: document.querySelector("#growth-buyer-constraints").value,
      fitBoundary: document.querySelector("#growth-fit-boundary").value,
      researchBasis: document.querySelector("#growth-research-basis").value,
      researchSampleSize: document.querySelector("#growth-research-sample-size").value,
      offer: document.querySelector("#growth-offer").value,
      proof: document.querySelector("#growth-proof").value,
      included: document.querySelector("#growth-included").value,
      mechanism: document.querySelector("#growth-mechanism").value,
      differentiator: document.querySelector("#growth-differentiator").value,
      objection: document.querySelector("#growth-objection").value,
      objectionAnswer: document.querySelector("#growth-objection-answer").value,
      cta: document.querySelector("#growth-cta").value,
      channel: document.querySelector("#growth-channel").value,
      promoGuardrail: currentGuardrail
    };
    if ([input.business, input.product, input.audience, input.problem, input.offer].some(x => !String(x).trim())) {
      notice("Complete the business, product, customer, problem and offer fields first.", "error");
      return;
    }
    const generateButton = document.querySelector("#generate-growth");
    const originalLabel = generateButton.textContent;
    generateButton.disabled = true;
    generateButton.textContent = "Checking your monthly allowance and building kit…";
    try {
      const { data, error } = await db.functions.invoke("generate-growth-pack", { body: input });
      if (error) {
        const details = await readFunctionError(error);
        throw new Error(details.body?.error || error.message || "The campaign kit could not be generated.");
      }
      if (data?.error || !data?.pack) {
        throw new Error(data?.error || "The campaign kit could not be generated.");
      }
      currentPack = data.pack;
      renderPack(currentPack);
      const usage = data.usage;
      if (usage && Number.isFinite(usage.remaining)) {
        notice("Campaign kit created. " + usage.remaining + " of " + usage.limit + " monthly kits remain on " + usage.plan + ".", "success");
      } else {
        notice("Campaign kit created.", "success");
      }
    } catch (error) {
      notice(error.message || "Could not generate the campaign kit.", "error");
    } finally {
      generateButton.disabled = false;
      generateButton.textContent = originalLabel;
    }
  };

  copyButton.onclick = async () => {
    if (!currentPack) return;
    try {
      await navigator.clipboard.writeText(formatGrowthPack(currentPack));
      notice("Complete campaign kit copied.", "success");
    } catch {
      notice("Clipboard access is unavailable. Select and copy the preview instead.", "error");
    }
  };

  downloadButton.onclick = () => {
    if (!currentPack) return;
    const blob = new Blob([formatGrowthPack(currentPack)], { type: "text/markdown;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    const safeName = String(currentPack.product || "campaign-kit").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 64) || "campaign-kit";
    link.href = url;
    link.download = safeName + "-campaign-kit.md";
    document.body.appendChild(link);
    link.click();
    link.remove();
    // Keep the object URL alive long enough for browsers to start the download.
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    notice("Campaign kit downloaded as a Markdown file.", "success");
  };

  saveButton.onclick = async () => {
    if (!currentPack) return;
    const pack = currentPack;
    const { error } = await db.from("growth_assets").insert({
      user_id: user.id,
      asset_name: pack.product + " campaign kit",
      business_name: pack.business,
      audience: pack.audience,
      primary_problem: pack.problem,
      offer: pack.offer,
      channel: pack.channel,
      content: pack,
      status: "draft"
    });
    if (error) {
      notice("Could not save campaign draft: " + error.message, "error");
      return;
    }
    notice("Campaign kit saved privately to your account.", "success");
    await loadLibrary();
  };

  async function loadLibrary() {
    const box = document.querySelector("#growth-library");
    const { data, error } = await db.from("growth_assets")
      .select("id,asset_name,business_name,channel,status,created_at,content")
      .order("created_at", { ascending: false }).limit(20);
    if (error) {
      box.textContent = "Could not load saved drafts: " + error.message;
      return;
    }
    saved = data || [];
    box.innerHTML = saved.length
      ? '<div class="table-wrap"><table><thead><tr><th>Campaign</th><th>Business</th><th>Focus</th><th>Status</th><th>Created</th><th></th></tr></thead><tbody>' +
        saved.map((item, i) => '<tr><td>' + esc(item.asset_name) + '</td><td>' + esc(item.business_name) + '</td><td>' + esc(item.channel) + '</td><td><span class="pill">' + esc(item.status) + '</span></td><td>' + new Date(item.created_at).toLocaleDateString() + '</td><td><button data-growth-load="' + i + '">Open draft</button></td></tr>').join("") +
        '</tbody></table></div>'
      : '<div class="empty">No saved campaign kits yet. Generate your first draft above.</div>';
    box.querySelectorAll("[data-growth-load]").forEach(button => {
      button.onclick = () => {
        const item = saved[Number(button.dataset.growthLoad)];
        if (!item || !item.content) return;
        currentPack = item.content;
        renderPack(currentPack);
        window.scrollTo({ top: 0, behavior: "smooth" });
      };
    });
  }

  function selectedMetrics() {
    const integerIds = ["scorecard-visits","scorecard-leads","scorecard-clicks","scorecard-orders"];
    const moneyIds = ["scorecard-revenue","scorecard-refunds","scorecard-discounts","scorecard-fulfillment","scorecard-fees","scorecard-spend"];
    const optionalMoneyIds = ["scorecard-product-cost","scorecard-other-costs","scorecard-first-revenue","scorecard-first-discounts","scorecard-first-refunds","scorecard-first-product-cost","scorecard-first-fulfillment","scorecard-first-fees","scorecard-first-other-costs"];
    const optionalCountIds = ["scorecard-new-customers","scorecard-first-orders"];
    const requiredIds = [...integerIds,...moneyIds];
    const empty = requiredIds.filter(id => document.querySelector("#" + id).value.trim() === "");
    if (empty.length) throw new Error("Complete every required scorecard field. Enter 0 only when the measured value is truly zero; do not use zero for unknown data.");
    const value = id => Number(document.querySelector("#" + id).value);
    const optionalValue = id => document.querySelector("#" + id).value.trim() === "" ? null : value(id);
    if (requiredIds.some(id => !Number.isFinite(value(id)) || value(id) < 0) ||
        integerIds.some(id => !Number.isInteger(value(id))) ||
        optionalMoneyIds.some(id => optionalValue(id) !== null && (!Number.isFinite(optionalValue(id)) || optionalValue(id) < 0)) ||
        optionalCountIds.some(id => optionalValue(id) !== null && (!Number.isInteger(optionalValue(id)) || optionalValue(id) < 0))) {
      throw new Error("Enter valid non-negative whole counts and monetary amounts. Optional fields may remain blank when unknown.");
    }
    return {
      growth_asset_id: document.querySelector("#scorecard-campaign").value,
      period_start: document.querySelector("#scorecard-start").value,
      period_end: document.querySelector("#scorecard-end").value,
      landing_visits: value("scorecard-visits"),
      leads: value("scorecard-leads"),
      clicks: value("scorecard-clicks"),
      orders: value("scorecard-orders"),
      gross_revenue: value("scorecard-revenue"),
      refunds: value("scorecard-refunds"),
      discounts: value("scorecard-discounts"),
      fulfillment_cost: value("scorecard-fulfillment"),
      platform_fees: value("scorecard-fees"),
      marketing_spend: value("scorecard-spend"),
      product_cost: optionalValue("scorecard-product-cost"),
      other_variable_costs: optionalValue("scorecard-other-costs"),
      new_customers: optionalValue("scorecard-new-customers"),
      first_time_orders: optionalValue("scorecard-first-orders"),
      first_time_gross_revenue: optionalValue("scorecard-first-revenue"),
      first_time_discounts: optionalValue("scorecard-first-discounts"),
      first_time_refunds: optionalValue("scorecard-first-refunds"),
      first_time_product_cost: optionalValue("scorecard-first-product-cost"),
      first_time_fulfillment_cost: optionalValue("scorecard-first-fulfillment"),
      first_time_platform_fees: optionalValue("scorecard-first-fees"),
      first_time_other_variable_costs: optionalValue("scorecard-first-other-costs")
    };
  }

  function showMetrics(m) {
    const integrity = inspectCampaignMetrics(m);
    const economics = calculateCampaignEconomics(m);
    const firstTimeKnown = m.first_time_orders !== null && m.first_time_orders !== undefined && m.first_time_orders !== "";
    const firstRevenueKnown = [m.first_time_gross_revenue,m.first_time_discounts,m.first_time_refunds].every(value => value !== null && value !== undefined && value !== "");
    const firstTimeNetRevenue = firstRevenueKnown ? Number(m.first_time_gross_revenue) - Number(m.first_time_discounts) - Number(m.first_time_refunds) : null;
    const repeatOrders = firstTimeKnown && Number(m.first_time_orders) <= Number(m.orders) ? Number(m.orders) - Number(m.first_time_orders) : null;
    const repeatRevenue = firstRevenueKnown && firstTimeNetRevenue >= 0 && firstTimeNetRevenue <= economics.revenueAfterRefunds ? economics.revenueAfterRefunds - firstTimeNetRevenue : null;
    const visitRate = m.landing_visits ? (m.orders / m.landing_visits * 100) : 0;
    const leadRate = m.landing_visits ? (m.leads / m.landing_visits * 100) : 0;
    const clickRate = m.landing_visits ? (m.clicks / m.landing_visits * 100) : 0;
    const costPerOrder = m.orders ? m.marketing_spend / m.orders : null;
    const money = n => new Intl.NumberFormat("en-US",{style:"currency",currency:"USD"}).format(n);
    const contributionLabel = economics.contributionAfterListedVariableCosts === null
      ? "Contribution after product and other variable costs"
      : "Contribution after listed variable costs";
    const contributionValue = economics.contributionAfterListedVariableCosts === null
      ? "Not available — enter both cost fields"
      : money(economics.contributionAfterListedVariableCosts);
    const contributionClass = economics.contributionAfterListedVariableCosts === null
      ? ""
      : economics.contributionAfterListedVariableCosts >= 0 ? "good" : "bad";
    document.querySelector("#scorecard-result").innerHTML =
      '<div class="grid"><div class="card span-4"><div class="small muted">Contribution before product / other costs</div><div class="metric">' + money(economics.contributionBeforeProductAndOtherCosts) + '</div></div>' +
      '<div class="card span-4"><div class="small muted">' + contributionLabel + '</div><div class="metric ' + contributionClass + '">' + contributionValue + '</div></div>' +
      '<div class="card span-4"><div class="small muted">Actual CAC per new customer</div><div class="metric">' + (economics.actualCAC === null ? "Not available" : money(economics.actualCAC)) + '</div></div>' +
      '<div class="card span-4"><div class="small muted">First-purchase orders</div><div class="metric">' + (firstTimeKnown ? Number(m.first_time_orders) : "Unknown") + '</div></div>' +
      '<div class="card span-4"><div class="small muted">Repeat orders (derived)</div><div class="metric">' + (repeatOrders === null ? "Unknown" : repeatOrders) + '</div></div>' +
      '<div class="card span-4"><div class="small muted">First-purchase net revenue</div><div class="metric">' + (firstRevenueKnown ? money(firstTimeNetRevenue) : "Unknown") + '</div></div>' +
      '<div class="card span-4"><div class="small muted">Repeat-customer net revenue (derived)</div><div class="metric">' + (repeatRevenue === null ? "Unknown" : money(repeatRevenue)) + '</div></div>' +
      '<div class="card span-4"><div class="small muted">First-time share of net revenue</div><div class="metric">' + (economics.firstTimeRevenueShare === null ? "Unknown" : (economics.firstTimeRevenueShare * 100).toFixed(1) + "%") + '</div></div>' +
      '<div class="card span-4"><div class="small muted">First-time contribution before acquisition</div><div class="metric">' + (economics.firstTimeContributionBeforeMarketing === null ? "Incomplete — enter all first-order costs" : money(economics.firstTimeContributionBeforeMarketing)) + '</div></div>' +
      '<div class="card span-4"><div class="small muted">First-time cohort contribution after campaign spend</div><div class="metric">' + (economics.firstTimeContributionAfterAcquisition === null ? "Unavailable — reconcile cohort and costs" : money(economics.firstTimeContributionAfterAcquisition)) + '</div></div>' +
      '<div class="card span-4"><div class="small muted">First-time contribution per new customer</div><div class="metric">' + (economics.firstTimeContributionPerNewCustomer === null ? "Unavailable" : money(economics.firstTimeContributionPerNewCustomer)) + '</div></div>' +
      '<div class="card span-4"><div class="small muted">Visit-to-order rate</div><div class="metric">' + visitRate.toFixed(2) + '%</div></div>' +
      '<div class="card span-4"><div class="small muted">Lead conversion rate</div><div class="metric">' + leadRate.toFixed(2) + '%</div></div>' +
      '<div class="card span-4"><div class="small muted">Click-through rate</div><div class="metric">' + clickRate.toFixed(2) + '%</div></div>' +
      '<div class="card span-4"><div class="small muted">Marketing spend per order</div><div class="metric">' + (costPerOrder === null ? "—" : money(costPerOrder)) + '</div></div>' +
      '<div class="card span-4"><div class="small muted">Gross revenue / campaign spend</div><div class="metric">' + (economics.actualROAS === null ? "—" : economics.actualROAS.toFixed(2) + "x") + '</div></div></div>' +
      '<div class="notice">' + (firstTimeKnown && Number(m.first_time_orders) > Number(m.orders) ? "First-purchase orders exceed total orders. Correct the reporting scope before relying on the split. " : "") + (m.new_customers !== null && m.new_customers !== undefined && firstTimeKnown && Number(m.new_customers) !== Number(m.first_time_orders) ? "New-customer count and first-purchase order count differ; review attribution, reporting period and duplicate handling. " : "") + (repeatRevenue !== null && repeatRevenue < 0 ? "Derived repeat-customer revenue is negative; the first-time / total revenue scopes do not reconcile. " : "") + (economics.actualCAC === null
        ? "Actual CAC is unavailable until you enter a known new-customer count greater than zero. Orders are not a substitute for new customers."
        : "Actual CAC is campaign spend divided by " + economics.newCustomers + " owner-attributed new customers.") +
        " Contribution after listed variable costs requires both total product cost and other variable costs. First-time contribution requires complete first-order costs and revenue, plus matching first-order and new-customer counts. It subtracts the full campaign spend and is not causal attribution. Blank values remain unknown, not zero.</div>" +
      (() => {
        const next = recommendNextExperiment(m);
        const experiment = next.experiment;
        return '<div class="card span-12"><div class="eyebrow">NEXT BEST EXPERIMENT · ' + esc(next.status.replaceAll("_", " ")) + '</div><h3>' + esc(next.recommendation) + '</h3><p class="small muted">' + esc(next.evidence) + '</p>' +
          (experiment ? '<p><b>Focus:</b> ' + esc(experiment.focus) + '</p><p><b>Hypothesis:</b> ' + esc(experiment.hypothesis) + '</p><p><b>Smallest test:</b> ' + esc(experiment.change) + '</p><p><b>Primary metric:</b> ' + esc(experiment.primaryMetric) + '</p><p><b>Guardrail:</b> ' + esc(experiment.guardrail) + '</p><p><b>Minimum observation:</b> ' + esc(experiment.minimumWindow) + '</p><p><b>Stop condition:</b> ' + esc(experiment.stopCondition) + '</p>' : '') +
          '<p class="small muted">This is a rule-based suggestion from manually entered counts, not live customer intelligence, causal proof or an instruction to change a live campaign.</p></div>';
      })() +
      '<p class="small muted">Calculated from owner-entered figures. Contribution is not net profit; fixed overhead, taxes, financing and omitted costs are excluded. CAC uses new customers rather than orders. ROAS is gross revenue divided by campaign spend, not profit. Attribution is not independently verified.</p>' +
      (integrity.warnings.length ? '<div class="notice error"><b>Measurement integrity warnings</b><ul>' + integrity.warnings.map(x => '<li>' + esc(x) + '</li>').join('') + '</ul></div>' : '<div class="notice success">No basic count consistency issues detected. This does not verify the source data.</div>');
  }
  document.querySelector("#scorecard-start").value = new Date().toISOString().slice(0,10);
  document.querySelector("#scorecard-end").value = new Date().toISOString().slice(0,10);
  document.querySelector("#scorecard-calc").onclick = () => {
    try { showMetrics(selectedMetrics()); } catch (error) { notice(error.message, "error"); }
  };
  document.querySelector("#scorecard-save").onclick = async () => {
    try {
      const metrics = selectedMetrics();
      if (!metrics.growth_asset_id) throw new Error("Choose a saved campaign asset first.");
      if (!metrics.period_start || !metrics.period_end || metrics.period_end < metrics.period_start) throw new Error("Choose a valid reporting period.");
      const { error } = await db.from("growth_campaign_metrics").insert({ ...metrics, user_id: user.id });
      if (error) throw error;
      showMetrics(metrics);
      notice("Campaign scorecard saved. These are owner-entered figures, not independently verified attribution.", "success");
      await loadScorecardHistory();
    } catch (error) { notice(error.message || "Could not save scorecard.", "error"); }
  };

  async function loadScorecardHistory() {
    const box = document.querySelector("#scorecard-history");
    const { data, error } = await db.from("growth_campaign_metrics")
      .select("id,growth_asset_id,period_start,period_end,landing_visits,leads,clicks,orders,gross_revenue,refunds,discounts,fulfillment_cost,platform_fees,marketing_spend,product_cost,other_variable_costs,new_customers,first_time_orders,first_time_gross_revenue,first_time_discounts,first_time_refunds,first_time_product_cost,first_time_fulfillment_cost,first_time_platform_fees,first_time_other_variable_costs,created_at")
      .order("period_end", { ascending: false }).limit(20);
    if (error) { box.textContent = "Could not load scorecards: " + error.message; return; }
    const rows = data || [];
    box.innerHTML = rows.length
      ? '<h4>Recent campaign results</h4><div class="table-wrap"><table><thead><tr><th>Campaign</th><th>Period</th><th>Visits</th><th>Orders</th><th>Revenue</th><th>Contribution after listed costs</th><th>First orders</th><th>First-time net revenue</th><th>First-time contribution after spend</th><th>Repeat orders</th><th>Actual CAC</th></tr></thead><tbody>' +
        rows.map(row => {
          const asset = saved.find(item => item.id === row.growth_asset_id);
          const economics = calculateCampaignEconomics(row);
          const contribution = economics.contributionAfterListedVariableCosts === null ? "Incomplete" : money(economics.contributionAfterListedVariableCosts);
          const cac = economics.actualCAC === null ? "—" : money(economics.actualCAC);
          const firstContribution = economics.firstTimeContributionAfterAcquisition === null ? "Incomplete" : money(economics.firstTimeContributionAfterAcquisition);
          const firstKnown = row.first_time_orders !== null && row.first_time_orders !== undefined;
          const revenueKnown = [row.first_time_gross_revenue,row.first_time_discounts,row.first_time_refunds].every(value => value !== null && value !== undefined);
          const firstNet = revenueKnown ? Number(row.first_time_gross_revenue) - Number(row.first_time_discounts) - Number(row.first_time_refunds) : null;
          return '<tr><td>' + esc(asset ? asset.asset_name : "Campaign") + '</td><td>' + esc(row.period_start) + ' – ' + esc(row.period_end) + '</td><td>' + row.landing_visits + '</td><td>' + row.orders + '</td><td>' + money(row.gross_revenue) + '</td><td>' + contribution + '</td><td>' + (firstKnown ? row.first_time_orders : '—') + '</td><td>' + (revenueKnown ? money(firstNet) : '—') + '</td><td>' + firstContribution + '</td><td>' + (firstKnown && row.first_time_orders <= row.orders ? row.orders - row.first_time_orders : '—') + '</td><td>' + cac + '</td></tr>';
        }).join("") + '</tbody></table></div>'
      : '<p class="small muted">No campaign results recorded yet.</p>';
  }

  await loadLibrary();
  const campaignSelect = document.querySelector("#scorecard-campaign");
  campaignSelect.innerHTML = '<option value="">Choose a saved campaign</option>' + saved.map(item => '<option value="' + esc(item.id) + '">' + esc(item.asset_name) + '</option>').join("");
  await loadScorecardHistory();
}
