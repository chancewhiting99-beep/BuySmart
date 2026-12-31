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

const clean = (value) => String(value ?? "").trim();
const sentence = (value) => clean(value).replace(/[.!?]+$/, "");
export function buildGrowthPack(input) {
  const business = clean(input.business);
  const product = clean(input.product);
  const audience = clean(input.audience);
  const problem = sentence(input.problem);
  const offer = clean(input.offer);
  const proof = clean(input.proof) || "[Add a real customer result, review, demonstration, or product detail. Do not invent proof.]";
  const cta = clean(input.cta) || "See how it works";
  const channel = clean(input.channel) || "omnichannel";
  const outcome = offer.toLowerCase().startsWith("get ") ? offer.slice(4) : offer;
  const headline = `${offer}: a clearer way for ${audience} to ${problem.toLowerCase()}`;
  const positioning = `${business} helps ${audience} address ${problem.toLowerCase()} with ${product}.`;
  const landing = {
    headline,
    subheadline: `${product} is designed for ${audience} who need a practical way to address ${problem.toLowerCase()}. ${proof}`,
    bullets: [
      `Built around the problem: ${problem}.`,
      `A clear offer: ${offer}.`,
      `A next step customers can understand: ${cta}.`
    ],
    cta
  };
  const social = [
    {name:"Problem-first", copy:`If you're ${audience}, you may recognize this: ${problem}. ${business} created ${product} to make the next step clearer. ${offer}. ${cta}: [link]`},
    {name:"Practical value", copy:`A better process starts with solving the right problem. ${product} helps ${audience} address ${problem.toLowerCase()}. ${proof} Learn more: [link]`},
    {name:"Offer-led", copy:`For ${audience}: ${offer}. ${product} from ${business} is built to help with ${problem.toLowerCase()}. If that is a priority, ${cta.toLowerCase()}: [link]`}
  ];
  const emails = [
    {stage:"Welcome", subject:`A practical next step for ${audience}`, body:`Thanks for your interest in ${business}. You are here because ${problem.toLowerCase()}.\n\nStart by looking at ${product} and the way it is designed to help.\n\n${cta}: [link]\n\n[Business name]`},
    {stage:"Education", subject:`A clearer way to approach ${problem.toLowerCase()}`, body:`One useful place to start is to make the problem measurable: ${problem}.\n\n${product} gives ${audience} a practical next step. Here is the real detail that matters: ${proof}\n\nExplore the approach: [link]\n\n[Business name]`},
    {stage:"Offer", subject:`Would ${product} help with your next step?`, body:`If ${problem.toLowerCase()} is still taking time or creating friction, consider whether ${product} is a fit.\n\n${offer}.\n\n${cta}: [link]\n\nIf it is not relevant, you can ignore this message. [Include a compliant unsubscribe link when sent as marketing email.]\n\n[Business name]`}
  ];
  const calendar = [
    ["Day 1","Problem recognition","Share the costly problem and who it affects."],
    ["Day 2","How it works","Show the product or service in a real walkthrough."],
    ["Day 3","Useful education","Teach one practical step buyers can use immediately."],
    ["Day 4","Proof","Share a genuine review, case study, demonstration, or transparent product detail."],
    ["Day 5","Objection handling","Answer the most common buying concern honestly."],
    ["Day 6","Offer","Explain who the offer is for, what is included, and the next step."],
    ["Day 7","Follow-up","Invite questions and review engagement before repeating the campaign."]
  ].map(([day,theme,brief])=>({day,theme,brief}));
  const automation = [
    {trigger:"A visitor requests the guide or joins the mailing list with valid consent.",step:"Send the requested resource and a short welcome message.",wait:"Immediately"},
    {trigger:"The contact remains subscribed and has not purchased.",step:"Send one educational follow-up with a useful tip and a link to the product page.",wait:"After 2 days"},
    {trigger:"The contact remains subscribed and has not purchased.",step:"Send the offer explanation, genuine proof, and one clear call to action.",wait:"After 3 more days"},
    {trigger:"A purchase is confirmed by the connected store.",step:"Stop promotional follow-ups and move the customer into the post-purchase onboarding flow.",wait:"On purchase"}
  ];
  const digitalAsset = {
    title: product + " Action Kit",
    format: channel === "digital_product" ? "Paid digital product outline" : "Lead magnet / opt-in resource outline",
    promise: "A practical resource for " + audience + " to take the next step on " + problem.toLowerCase() + ".",
    sections: [
      "Problem diagnosis and who this is for",
      "The hidden cost of leaving the problem unresolved",
      "A step-by-step method to address the problem",
      "A checklist or worksheet the buyer can complete",
      "A simple implementation plan",
      "A relevant next step connected to the core offer"
    ],
    deliverables: ["Short PDF guide", "Editable worksheet", "One-page checklist", "Welcome email that delivers the resource"]
  };
  const metrics = ["Qualified landing-page visits","Opt-in conversion rate","Product-page click-through rate","Email delivery, click and unsubscribe rates","Orders attributed to each campaign","Revenue and contribution margin after discounts, fees and fulfillment","Repeat purchase or renewal rate"];
  return {business,product,audience,problem,offer,proof,cta,channel,positioning,landing,social,emails,calendar,automation,digitalAsset,metrics,promoGuardrail:input.promoGuardrail || null};
}
export function formatGrowthPack(pack) {
  const lines = [
    `# ${pack.business} — Growth Campaign Kit`,
    `## Positioning\n${pack.positioning}`,
    ...(pack.promoGuardrail ? [`## Margin-safe promotion guardrail\n**Maximum discount:** ${pack.promoGuardrail.maxDiscountAmount.toFixed(2)} (${pack.promoGuardrail.maxDiscountPercent.toFixed(1)}%)\n**Planned discount:** ${pack.promoGuardrail.plannedDiscountRate.toFixed(1)}%\n**Contribution at planned discount:** ${pack.promoGuardrail.plannedContribution.toFixed(2)}\n**Status:** ${pack.promoGuardrail.safe ? "Within target" : "Outside target"}\n\nEstimate only. Fee and cost assumptions must match the selling channel.`] : []),
    `## Landing page\n# ${pack.landing.headline}\n${pack.landing.subheadline}\n\n${pack.landing.bullets.map(x=>"- "+x).join("\n")}\n\n**CTA:** ${pack.landing.cta}`,
    `## Social posts\n${pack.social.map(x=>`### ${x.name}\n${x.copy}`).join("\n\n")}`,
    `## Email follow-up sequence\n${pack.emails.map(x=>`### ${x.stage}\n**Subject:** ${x.subject}\n\n${x.body}`).join("\n\n")}`,
    "## Digital asset outline\n**" + pack.digitalAsset.title + "** — " + pack.digitalAsset.format + "\n\n**Promise:** " + pack.digitalAsset.promise + "\n\n**Sections:**\n" + pack.digitalAsset.sections.map(x=>"- "+x).join("\n") + "\n\n**Deliverables:** " + pack.digitalAsset.deliverables.join(", "),
    `## Seven-day campaign plan\n${pack.calendar.map(x=>`- **${x.day} — ${x.theme}:** ${x.brief}`).join("\n")}`,
    `## Automation blueprint (draft only)\n${pack.automation.map((x,i)=>`${i+1}. **Trigger:** ${x.trigger}\n   **Action:** ${x.step}\n   **Timing:** ${x.wait}`).join("\n")}`,
    `## Measurement\n${pack.metrics.map(x=>"- "+x).join("\n")}`,
    `## Proof check\n${pack.proof}`,
    "_Draft assets only. Review claims, links, consent and channel rules before publishing or sending._"
  ];
  return lines.join("\n\n");
}
