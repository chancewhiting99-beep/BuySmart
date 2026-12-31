export function calculateDeal(values) {
  const fees = values.salePrice * values.feeRate;
  const totalCosts = values.purchaseCost + values.shippingCost + values.packagingCost +
    values.promotionCost + values.returnAllowance + fees;
  const estimatedProfit = values.salePrice - totalCosts;
  const estimatedRoi = values.purchaseCost > 0 ? estimatedProfit / values.purchaseCost : 0;
  const breakEvenSalePrice = (values.purchaseCost + values.shippingCost + values.packagingCost +
    values.promotionCost + values.returnAllowance) / (1 - values.feeRate);
  const maximumBuyPrice = values.salePrice - fees - values.shippingCost - values.packagingCost -
    values.promotionCost - values.returnAllowance - values.targetProfit;
  const decision = estimatedProfit >= values.targetProfit && estimatedRoi >= values.targetRoi
    ? "BUY"
    : estimatedProfit > 0 ? "REVIEW" : "PASS";

  return {
    decision,
    estimatedProfit: Number(estimatedProfit.toFixed(2)),
    estimatedRoi: Number(estimatedRoi.toFixed(4)),
    fees: Number(fees.toFixed(2)),
    totalCosts: Number(totalCosts.toFixed(2)),
    breakEvenSalePrice: Number(breakEvenSalePrice.toFixed(2)),
    maximumBuyPrice: Number(maximumBuyPrice.toFixed(2))
  };
}
