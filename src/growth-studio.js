import { buildBuyerMarketInsights } from "./buyer-market-insights.js";
const clean = (value) => String(value ?? "").replace(/[\u0000-\u001f\u007f]/g, " ").replace(/\s+/g, " ").trim();
const sentence = (value) => clean(value).replace(/[.!?]+$/, "");
const lowerStart = (value) => { const text = sentence(value); return text ? text[0].toLowerCase() + text.slice(1) : text; };
const list = (value) => clean(value).split(/[,;\n]+/).map(clean).filter(Boolean);
const fallback = (value, text) => clean(value) || text;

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

function buildBuyerObjections(input) {
  const supplied = clean(input.objection);
  const answer = clean(input.objectionAnswer);
  const questions = supplied ? [supplied] : [
    "Will this work for my situation?",
    "What exactly do I receive, and what will I need to do?",
    "How much time, effort or additional cost is involved?"
  ];
  return questions.map(question => ({
    question: question.endsWith("?") ? question : question + "?",
    response: answer || "[Add a direct answer based on confirmed product details, requirements and terms. Do not guess.]",
    responseStatus: answer ? "owner_supplied_needs_verification" : "answer_needed",
    evidenceNeeded: answer
      ? "Verify this answer against current product behavior, limitations, requirements, price and published terms."
      : "Confirm the relevant product details, limitations, requirements, price and terms before answering."
  }));
}

