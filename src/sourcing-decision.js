import { classifyComparableEvidence } from "./evidence-quality.js";

export function evaluateSourcingDecision(input, records = [], verificationEvents = []) {
  const numeric = ["purchaseCost", "expectedSalePrice", "feeRate", "shippingCost", "packagingCost", "promotionCost", "returnAllowance", "targetProfit", "targetRoi"];
  for (const key of numeric) {
    if (!Number.isFinite(Number(input[key])) || Number(input[key]) < 0) throw new Error("Enter valid non-negative " + key);
  }
  if (Number(input.expectedSalePrice) <= 0) throw new Error("Expected sale price must be greater than zero");
  if (Number(input.feeRate) >= 1) throw new Error("Fee rate must be below 100%");
  const sale = Number(input.expectedSalePrice), fee = Number(input.feeRate);
  const fees = sale * fee;
  const fixedCosts = Number(input.purchaseCost) + Number(input.shippingCost) + Number(input.packagingCost) + Number(input.promotionCost) + Number(input.returnAllowance);
  const estimatedProfit = sale - fees - fixedCosts;
  const roi = Number(input.purchaseCost) > 0 ? estimatedProfit / Number(input.purchaseCost) * 100 : 0;
  const breakEven = (fixedCosts) / (1 - fee);
  const evidence = records.map(record => classifyComparableEvidence(record, verificationEvents));
  const verified = evidence.filter(item => item.category === "verified_completed_sale");
  const userReported = evidence.filter(item => item.category === "user_reported_sale");
  const asking = evidence.filter(item => item.category === "active_asking_price");
  const retail = evidence.filter(item => item.category === "retail_price_reference");
  const financialPass = estimatedProfit >= Number(input.targetProfit) && roi >= Number(input.targetRoi) * 100;
  const decision = estimatedProfit <= 0 ? "PASS" : financialPass && verified.length >= 2 ? "BUY" : "REVIEW";
  const evidenceGrade = verified.length >= 3 ? "STRONG" : verified.length >= 1 ? "LIMITED" : userReported.length ? "UNVERIFIED" : "INSUFFICIENT";
  const reasons = [];
  if (estimatedProfit <= 0) reasons.push("Estimated profit is not positive.");
  else if (estimatedProfit < Number(input.targetProfit)) reasons.push("Estimated profit is below your target.");
  if (roi < Number(input.targetRoi) * 100) reasons.push("Estimated ROI is below your target.");
  if (verified.length < 2) reasons.push("Fewer than two verified completed-sale records match this item; treat the resale price as uncertain.");
  if (userReported.length) reasons.push("User-reported sold records are not independently verified.");
  if (asking.length) reasons.push("Active asking prices are competition references, not completed sales.");
  if (retail.length) reasons.push("Retail price references do not establish resale demand.");
  if (!records.length) reasons.push("No matching comparable evidence was found.");
  return {
    decision, estimatedProfit, roi, breakEven, fees, evidenceGrade,
    evidenceCounts: { verified: verified.length, userReported: userReported.length, activeAsking: asking.length, retailReference: retail.length, unknown: evidence.filter(x => x.category === "unknown").length },
    reasons
  };
}
