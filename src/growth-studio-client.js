export function calculatePromoGuardrail(input) {
  const price = Number(input.price);
  const costOfGoods = Number(input.costOfGoods);
  const feeRate = Number(input.feeRate);
  const shipping = Number(input.shipping);
  const otherCosts = Number(input.otherCosts);
  const targetContribution = Number(input.targetContribution);
  const plannedDiscountRate = Number(input.plannedDiscountRate);
  const values = [price,costOfGoods,feeRate,shipping,otherCosts,targetContribution,plannedDiscountRate];
  if (values.some(value => !Number.isFinite(value)) ||
      price <= 0 || costOfGoods < 0 || feeRate < 0 || feeRate >= 1 ||
      shipping < 0 || otherCosts < 0 || targetContribution < 0 ||
      plannedDiscountRate < 0 || plannedDiscountRate > 100) {
    throw new Error("Enter a positive selling price, non-negative costs and target, a fee below 100%, and a discount from 0% to 100%.");
  }
  const fixedCosts = costOfGoods + shipping + otherCosts;
  const contributionAtFullPrice = price * (1 - feeRate) - fixedCosts;
  const revenueNeeded = (fixedCosts + targetContribution) / (1 - feeRate);
  const maxDiscountAmount = Math.max(0, Math.min(price, price - revenueNeeded));
  const maxDiscountPercent = maxDiscountAmount / price * 100;
  const plannedDiscountAmount = price * plannedDiscountRate / 100;
  const plannedRevenue = price - plannedDiscountAmount;
  const plannedContribution = plannedRevenue * (1 - feeRate) - fixedCosts;
  const canMeetTargetAtFullPrice = contributionAtFullPrice >= targetContribution;
  const safe = canMeetTargetAtFullPrice && plannedContribution >= targetContribution - 0.005;
  return { price, costOfGoods, feeRate, shipping, otherCosts, targetContribution, plannedDiscountRate, plannedDiscountAmount, plannedRevenue, contributionAtFullPrice, plannedContribution, maxDiscountAmount, maxDiscountPercent, canMeetTargetAtFullPrice, safe };
}