export function reviewMarketingClaims(input) {
  const fields = [
    ["Offer wording", input.offer],
    ["Differentiator", input.differentiator],
    ["Proof", input.proof],
    ["Deliverables", input.included],
    ["Buyer objection answer", input.objectionAnswer]
  ];
  const patterns = [
    { label: "guarantee or risk-free promise", regex: /\b(?:guarantee(?:d|s)?|risk[- ]free|no risk)\b/gi },
    { label: "absolute or superiority claim", regex: /(?:\b(?:best|number one|leading|top[- ]rated|industry[- ]leading)\b|#1)/gi },
    { label: "proven-result claim", regex: /\b(?:proven|clinically proven|scientifically proven)\b/gi },
    { label: "quantified result or savings claim", regex: /\b(?:increase|boost|grow|save|earn|generate|recover|double|triple)\w*\b[^.!?]{0,60}?\b(?:by\s+)?(?:\d+(?:\.\d+)?%|\$[\d,]+|\d+x)(?![\w])/gi },
    { label: "specific speed or time promise", regex: /\b(?:instant(?:ly)?|in\s+\d+\s+(?:minutes?|hours?|days?))\b/gi }
  ];
  const findings = [];
  for (const [field, raw] of fields) {
    const text = clean(raw);
    if (!text) continue;
    for (const pattern of patterns) {
      const matches = [...text.matchAll(new RegExp(pattern.regex.source, pattern.regex.flags))].map(match => match[0]);
      if (matches.length) findings.push({
        field, category: pattern.label, phrases: [...new Set(matches)],
        action: "Provide reliable evidence and confirm the wording is accurate, current, permissioned where relevant, and not misleading before publishing."
      });
    }
  }
  return {
    status: findings.length ? "review_required" : "no_keyword_flags",
    findings,
    disclaimer: "This is a limited keyword screen, not a fact-check; it does not verify claims. It can miss risky claims and flag harmless wording. Review every material claim and its evidence before publishing."
  };
}

export function assessOfferClarity(input) {
  const checks = [
    { key: "business", label: "Business identity", provided: Boolean(clean(input.business)), why: "The buyer should know who is making the offer.", nextStep: "Use the public-facing business or brand name." },
    { key: "product", label: "What is being sold", provided: Boolean(clean(input.product)), why: "A buyer needs to understand the actual product or service.", nextStep: "Name the product or service in plain language." },
    { key: "audience", label: "Intended buyer", provided: Boolean(clean(input.audience)), why: "Specific buyer context helps relevant buyers recognize fit.", nextStep: "Describe the people or businesses most likely to need this." },
    { key: "problem", label: "Buyer problem", provided: Boolean(clean(input.problem)), why: "A recognizable problem gives the offer a meaningful reason to exist.", nextStep: "Describe the real situation in the buyer's own words." },
    { key: "offer", label: "Offer and intended outcome", provided: Boolean(clean(input.offer)), why: "The buyer needs to understand what is offered and what it is intended to help with.", nextStep: "State the offer plainly. Substantiate measurable or time-bound claims." },
    { key: "included", label: "Deliverables and scope", provided: list(input.included).length > 0, why: "Specific inclusions reduce uncertainty about what the buyer receives.", nextStep: "List real features, quantities, access, service scope and exclusions." },
    { key: "differentiator", label: "Meaningful difference", provided: Boolean(clean(input.differentiator)), why: "A concrete difference helps buyers compare options without empty superlatives.", nextStep: "Name a verifiable difference, or leave this blank rather than inventing one." },
    { key: "proof", label: "Credible proof", provided: Boolean(clean(input.proof)), why: "Evidence helps a buyer judge whether the offer deserves trust.", nextStep: "Add permissioned proof, a demonstration, sample or documented product fact. Never manufacture proof." },
    { key: "objectionAnswer", label: "Answer to a buyer concern", provided: Boolean(clean(input.objectionAnswer)), why: "An unanswered concern can prevent a confident decision.", nextStep: "Answer using confirmed product behavior and published terms." },
    { key: "cta", label: "Next step", provided: Boolean(clean(input.cta)), why: "A clear next step helps an interested buyer act without guessing.", nextStep: "Choose one action that accurately describes what happens after the click." }
  ];
  const provided = checks.filter(check => check.provided).length;
  return {
    score: provided, total: checks.length,
    coveragePercent: Math.round(provided / checks.length * 100),
    label: "Offer detail coverage",
    disclaimer: "This is a completeness checklist based only on information entered. It does not measure copy quality, predict conversion or guarantee sales.",
    checks: checks.map(({ key, label, provided, why, nextStep }) => ({
      key, label, status: provided ? "provided_needs_review" : "missing", why, nextStep
    })),
    nextPriority: checks.find(check => !check.provided)?.label || "Review every supplied claim, term and deliverable before publishing."
  };
}

export function buildGrowthPack(input) {
  const business = clean(input.business);
  const product = clean(input.product);
  const audience = clean(input.audience);
  const problem = sentence(input.problem);
  const offer = clean(input.offer);
  const suppliedProof = clean(input.proof);
  const differentiator = clean(input.differentiator);
  const included = list(input.included);
  const objection = clean(input.objection);
  const objectionAnswer = clean(input.objectionAnswer);
  const cta = fallback(input.cta, "See how it works");
  const channel = fallback(input.channel, "omnichannel");
  const buyerProblem = lowerStart(problem);
  const quotedProblem = "“" + problem + "”";
  const offerNote = "Offer wording is owner-provided. Substantiate measurable, comparative or time-bound outcome claims before publishing.";
  const offerText = sentence(offer);
  const proofStatus = suppliedProof ? "owner_supplied" : "missing";
  const proofNote = suppliedProof
    ? "The following proof was supplied by the business owner. Verify permission, accuracy, context and substantiation before publishing."
    : "No proof was supplied. The campaign intentionally makes no testimonial, customer-result, performance or popularity claim.";
  const differentiatorLine = differentiator
    ? "A stated point of difference to explain and substantiate: " + differentiator
    : "[Explain what is meaningfully different about this product, if anything. Do not claim uniqueness without evidence.]";
  const includedLine = included.length
    ? included.map(item => "• " + item).join("\n")
    : "[List the actual deliverables, features or service scope. Confirm quantities, access, timing and exclusions.]";
  const headline = offerText;
  const subheadline = product + " is for " + audience + " facing this problem: " + quotedProblem + ". Review the details below to decide whether it fits your situation.";
  const positioning = business + " offers " + product + " for " + audience + " who need to address this problem: " + quotedProblem + ". The offer: " + offerText + ".";
  const buyerSnapshot = {
    audience,
    problem,
    decisionContext: "The buyer needs to understand whether the product fits their situation, what they receive, what effort or cost is involved, and what evidence supports the promise.",
    unknowns: [
      ...(!included.length ? ["Exact deliverables and scope"] : []),
      ...(!differentiator ? ["Meaningful point of difference"] : []),
      ...(!suppliedProof ? ["Credible proof or demonstration"] : []),
      "Price, refund terms, delivery timing and support terms unless supplied elsewhere"
    ]
  };
  const landing = {
    headline,
    subheadline,
    bullets: [
      "The situation this is intended to help with: " + problem + ".",
      "What is included: " + (included.length ? included.join("; ") : "[Confirm the exact deliverables before publishing.]"),
      differentiator ? "What to compare: " + differentiator : "[Add a specific, supportable reason to choose this offer, or remove this point.]"
    ],
    proof: suppliedProof || null,
    proofNote,
    cta
  };
  const social = [
    {name:"Problem recognition", purpose:"Help the right buyer recognize the situation without implying everyone has it.", copy: "For " + audience + ": if this sounds familiar, " + quotedProblem + ", this may be worth a closer look. " + product + " is offered to help address that situation. " + offerText + " " + cta + ": [link]"},
    {name:"What to evaluate", purpose:"Make the offer easier to assess rather than relying on hype.", copy:"Before choosing a solution, get clear on the problem, what is included and what the next step requires. " + product + " is designed for " + audience + " facing this problem: " + quotedProblem + ". Review the details: [link]"},
    {name:"Offer and fit", purpose:"Invite a qualified next step and let unsuitable buyers self-select out.", copy:"Considering " + product + "? It is intended for " + audience + " who want to address this problem: " + quotedProblem + ". " + offerText + " Check the details to see whether it fits your needs. " + cta + ": [link]"}
  ];
  if (suppliedProof) {
    social[1].copy += " Owner-supplied proof to review before use: " + suppliedProof;
  }
  const emails = [
    {stage:"Welcome / requested information", purpose:"Set context and help the subscriber understand what they asked to receive.", subject:"A useful starting point for " + product, body:"Hello,\n\nThanks for your interest in " + business + ". You described the issue as: " + quotedProblem + ".\n\nHere is the information you requested: [insert the promised resource or details].\n\nIf you are evaluating " + product + ", start with the fit, inclusions and requirements: [link].\n\n" + cta + ": [link]\n\n[Business name]"},
    {stage:"Education / decision support", purpose:"Help the reader assess the problem and compare options.", subject:"What to check before choosing a solution", body:"Hello,\n\nWhen evaluating ways to address the issue you described — " + quotedProblem + " — compare the actual scope, setup required, ongoing effort and total cost—not just the headline promise.\n\n" + product + " is intended for " + audience + ". Here is what is currently confirmed: " + (included.length ? included.join("; ") : "[Add verified product inclusions.]") + ".\n\nReview the full details and decide whether it fits: [link]\n\n[Business name]"},
    {stage:"Offer / considered next step", purpose:"Present one clear action without pressure or invented urgency.", subject:"Is " + product + " a fit for you?", body:"Hello,\n\nIf the issue you described — " + quotedProblem + " — is a priority, you can review " + product + " and decide whether the offer matches your needs.\n\n" + offerText + "\n\nWhat is included: " + (included.length ? included.join("; ") : "[Confirm deliverables and scope before sending.]") + ".\n\nQuestions to resolve before deciding: [Add accurate answers about price, requirements, timing, support and terms.]\n\n" + cta + ": [link]\n\nIf these messages are sent as marketing, send only to contacts with valid channel-specific consent and include the required sender identity and unsubscribe mechanism.\n\n[Business name]"}
  ];
  const calendar = [
    {day:"Day 1",theme:"Name the buyer's problem",brief:"Describe the specific situation in the buyer's language. Avoid claiming it affects everyone or inventing statistics.",asset:"Problem-recognition post",buyerQuestion:"Is this relevant to me?"},
    {day:"Day 2",theme:"Show the product honestly",brief:"Use a real walkthrough, screenshot, sample or demonstration. Clearly distinguish what the product does from what the buyer must do.",asset:"Product demonstration",buyerQuestion:"What is it and how does it work?"},
    {day:"Day 3",theme:"Teach something useful",brief:"Give one practical step the buyer can use even if they do not purchase.",asset:"Educational post or guide",buyerQuestion:"Can I trust this business to be useful?"},
    {day:"Day 4",theme:"Substantiate the promise",brief:suppliedProof ? "Review and publish the owner-supplied proof only after checking accuracy, permission and context." : "Do not manufacture a testimonial or result. Publish a product demonstration, sample or transparent explanation instead.",asset:suppliedProof ? "Verified proof asset" : "Transparent product walkthrough",buyerQuestion:"What evidence supports the offer?"},
    {day:"Day 5",theme:"Answer a real concern",brief:"Use a customer question or the supplied objection. Answer only with verified product details; leave unknown policy questions unanswered until confirmed.",asset:"FAQ / objection response",buyerQuestion:"What might make this unsuitable?"},
    {day:"Day 6",theme:"Explain the offer clearly",brief:"State who it is for, the exact inclusions, price and requirements where confirmed, plus one next step.",asset:"Offer explanation",buyerQuestion:"What do I get and what do I do next?"},
    {day:"Day 7",theme:"Invite a decision and learn",brief:"Invite questions or the chosen CTA. Review actual engagement and sales data before deciding what to repeat.",asset:"Follow-up / measurement review",buyerQuestion:"What is my next step?"}
  ];
  const automation = [
    {trigger:"A person explicitly requests a resource or subscribes with recorded, channel-specific marketing consent.",step:"Deliver the requested resource. Keep transactional delivery separate from optional marketing enrollment.",wait:"Immediately after the request"},
    {trigger:"The contact remains eligible for marketing under the recorded consent and suppression rules.",step:"Send one useful educational follow-up. Recheck consent and suppression immediately before sending.",wait:"After 2 days"},
    {trigger:"The contact remains eligible and has not purchased, based on a verified store event.",step:"Send the offer explanation with verified inclusions, terms and one CTA. Do not infer purchase status from email opens or clicks.",wait:"After 3 more days"},
    {trigger:"A purchase is confirmed by a trusted commerce integration.",step:"Suppress acquisition promotions as appropriate and begin a separate post-purchase experience based on actual order details.",wait:"On verified purchase"}
  ];
  const digitalAsset = {
    title: product + " Action Guide",
    format: "Completed, editable buyer action guide — review business-specific facts before distribution",
    promise: "A practical, step-by-step guide to help " + audience + " assess and take a more informed next step on this problem: " + quotedProblem + ".",
    audienceFit: "This guide is written for " + audience + ". It focuses on the situation described by the business: " + problem + ".",
    introduction: "Use this guide to turn a broad concern into a clear, manageable decision. Work through the steps, record what you know, mark what remains uncertain, and choose one small action that can produce useful evidence.",
    steps: [
      { title: "Describe the current situation", purpose: "Separate the observable problem from assumptions about its cause.", instructions: ["Write down what is happening in plain language: " + problem + ".", "Record when and where the issue appears, how often it occurs, and who is affected. Use real observations; if you do not have a measurement, write “not measured.”", "List what you have directly observed separately from what you suspect may be causing it.", "Identify what happens if nothing changes. Include practical consequences, but do not invent financial losses."], output: "A one-paragraph current-state statement and a list of observed facts, assumptions and unknowns." },
      { title: "Define a useful outcome", purpose: "Make progress observable without treating an aspiration as a guarantee.", instructions: ["Describe what would be different if the problem were better managed.", "Choose one primary indicator that can be observed or measured. Define its numerator, denominator, source and reporting period where relevant.", "Record the current baseline if it is known. If it is not known, make baseline measurement the first task.", "Set a review date and a minimum acceptable result before changing the process."], output: "One outcome statement, one measurement definition, a baseline or explicit baseline gap, and a review date." },
      { title: "Map constraints and requirements", purpose: "Avoid choosing a solution that cannot be implemented in the real operating environment.", instructions: ["List budget, time, people, tools, technical access, inventory, policy and approval constraints.", "Write down what must remain true: customer experience, data privacy, consent, service quality, brand voice and contribution target.", "Identify systems or people that must be involved and who can approve a change.", "Mark every requirement as confirmed, assumed or unknown. Do not treat an assumption as a compatibility fact."], output: "A requirements list with owner, evidence and status for each important item." },
      { title: "Compare practical options", purpose: "Evaluate the proposed offer against alternatives rather than relying on persuasive wording.", instructions: ["Include at least one option to improve the current process and one option to do nothing for now.", "Compare each option on fit, total cost, setup effort, ongoing effort, reversibility, risks and evidence available.", "Check the exact inclusions, exclusions, dependencies, cancellation terms and support arrangements before committing.", "For this offer, verify the included items: " + (included.length ? included.join("; ") : "[The business must confirm exact inclusions before this guide is distributed.]") + ".", "Treat this stated difference as a question to verify, not proof of superiority: " + (differentiator || "[No differentiator was supplied.]")], output: "A side-by-side comparison and a list of questions that must be answered before purchase or implementation." },
      { title: "Run the smallest responsible test", purpose: "Learn before making a large or hard-to-reverse commitment.", instructions: ["Choose one change that directly tests the most important assumption.", "Write the hypothesis in this form: “If we change [one thing] for [defined audience/context], then [defined measure] should move because [reason].”", "Choose a limited test window and define a stop condition for customer harm, unexpected cost, consent problems or a worsening primary measure.", "Keep other major variables stable where practical. Record what changed and when.", "Do not send messages, publish content, change a live store or spend advertising money without the required permissions and approvals."], output: "A test card with hypothesis, scope, owner, start/end date, primary measure, guardrail and stop condition." },
      { title: "Review evidence and choose the next move", purpose: "Make the next decision from observed results, not from optimism or a single vanity metric.", instructions: ["Compare the result with the baseline and the pre-set review criteria.", "Check data quality, missing periods, duplicate events, refunds, discounts, fees and other relevant costs.", "Record unexpected effects and feedback, including negative outcomes.", "Choose one action: keep, revise, repeat with a controlled change, or stop.", "Write down what would change your mind. Preserve the record so the next review has context."], output: "A short decision record explaining what happened, what remains uncertain and the next action." }
    ],
    worksheet: [
      { label: "Current situation", prompt: "What is happening? Include a real example and where the observation came from.", fields: ["Observation", "Source", "Date / period", "Who is affected"] },
      { label: "Evidence versus assumption", prompt: "Which statements are directly supported, and which are still hypotheses?", fields: ["Observed facts", "Assumptions", "Unknowns", "How to verify"] },
      { label: "Desired outcome", prompt: "What practical change would count as progress?", fields: ["Outcome", "Primary measure", "Baseline", "Target / threshold", "Review date"] },
      { label: "Constraints", prompt: "What limits the options or must be protected?", fields: ["Budget", "Time", "People / skills", "Tools / access", "Privacy / consent", "Contribution / cost limit"] },
      { label: "Option comparison", prompt: "Compare the current approach, this offer and at least one alternative.", fields: ["Option", "Fit", "Total cost", "Setup effort", "Ongoing effort", "Risks", "Evidence still needed"] },
      { label: "Small test", prompt: "What is the smallest safe test that can reduce the biggest uncertainty?", fields: ["Hypothesis", "One change", "Audience / scope", "Primary measure", "Guardrail", "Stop condition", "Owner", "Test dates"] },
      { label: "Decision record", prompt: "What did the evidence show, and what will happen next?", fields: ["Result", "Data limitations", "Customer impact", "Decision", "Next action", "What would change this decision"] }
    ],
    workedExample: {
      label: "Illustrative example only — not a benchmark or customer result",
      context: "A hypothetical online shop notices that some visitors add an item to a cart but do not complete checkout. The owner does not yet know why.",
      method: ["Observed fact: cart additions are recorded, but the checkout completion rate has not been checked for the same period.", "Assumption to test: unexpected delivery costs may be contributing. This is only a hypothesis.", "Small test: first inspect the checkout steps and confirm whether delivery costs are shown clearly before payment. Do not change multiple things at once.", "Measure: define checkout starts and completed orders from the same analytics source and period; verify events before interpreting the rate.", "Decision: keep, revise or stop the test based on the measured result and any customer-experience or contribution impact."],
      lesson: "The example shows a decision process, not a promised outcome. No percentage improvement, revenue lift or causal effect is implied."
    },
    checklist: ["I have described the problem using an observable example.", "I have separated verified facts from assumptions and unknowns.", "I have defined an outcome and a measurable indicator.", "I have documented the baseline or stated that it is not yet known.", "I have listed the constraints and requirements that matter.", "I have compared the offer with realistic alternatives, including doing nothing.", "I have verified the actual inclusions, exclusions, terms and compatibility.", "I have selected a small, reversible test with a stop condition.", "I have checked customer consent, privacy and operational approvals where relevant.", "I have recorded the result and chosen a next step based on evidence."],
    decisionTemplate: "We are choosing to [keep / revise / repeat / stop] because [observed evidence]. The strongest supporting evidence is [source and period]. The biggest remaining uncertainty is [unknown]. Our next action is [action], owned by [person], due [date]. We will reconsider if [specific evidence or guardrail].",
    nextStep: "Complete the worksheet before selecting or purchasing a solution. If the offer is a fit, review its current inclusions, price, requirements, support and cancellation terms on the official offer page.",
    safetyNote: "This guide is an educational decision aid, not legal, financial, accounting or professional advice. It does not promise sales, savings or performance. Replace illustrative examples with verified business-specific evidence before publication."
  };
  const metrics = [
    "Qualified landing-page visits and the source of each visit",
    "Primary CTA clicks divided by eligible landing-page visits",
    "Valid opt-ins divided by eligible landing-page visits, with consent source recorded",
    "Orders and refunds from a verified commerce source, not inferred from clicks",
    "Revenue less refunds, discounts, product cost, fulfillment, platform fees and campaign spend",
    "Unsubscribe, complaint and bounce rates for consented email campaigns",
    "Repeat purchase or renewal only where supported by verified order data"
  ];
  const reviewChecklist = [
    "Can the intended buyer recognize their real situation in the opening message?",
    "Does every stated benefit follow from the supplied product facts?",
    "Are deliverables, exclusions, price, timing and support terms confirmed?",
    "Is every testimonial, statistic and performance claim supplied, permissioned and substantiated?",
    "Does every channel use the same offer and one clear primary CTA?",
    "Are links, tracking, consent, suppression and unsubscribe requirements checked before use?"
  ];
  const objections = buildBuyerObjections(input);
  const offerClarity = assessOfferClarity(input);
  const claimReview = reviewMarketingClaims(input);
  const buyerInsights = buildBuyerMarketInsights({ ...input, buyerObjection: input.objection });
  return {business,product,audience,problem,offer,offerNote,proof:suppliedProof,proofStatus,proofNote,differentiator,included,objection,objectionAnswer,offerClarity,claimReview,buyerInsights,cta,channel,positioning,buyerSnapshot,landing,social,emails,calendar,automation,digitalAsset,metrics,reviewChecklist,objections,promoGuardrail:input.promoGuardrail || null};
}

export function formatGrowthPack(pack) {
  const lines = [
    "# " + pack.business + " — Buyer-centered campaign kit",
    "## Buyer and positioning\n" + pack.positioning + "\\n\\n" + pack.offerNote,
    "## Buyer decision snapshot\n**Who this is for:** " + pack.buyerSnapshot.audience + "\n**Problem:** " + pack.buyerSnapshot.problem + "\n**Decision context:** " + pack.buyerSnapshot.decisionContext + "\n**Still needs confirmation:**\n" + pack.buyerSnapshot.unknowns.map(x => "- " + x).join("\n"),
    "## Buyer market insight profile — owner-supplied, not independently verified\n" + pack.buyerInsights.coverage.score + "/" + pack.buyerInsights.coverage.total + " attributes supplied (" + pack.buyerInsights.coverage.percentage + "% coverage; completeness only).\n" + pack.buyerInsights.coverage.disclaimer + "\n**Evidence basis:** " + pack.buyerInsights.evidence.label + ". " + pack.buyerInsights.evidence.note + (pack.buyerInsights.evidence.sampleSize ? " Owner-reported sample size: " + pack.buyerInsights.evidence.sampleSize + "." : "") + "\n" + pack.buyerInsights.attributes.map(x => "- **" + x.label + ":** " + (x.value || "Unknown — " + x.prompt) + " (" + x.statusLabel + ")").join("\n") + "\n**Message alignment prompts:**\n" + (pack.buyerInsights.messageGuidance.length ? pack.buyerInsights.messageGuidance.map(x => "- " + x.purpose + ": " + x.detail).join("\n") : "No additional buyer decision context supplied.") + "\n" + pack.buyerInsights.privacyNote,
    "## Offer detail coverage — completeness checklist, not a sales prediction\n" + pack.offerClarity.score + "/" + pack.offerClarity.total + " details supplied (" + pack.offerClarity.coveragePercent + "%).\n" + pack.offerClarity.disclaimer + "\n" + pack.offerClarity.checks.map(x => "- [" + (x.status === "missing" ? " " : "x") + "] " + x.label + ": " + (x.status === "missing" ? x.nextStep : "Provided — verify accuracy and support before publishing.")).join("\n"),
    "## Marketing claim review — keyword screen only\n" + pack.claimReview.disclaimer + "\n" + (pack.claimReview.findings.length ? pack.claimReview.findings.map(x => "- **" + x.field + " — " + x.category + ":** " + x.phrases.join(", ") + ". " + x.action).join("\n") : "No keyword flags detected. This does not verify claims or prove that copy is safe."),
    "## Landing page\n# " + pack.landing.headline + "\n" + pack.landing.subheadline + "\n\n" + pack.landing.bullets.map(x => "- " + x).join("\n") + "\n\n**CTA:** " + pack.landing.cta + (pack.landing.proof ? "\n\n**Owner-supplied proof — verify before publishing:** " + pack.landing.proof : "\n\n**Proof status:** No proof supplied; no proof claim is included."),
    "## Social drafts\n" + pack.social.map(x => "### " + x.name + "\n_" + x.purpose + "_\n\n" + x.copy).join("\n\n"),
    "## Email drafts — consent required before marketing send\n" + pack.emails.map(x => "### " + x.stage + "\n_" + x.purpose + "_\n\n**Subject:** " + x.subject + "\n\n" + x.body).join("\n\n"),
    "## Buyer questions to answer honestly\n" + pack.objections.map(x => "**" + x.question + "**\n" + x.response + "\nEvidence to gather: " + x.evidenceNeeded).join("\n\n"),
    "## Seven-day campaign plan\n" + pack.calendar.map(x => "- **" + x.day + " — " + x.theme + ":** " + x.brief + "\n  - Asset: " + x.asset + "\n  - Buyer question: " + x.buyerQuestion).join("\n"),
    "## Follow-up automation blueprint — inactive draft only\n" + pack.automation.map((x,i) => (i+1) + ". **Trigger:** " + x.trigger + "\n   **Action:** " + x.step + "\n   **Timing:** " + x.wait).join("\n\n"),
    "## Completed buyer action guide\n# " + pack.digitalAsset.title + "\n\n**Format:** " + pack.digitalAsset.format + "\n\n**Who it is for:** " + pack.digitalAsset.audienceFit + "\n\n**Purpose:** " + pack.digitalAsset.promise + "\n\n" + pack.digitalAsset.introduction + "\n\n" + pack.digitalAsset.steps.map((step, i) => "### Step " + (i + 1) + ": " + step.title + "\n**Purpose:** " + step.purpose + "\n\n" + step.instructions.map(item => "- " + item).join("\n") + "\n\n**Output:** " + step.output).join("\n\n") + "\n\n## Worksheets\n" + pack.digitalAsset.worksheet.map(section => "### " + section.label + "\n" + section.prompt + "\n\n" + section.fields.map(field => "- " + field + ": __________________________________").join("\n")).join("\n\n") + "\n\n## Worked example\n_" + pack.digitalAsset.workedExample.label + "_\n\n" + pack.digitalAsset.workedExample.context + "\n\n" + pack.digitalAsset.workedExample.method.map(item => "- " + item).join("\n") + "\n\n" + pack.digitalAsset.workedExample.lesson + "\n\n## Completion checklist\n" + pack.digitalAsset.checklist.map(item => "- [ ] " + item).join("\n") + "\n\n## Decision record template\n" + pack.digitalAsset.decisionTemplate + "\n\n## Next step\n" + pack.digitalAsset.nextStep + "\n\n" + pack.digitalAsset.safetyNote,
    "## Measurement plan\n" + pack.metrics.map(x => "- " + x).join("\n"),
    "## Pre-publication review\n" + pack.reviewChecklist.map(x => "- [ ] " + x).join("\n"),
    pack.promoGuardrail ? "## Margin-safe promotion guardrail\n**Maximum discount:** " + pack.promoGuardrail.maxDiscountAmount.toFixed(2) + " (" + pack.promoGuardrail.maxDiscountPercent.toFixed(1) + "%)\n**Planned discount:** " + pack.promoGuardrail.plannedDiscountRate.toFixed(1) + "%\n**Contribution at planned discount:** " + pack.promoGuardrail.plannedContribution.toFixed(2) + "\n**Status:** " + (pack.promoGuardrail.safe ? "Within target" : "Outside target") + "\n\nEstimate only. Confirm all cost and fee assumptions." : "",
    "_Draft only. No email/SMS is sent, no social post is published and no advertising spend is initiated. Review all claims, links, consent and channel rules before use._"
  ].filter(Boolean);
  return lines.join("\n\n");
}
