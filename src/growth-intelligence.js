const nonblank = value => typeof value === "string" && value.trim().length > 0;

export function assessGrowthReadiness(input = {}) {
  const blockers = [];
  const warnings = [];
  const strengths = [];
  const required = [
    ["business", "Business or brand identity is missing."],
    ["product", "The product or offer being marketed is not defined."],
    ["audience", "The intended customer is not specific enough to evaluate."],
    ["problem", "The customer problem is not described."],
    ["offer", "The promised value or offer is not defined."]
  ];
  for (const [key, message] of required) {
    if (nonblank(input[key])) strengths.push(message.replace(" is missing.", " is defined.").replace(" is not defined.", " is defined."));
    else blockers.push(message);
  }
  if (nonblank(input.proof)) strengths.push("Real proof or a differentiator has been supplied.");
  else warnings.push("No customer proof or product evidence supplied. Avoid unsupported claims.");
  if (nonblank(input.cta)) strengths.push("A call to action is defined.");
  else blockers.push("The next action for the customer is missing.");
  if (input.economicsKnown) strengths.push("Promotion economics have been checked against owner-entered assumptions.");
  else warnings.push("Unit economics have not been checked. Product cost, fulfillment, fees and target contribution may change the decision.");
  if (input.tracking === "verified") strengths.push("Tracking events are reported as tested and verified by the owner.");
  else if (input.tracking === "planned") warnings.push("A tracking plan exists, but event collection has not been verified.");
  else warnings.push("Tracking readiness is unknown. You may not be able to measure the campaign outcome.");
  const total = required.length + 4;
  const score = Math.round(strengths.length / total * 100);
  return {
    score,
    headline: blockers.length ? "Readiness gaps need attention" : warnings.length ? "Promising foundation, with unknowns" : "Core readiness checks passed",
    summary: strengths.length + " of " + total + " readiness signals are present. This is a checklist score, not a prediction of sales.",
    blockers, warnings, strengths
  };
}

export function preflightCampaign(input = {}) {
  const blockers = [];
  const warnings = [];
  const strengths = [];
  for (const [key, label] of [["business","Business"],["product","Product / offer"],["audience","Audience"],["problem","Customer problem"],["offer","Offer value"],["cta","Call to action"]]) {
    if (nonblank(input[key])) strengths.push(label + " is defined.");
    else blockers.push(label + " is missing.");
  }
  let destinationValid = false;
  if (nonblank(input.destination)) {
    try {
      const url = new URL(input.destination);
      destinationValid = url.protocol === "https:" && Boolean(url.hostname);
    } catch {}
  }
  if (destinationValid) strengths.push("HTTPS campaign destination is provided.");
  else blockers.push("Provide a valid HTTPS destination URL and verify it opens the intended page.");
  if (input.tracking === "verified") strengths.push("Tracking is marked verified.");
  else if (input.tracking === "planned") warnings.push("Tracking is planned but not verified. Test events before launch.");
  else blockers.push("Tracking status is unknown. Define and test the campaign measurement plan.");
  if (input.channel === "email" || input.channel === "sms") {
    if (input.consent === "verified") strengths.push("Channel- and purpose-specific consent is marked verified.");
    else blockers.push("Email/SMS audience consent is not verified. Do not send marketing messages.");
  }
  if (!input.economicsKnown) warnings.push("Promotion economics have not been checked; confirm contribution and allowable acquisition cost.");
  if (!nonblank(input.proof)) warnings.push("No real proof was supplied. Remove claims that cannot be substantiated.");
  return {
    ready: blockers.length === 0,
    headline: blockers.length ? "Do not launch yet" : warnings.length ? "Preflight passed with warnings" : "Preflight checks passed",
    summary: blockers.length + " blocking issues and " + warnings.length + " warnings found. This is a preparation check, not a legal review or guarantee of campaign performance.",
    blockers, warnings, strengths
  };
}

