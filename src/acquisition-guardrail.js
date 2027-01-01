const requiredNumbers = [
  "averageOrderValue", "productCost", "fulfillmentCost", "paymentFeeRate",
  "refundAllowanceRate", "otherVariableCosts", "targetContribution", "expectedOrders"
];

export function calculateAcquisitionGuardrail(input = {}) {
  for (const key of requiredNumbers) {
    if (input[key] === undefined || input[key] === null || input[key] === "") {
      throw new Error("Enter every acquisition-planning input. Use 0 only when a cost or allowance is genuinely zero.");
    }
  }
  const values = Object.fromEntries(requiredNumbers.map(key => [key, Number(input[key])]));
  if (Object.values(values).some(value => !Number.isFinite(value))) {
    throw new Error("Enter valid numeric values for every acquisition-planning input.");
  }
  const {
    averageOrderValue, productCost, fulfillmentCost, paymentFeeRate,
    refundAllowanceRate, otherVariableCosts, targetContribution, expectedOrders
  } = values;
  if (averageOrderValue <= 0 || productCost < 0 || fulfillmentCost < 0 ||
      paymentFeeRate < 0 || paymentFeeRate >= 1 ||
      refundAllowanceRate < 0 || refundAllowanceRate > 1 ||
      otherVariableCosts < 0 || targetContribution < 0 ||
      expectedOrders < 0 || !Number.isInteger(expectedOrders)) {
    throw new Error("Use a positive order value, non-negative costs and order count, fee below 100%, refund allowance from 0% to 100%, and a non-negative contribution target.");
  }

  // Conservative first-order model: refund allowance reduces retained revenue;
  // product cost is treated as fully incurred; payment fees are applied to gross AOV.
  const expectedRefundAllowance = averageOrderValue * refundAllowanceRate;
  const paymentFees = averageOrderValue * paymentFeeRate;
  const contributionBeforeAds = averageOrderValue - expectedRefundAllowance -
    productCost - fulfillmentCost - paymentFees - otherVariableCosts;
  const breakEvenCustomerAcquisitionCost = Math.max(0, contributionBeforeAds);
  const allowableCustomerAcquisitionCost = Math.max(0, contributionBeforeAds - targetContribution);
  const breakEvenRoas = contributionBeforeAds > 0 ? averageOrderValue / contributionBeforeAds : null;
  const targetRoas = allowableCustomerAcquisitionCost > 0
    ? averageOrderValue / allowableCustomerAcquisitionCost
    : null;
  const plannedCampaignSpendCeiling = allowableCustomerAcquisitionCost * expectedOrders;
  const canAcquireProfitablyAtTarget = allowableCustomerAcquisitionCost > 0;

  return {
    ...values,
    expectedRefundAllowance,
    paymentFees,
    contributionBeforeAds,
    breakEvenCustomerAcquisitionCost,
    allowableCustomerAcquisitionCost,
    breakEvenRoas,
    targetRoas,
    plannedCampaignSpendCeiling,
    canAcquireProfitablyAtTarget,
    assumptions: [
      "Average order value is the amount charged after discounts and before expected refunds.",
      "Refund allowance reduces revenue; product cost is treated as fully incurred even if returned goods may be resalable.",
      "Payment fees are calculated on gross order value and assumed not to be refunded.",
      "Taxes, fixed overhead, repeat purchases and customer lifetime value are excluded unless included in the inputs."
    ]
  };
}
