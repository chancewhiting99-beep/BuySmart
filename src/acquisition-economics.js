const number = value => value === "" || value === null || value === undefined ? NaN : Number(value);
const money = value => Number(value).toFixed(2);

/**
 * Calculates a conservative per-order customer-acquisition ceiling.
 * Inputs are owner-entered assumptions. AOV is assumed to be net of discounts
 * and exclusive of sales tax. This is contribution before fixed overhead and tax.
 */
export function calculateAcquisitionGuardrail(input = {}) {
  const averageOrderValue = number(input.averageOrderValue);
  const productCost = number(input.productCost);
  const fulfillmentCost = number(input.fulfillmentCost);
  const paymentFeeRate = number(input.paymentFeeRate);
  const returnAllowance = number(input.returnAllowance);
  const otherVariableCosts = number(input.otherVariableCosts);
  const targetContribution = number(input.targetContribution);
  const plannedCAC = input.plannedCAC === "" || input.plannedCAC === null || input.plannedCAC === undefined
    ? null : number(input.plannedCAC);
  const expectedCustomers = input.expectedCustomers === "" || input.expectedCustomers === null || input.expectedCustomers === undefined
    ? null : number(input.expectedCustomers);

  const required = [averageOrderValue, productCost, fulfillmentCost, paymentFeeRate, returnAllowance, otherVariableCosts, targetContribution];
  if (required.some(value => !Number.isFinite(value))) {
    throw new Error("Complete every required cost and contribution field. Leave optional fields blank if unknown.");
  }
  if (averageOrderValue <= 0 || [productCost, fulfillmentCost, returnAllowance, otherVariableCosts, targetContribution].some(value => value < 0) || paymentFeeRate < 0 || paymentFeeRate >= 1) {
    throw new Error("Enter a positive average order value, non-negative costs and target, and a payment fee from 0% up to (but not including) 100%.");
  }
  if (plannedCAC !== null && (!Number.isFinite(plannedCAC) || plannedCAC < 0)) {
    throw new Error("Planned customer acquisition cost must be a non-negative amount.");
  }
  if (expectedCustomers !== null && (!Number.isInteger(expectedCustomers) || expectedCustomers < 1)) {
    throw new Error("Expected orders must be a whole number of at least 1, or left blank.");
  }

  const paymentFees = averageOrderValue * paymentFeeRate;
  const contributionBeforeMarketing = averageOrderValue - paymentFees - productCost - fulfillmentCost - returnAllowance - otherVariableCosts;
  const breakEvenCAC = contributionBeforeMarketing >= 0 ? contributionBeforeMarketing : null;
  const maxAllowableCAC = Math.max(0, contributionBeforeMarketing - targetContribution);
  const breakEvenROAS = contributionBeforeMarketing > 0 ? averageOrderValue / contributionBeforeMarketing : null;
  const targetROAS = maxAllowableCAC > 0 ? averageOrderValue / maxAllowableCAC : null;
  const contributionAfterPlannedCAC = plannedCAC === null ? null : contributionBeforeMarketing - plannedCAC;
  const plannedCACWithinTarget = plannedCAC === null ? null : plannedCAC <= maxAllowableCAC + 0.005;
  const maximumAcquisitionBudget = expectedCustomers === null ? null : maxAllowableCAC * expectedCustomers;
  const targetShortfall = Math.max(0, targetContribution - contributionBeforeMarketing);

  return {
    averageOrderValue, productCost, fulfillmentCost, paymentFeeRate, paymentFees,
    returnAllowance, otherVariableCosts, targetContribution, plannedCAC, expectedCustomers,
    contributionBeforeMarketing, breakEvenCAC, maxAllowableCAC, breakEvenROAS, targetROAS,
    contributionAfterPlannedCAC, plannedCACWithinTarget, maximumAcquisitionBudget, targetShortfall,
    viableAtTarget: targetShortfall <= 0.005
  };
}

export function formatAcquisitionGuardrail(result) {
  const fmt = value => "$" + money(value);
  return {
    contributionBeforeMarketing: fmt(result.contributionBeforeMarketing),
    breakEvenCAC: result.breakEvenCAC === null ? "No positive CAC" : fmt(result.breakEvenCAC),
    maxAllowableCAC: fmt(result.maxAllowableCAC),
    breakEvenROAS: result.breakEvenROAS === null ? "Unavailable" : result.breakEvenROAS.toFixed(2) + "x",
    targetROAS: result.targetROAS === null ? "No positive target CAC" : result.targetROAS.toFixed(2) + "x",
    maximumAcquisitionBudget: result.maximumAcquisitionBudget === null ? "Enter expected new customers to calculate" : fmt(result.maximumAcquisitionBudget)
  };
}