export function formatGrowthPack(pack) {
  const lines = [
    "# " + pack.business + " — Buyer-centered campaign kit",
    "## Buyer and positioning\n" + pack.positioning + "\\n\\n" + pack.offerNote,
    "## Buyer decision snapshot\n**Who this is for:** " + pack.buyerSnapshot.audience + "\n**Problem:** " + pack.buyerSnapshot.problem + "\n**Decision context:** " + pack.buyerSnapshot.decisionContext + "\n**Still needs confirmation:**\n" + pack.buyerSnapshot.unknowns.map(x => "- " + x).join("\n"),
    "## Buyer market insight profile — owner-supplied, not independently verified\n" + pack.buyerInsights.coverage.score + "/" + pack.buyerInsights.coverage.total + " attributes supplied (" + pack.buyerInsights.coverage.percentage + "% coverage; completeness only).\n" + pack.buyerInsights.coverage.disclaimer + "\n**Evidence basis:** " + pack.buyerInsights.evidence.label + ". " + pack.buyerInsights.evidence.note + (pack.buyerInsights.evidence.sampleSize ? " Owner-reported sample size: " + pack.buyerInsights.evidence.sampleSize + "." : "") + "\n" + pack.buyerInsights.attributes.map(x => "- **" + x.label + ":** " + (x.value || "Unknown — " + x.prompt) + " (" + x.statusLabel + ")").join("\n") + "\n**Message alignment prompts:**\n" + (pack.buyerInsights.messageGuidance.length ? pack.buyerInsights.messageGuidance.map(x => "- " + x.purpose + ": " + x.detail).join("\n") : "No additional buyer decision context supplied.") + "\n" + pack.buyerInsights.privacyNote,
    "## Offer detail coverage — completeness checklist, not a sales prediction\n" + pack.offerClarity.score + "/" + pack.offerClarity.total + " details supplied (" + pack.offerClarity.coveragePercent + "%).\n" + pack.offerClarity.disclaimer + "\n" + pack.offerClarity.checks.map(x => "- [" + (x.status === "missing" ? " " : "x") + "] " + x.label + ": " + (x.status === "missing" ? x.nextStep : "Provided — verify accuracy and support before publishing.")).join("\n"),
    "## Marketing claim review — keyword screen only\n" + pack.claimReview.disclaimer + "\n" + (pack.claimReview.findings.length ? pack.claimReview.findings.map(x => "- **" + x.field + " — " + x.category + ":** " + x.phrases.join(", ") + ". " + x.action).join("\n") : "No keyword flags detected. This does not verify claims or prove that copy is safe."),
    "## Landing page package\n**Page title:** " + pack.landing.title + "\n**Meta description:** " + pack.landing.metaDescription + "\n\n# " + pack.landing.headline + "\n" + pack.landing.subheadline + "\n\n## The problem\n" + pack.landing.problemSection + "\n\n## Intended benefits\n" + pack.landing.benefits.map(x => "- " + x).join("\n") + "\n\n## What is included\n" + pack.landing.bullets.map(x => "- " + x).join("\n") + "\n\n## How it works\n" + pack.landing.howItWorks.map((x,i) => (i+1) + ". " + x).join("\n") + "\n\n## FAQ\n" + pack.landing.faq.map(x => "**" + x.question + "**\n" + x.answer).join("\n\n") + "\n\n## Trust and terms to complete\n" + pack.landing.trustAndTerms.map(x => "- " + x).join("\n") + "\n\n**CTA:** " + pack.landing.cta + (pack.landing.proof ? "\n\n**Owner-supplied proof — verify before publishing:** " + pack.landing.proof : "\n\n**Proof status:** No proof supplied; no proof claim is included."),
    "## Social drafts\n" + pack.social.map(x => "### " + x.name + "\n_" + x.purpose + "_\n\n" + x.copy).join("\n\n"),
    "## Email lifecycle drafts — apply eligibility and suppression before every send\n" + pack.emails.map(x => "### " + x.stage + " [" + x.sequenceType + "]\n_" + x.purpose + "_\n\n**Timing:** " + x.timing + "\n**Trigger:** " + x.trigger + "\n**Eligibility:** " + x.eligibility + "\n**Consent:** " + x.consentRequired + "\n**Suppression:** " + x.suppression + "\n**Stop conditions:** " + x.stopConditions + "\n\n**Subject:** " + x.subject + "\n**Preheader:** " + x.preheader + "\n\n" + x.body).join("\n\n"),
    "## Buyer questions to answer honestly\n" + pack.objections.map(x => "**" + x.question + "**\n" + x.response + "\nEvidence to gather: " + x.evidenceNeeded).join("\n\n"),
    "## Seven-day campaign plan\n" + pack.calendar.map(x => "- **" + x.day + " — " + x.theme + ":** " + x.brief + "\n  - Asset: " + x.asset + "\n  - Buyer question: " + x.buyerQuestion).join("\n"),
    "## Customer journey and follow-up blueprint — inactive draft only\n" + pack.automation.map((x,i) => "### " + (i+1) + ". " + x.name + "\n**Trigger:** " + x.trigger + "\n**Timing:** " + x.wait + "\n**Condition:** " + x.condition + "\n**If eligible:** " + x.ifTrue + "\n**If not eligible:** " + x.ifFalse + "\n**Success event:** " + x.successEvent + "\n**Exit conditions:** " + x.exitConditions + "\n**Exception handling:** " + x.exceptionHandling + "\n**Approval:** " + x.approvalRequired).join("\n\n"),
    "## Tracking and UTM plan\n" + pack.trackingPlan.map(x => "### " + x.event + "\n**When:** " + x.when + "\n**Properties:** " + x.properties.join(", ") + "\n**Rule:** " + x.rule).join("\n\n") + "\n\n**UTM source:** " + pack.utmPlan.source + "\n**UTM medium:** " + pack.utmPlan.medium + "\n**UTM campaign:** " + pack.utmPlan.campaign + "\n**UTM content:** " + pack.utmPlan.content + "\n**UTM term:** " + pack.utmPlan.term + "\n**Rule:** " + pack.utmPlan.rule,
    "## Completed buyer action guide\n# " + pack.digitalAsset.title + "\n\n**Format:** " + pack.digitalAsset.format + "\n\n**Who it is for:** " + pack.digitalAsset.audienceFit + "\n\n**Purpose:** " + pack.digitalAsset.promise + "\n\n" + pack.digitalAsset.introduction + "\n\n" + pack.digitalAsset.steps.map((step, i) => "### Step " + (i + 1) + ": " + step.title + "\n**Purpose:** " + step.purpose + "\n\n" + step.instructions.map(item => "- " + item).join("\n") + "\n\n**Output:** " + step.output).join("\n\n") + "\n\n## Worksheets\n" + pack.digitalAsset.worksheet.map(section => "### " + section.label + "\n" + section.prompt + "\n\n" + section.fields.map(field => "- " + field + ": __________________________________").join("\n")).join("\n\n") + "\n\n## Worked example\n_" + pack.digitalAsset.workedExample.label + "_\n\n" + pack.digitalAsset.workedExample.context + "\n\n" + pack.digitalAsset.workedExample.method.map(item => "- " + item).join("\n") + "\n\n" + pack.digitalAsset.workedExample.lesson + "\n\n## Completion checklist\n" + pack.digitalAsset.checklist.map(item => "- [ ] " + item).join("\n") + "\n\n## Decision record template\n" + pack.digitalAsset.decisionTemplate + "\n\n## Next step\n" + pack.digitalAsset.nextStep + "\n\n" + pack.digitalAsset.safetyNote,
    "## Measurement plan\n" + pack.metrics.map(x => "- " + x).join("\n"),
    "## Pre-publication review\n" + pack.reviewChecklist.map(x => "- [ ] " + x).join("\n"),
    pack.acquisitionGuardrail ? "## Profit-first customer acquisition guardrail\\n**Contribution before ads:** " + pack.acquisitionGuardrail.contributionBeforeAds.toFixed(2) + "\\n**Break-even CAC:** " + pack.acquisitionGuardrail.breakEvenCustomerAcquisitionCost.toFixed(2) + "\\n**Allowable CAC at target contribution:** " + pack.acquisitionGuardrail.allowableCustomerAcquisitionCost.toFixed(2) + "\\n**Break-even ROAS:** " + (pack.acquisitionGuardrail.breakEvenRoas === null ? "Not viable on first order" : pack.acquisitionGuardrail.breakEvenRoas.toFixed(2) + "x") + "\\n**Target ROAS:** " + (pack.acquisitionGuardrail.targetRoas === null ? "Not achievable on first order" : pack.acquisitionGuardrail.targetRoas.toFixed(2) + "x") + "\\n**Campaign spend ceiling:** " + pack.acquisitionGuardrail.plannedCampaignSpendCeiling.toFixed(2) + " for " + pack.acquisitionGuardrail.expectedOrders + " planned orders.\\n\\n**Assumptions:** " + pack.acquisitionGuardrail.assumptions.join(" ") + " ROAS is revenue divided by ad spend, not profit." : "",
    pack.promoGuardrail ? "## Margin-safe promotion guardrail\n**Maximum discount:** " + pack.promoGuardrail.maxDiscountAmount.toFixed(2) + " (" + pack.promoGuardrail.maxDiscountPercent.toFixed(1) + "%)\n**Planned discount:** " + pack.promoGuardrail.plannedDiscountRate.toFixed(1) + "%\n**Contribution at planned discount:** " + pack.promoGuardrail.plannedContribution.toFixed(2) + "\n**Status:** " + (pack.promoGuardrail.safe ? "Within target" : "Outside target") + "\n\nEstimate only. Confirm all cost and fee assumptions." : "",
    "_Draft only. No email/SMS is sent, no social post is published and no advertising spend is initiated. Review all claims, links, consent and channel rules before use._"
  ].filter(Boolean);
  return lines.join("\n\n");
}