export function inspectCampaignMetrics(metrics = {}) {
  const warnings = [];
  const countKeys = ["landing_visits","leads","clicks","orders"];
  for (const key of countKeys) {
    if (!Number.isFinite(Number(metrics[key])) || Number(metrics[key]) < 0 || !Number.isInteger(Number(metrics[key]))) {
      warnings.push(key.replaceAll("_"," ") + " must be a non-negative whole number.");
    }
  }
  const visits = Number(metrics.landing_visits) || 0;
  for (const [key,label] of [["leads","Leads"],["clicks","Clicks"],["orders","Orders"]]) {
    if (Number(metrics[key]) > visits && visits >= 0) warnings.push(label + " exceed landing visits. Check event definitions, reporting periods and duplicate tracking.");
  }
  for (const key of ["gross_revenue","refunds","discounts","fulfillment_cost","platform_fees","marketing_spend"]) {
    if (!Number.isFinite(Number(metrics[key])) || Number(metrics[key]) < 0) warnings.push(key.replaceAll("_"," ") + " must be a non-negative amount.");
  }
  for (const key of ["product_cost","other_variable_costs","first_time_product_cost","first_time_fulfillment_cost","first_time_platform_fees","first_time_other_variable_costs"]) {
    if (metrics[key] !== undefined && metrics[key] !== null && metrics[key] !== "" &&
        (!Number.isFinite(Number(metrics[key])) || Number(metrics[key]) < 0)) {
      warnings.push(key.replaceAll("_"," ") + " must be blank (unknown) or a non-negative amount.");
    }
  }
  if (metrics.new_customers !== undefined && metrics.new_customers !== null && metrics.new_customers !== "" &&
      (!Number.isInteger(Number(metrics.new_customers)) || Number(metrics.new_customers) < 0)) {
    warnings.push("New customers must be blank (unknown) or a non-negative whole number.");
  }
  if (metrics.first_time_orders !== undefined && metrics.first_time_orders !== null && metrics.first_time_orders !== "" &&
      (!Number.isInteger(Number(metrics.first_time_orders)) || Number(metrics.first_time_orders) < 0)) {
    warnings.push("First-purchase orders must be blank (unknown) or a non-negative whole number.");
  }
  if (metrics.first_time_orders !== undefined && metrics.first_time_orders !== null && metrics.first_time_orders !== "" &&
      Number(metrics.first_time_orders) > Number(metrics.orders)) {
    warnings.push("First-purchase orders exceed total orders. Check that both counts use the same period and attribution scope.");
  }
  for (const key of ["first_time_gross_revenue","first_time_discounts","first_time_refunds"]) {
    if (metrics[key] !== undefined && metrics[key] !== null && metrics[key] !== "" &&
        (!Number.isFinite(Number(metrics[key])) || Number(metrics[key]) < 0)) {
      warnings.push(key.replaceAll("_"," ") + " must be blank (unknown) or a non-negative amount.");
    }
  }
  if (metrics.first_time_orders !== undefined && metrics.first_time_orders !== null && metrics.first_time_orders !== "" &&
      metrics.new_customers !== undefined && metrics.new_customers !== null && metrics.new_customers !== "" &&
      Number(metrics.first_time_orders) !== Number(metrics.new_customers)) {
    warnings.push("First-purchase order count differs from distinct new customers. Review first-order and customer attribution before interpreting the split.");
  }
  if (metrics.first_time_gross_revenue !== undefined && metrics.first_time_gross_revenue !== null && metrics.first_time_gross_revenue !== "" &&
      metrics.first_time_discounts !== undefined && metrics.first_time_discounts !== null && metrics.first_time_discounts !== "" &&
      metrics.first_time_refunds !== undefined && metrics.first_time_refunds !== null && metrics.first_time_refunds !== "" &&
      Number(metrics.first_time_discounts) + Number(metrics.first_time_refunds) > Number(metrics.first_time_gross_revenue)) {
    warnings.push("First-purchase discounts and refunds exceed first-purchase gross revenue. Review the reporting period and deduction scope.");
  }
  if (metrics.first_time_orders === 0 && Number(metrics.first_time_gross_revenue) > 0) {
    warnings.push("First-purchase revenue is positive while first-purchase orders are zero. Check the count and revenue scopes.");
  }
  if (metrics.first_time_gross_revenue !== undefined && metrics.first_time_gross_revenue !== null && metrics.first_time_gross_revenue !== "" &&
      Number(metrics.first_time_gross_revenue) > Number(metrics.gross_revenue)) {
    warnings.push("First-purchase gross revenue exceeds total gross revenue. Check that both values use the same reporting scope.");
  }
  const cohortCostPairs = [
    ["first_time_product_cost","product_cost","First-purchase product cost exceeds total product cost."],
    ["first_time_fulfillment_cost","fulfillment_cost","First-purchase fulfillment cost exceeds total fulfillment cost."],
    ["first_time_platform_fees","platform_fees","First-purchase fees exceed total platform fees."],
    ["first_time_other_variable_costs","other_variable_costs","First-purchase other variable costs exceed total other variable costs."]
  ];
  for (const [cohortKey,totalKey,message] of cohortCostPairs) {
    const cohort = metrics[cohortKey], total = metrics[totalKey];
    if (cohort !== undefined && cohort !== null && cohort !== "" &&
        total !== undefined && total !== null && total !== "" &&
        Number(cohort) > Number(total)) warnings.push(message + " Check that both figures use the same period and cost definition.");
  }
  if (Number(metrics.refunds) + Number(metrics.discounts) > Number(metrics.gross_revenue)) {
    warnings.push("Refunds and discounts exceed gross revenue. Check whether reporting periods, tax treatment or discount deductions are being double-counted.");
  }
  if (visits === 0 && (Number(metrics.leads) > 0 || Number(metrics.clicks) > 0 || Number(metrics.orders) > 0)) {
    warnings.push("Activity exists with zero recorded visits. The traffic denominator may be missing or events may use different scopes.");
  }
  return { warnings };
}
