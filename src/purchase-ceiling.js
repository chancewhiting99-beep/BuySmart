export function calculatePurchaseCeiling(input) {
  const keys = ["salePrice", "feeRate", "shippingCost", "otherCosts", "targetProfit"];
  for (const key of keys) {
    if (!Number.isFinite(Number(input[key])) || Number(input[key]) < 0) {
      throw new Error("Enter valid non-negative " + key);
    }
  }
  if (Number(input.salePrice) <= 0) throw new Error("Sale price must be greater than zero");
  if (Number(input.feeRate) >= 1) throw new Error("Fee rate must be below 100%");
  const salePrice = Number(input.salePrice);
  const feeRate = Number(input.feeRate);
  const costs = Number(input.shippingCost) + Number(input.otherCosts) + Number(input.targetProfit);
  const maximumBuyPrice = salePrice * (1 - feeRate) - costs;
  const downsideSalePrice = salePrice * 0.85;
  const downsideMaximumBuyPrice = downsideSalePrice * (1 - feeRate) - costs;
  return {
    maximumBuyPrice: Math.round(maximumBuyPrice * 100) / 100,
    downsideSalePrice: Math.round(downsideSalePrice * 100) / 100,
    downsideMaximumBuyPrice: Math.round(downsideMaximumBuyPrice * 100) / 100,
    downsidePercent: 15
  };
}
