export function summarizeDealLearning(inventory = []) {
  const sold = inventory.filter(item => item.status === "sold");
  const complete = sold.filter(item =>
    item.purchase_cost !== null && item.purchase_cost !== undefined &&
    item.expected_sale_price !== null && item.expected_sale_price !== undefined &&
    item.actual_sale_price !== null && item.actual_sale_price !== undefined &&
    item.actual_fees !== null && item.actual_fees !== undefined &&
    item.actual_other_costs !== null && item.actual_other_costs !== undefined
  );
  const expectedProfit = complete.reduce((total, item) => {
    const sale = Number(item.expected_sale_price) || 0;
    const feeRate = Number(item.fee_rate) || 0;
    return total + sale - sale * feeRate - (Number(item.purchase_cost) || 0)
      - (Number(item.shipping_cost) || 0) - (Number(item.packaging_cost) || 0)
      - (Number(item.promotion_cost) || 0) - (Number(item.return_allowance) || 0);
  }, 0);
  const actualProfit = complete.reduce((total, item) =>
    total + (Number(item.actual_sale_price) || 0) - (Number(item.purchase_cost) || 0)
      - (Number(item.actual_fees) || 0) - (Number(item.actual_other_costs) || 0), 0);
  return {
    completedSales: complete.length,
    incompleteSales: sold.length - complete.length,
    expectedProfit: roundMoney(expectedProfit),
    actualProfit: roundMoney(actualProfit),
    variance: roundMoney(actualProfit - expectedProfit)
  };
}
function roundMoney(value) {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}
