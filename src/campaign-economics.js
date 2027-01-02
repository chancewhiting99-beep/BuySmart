const moneyKeys = [
  "gross_revenue", "refunds", "discounts", "fulfillment_cost",
  "platform_fees", "marketing_spend"
];
const countKeys = ["landing_visits", "leads", "clicks", "orders"];
const optionalMoneyKeys = ["product_cost", "other_variable_costs", "first_time_product_cost", "first_time_fulfillment_cost", "first_time_platform_fees", "first_time_other_variable_costs"];

const isBlank = value => value === undefined || value === null || value === "";
const finiteNonNegative = value => !isBlank(value) && Number.isFinite(Number(value)) && Number(value) >= 0;
const wholeNonNegative = value => finiteNonNegative(value) && Number.isInteger(Number(value));

export function validateCampaignScorecard(metrics = {}) {
  const errors = [];
  for (const key of countKeys) {
    if (!wholeNonNegative(metrics[key])) errors.push(key + " must be a known non-negative whole number.");
  }
  for (const key of moneyKeys) {
    if (!finiteNonNegative(metrics[key])) errors.push(key + " must be a known non-negative amount.");
  }
  for (const key of optionalMoneyKeys) {
    if (!isBlank(metrics[key]) && !finiteNonNegative(metrics[key])) errors.push(key + " must be blank (unknown) or a non-negative amount.");
  }
  for (const key of ["first_time_gross_revenue","first_time_discounts","first_time_refunds"]) {
    if (!isBlank(metrics[key]) && !finiteNonNegative(metrics[key])) errors.push(key + " must be blank (unknown) or a non-negative amount.");
  }
  if (!isBlank(metrics.first_time_orders) && !wholeNonNegative(metrics.first_time_orders)) errors.push("first_time_orders must be blank (unknown) or a non-negative whole number.");
  if (!isBlank(metrics.new_customers) && !wholeNonNegative(metrics.new_customers)) {
    errors.push("new_customers must be blank (unknown) or a non-negative whole number.");
  }
  return { valid: errors.length === 0, errors };
}

/**
 * Calculates only metrics supported by the supplied data.
 * Contribution after product and other variable costs is null until both are known.
 * Actual CAC is based on new customers, never total orders.
 */
export function calculateCampaignEconomics(metrics = {}) {
  const validation = validateCampaignScorecard(metrics);
  if (!validation.valid) return { status: "invalid", errors: validation.errors };

  const grossRevenue = Number(metrics.gross_revenue);
  const refunds = Number(metrics.refunds);
  const discounts = Number(metrics.discounts);
  const fulfillment = Number(metrics.fulfillment_cost);
  const fees = Number(metrics.platform_fees);
  const marketing = Number(metrics.marketing_spend);
  const netSalesBeforeRefunds = grossRevenue - discounts;
  const revenueAfterRefunds = netSalesBeforeRefunds - refunds;
  const productCostKnown = !isBlank(metrics.product_cost);
  const otherCostsKnown = !isBlank(metrics.other_variable_costs);
  const contributionBeforeProductAndOtherCosts =
    revenueAfterRefunds - fulfillment - fees - marketing;

  const contributionAfterListedVariableCosts = productCostKnown && otherCostsKnown
    ? contributionBeforeProductAndOtherCosts - Number(metrics.product_cost) - Number(metrics.other_variable_costs)
    : null;
  const contributionCoverage = productCostKnown && otherCostsKnown
    ? "complete_for_entered_variable_cost_categories"
    : productCostKnown || otherCostsKnown
      ? "partial_variable_cost_data"
      : "product_and_other_variable_costs_unknown";

  const firstTimeOrdersKnown = !isBlank(metrics.first_time_orders);
  const firstTimeRevenueKnown = ["first_time_gross_revenue","first_time_discounts","first_time_refunds"].every(key => !isBlank(metrics[key]));
  const firstTimeNetRevenue = firstTimeRevenueKnown
    ? Number(metrics.first_time_gross_revenue) - Number(metrics.first_time_discounts) - Number(metrics.first_time_refunds)
    : null;
  const repeatOrders = firstTimeOrdersKnown && Number(metrics.first_time_orders) <= Number(metrics.orders) ? Number(metrics.orders) - Number(metrics.first_time_orders) : null;
  const repeatNetRevenue = firstTimeRevenueKnown && firstTimeNetRevenue >= 0 && firstTimeNetRevenue <= revenueAfterRefunds ? revenueAfterRefunds - firstTimeNetRevenue : null;
  const firstTimeRevenueShare = firstTimeRevenueKnown && revenueAfterRefunds > 0 && firstTimeNetRevenue >= 0 && firstTimeNetRevenue <= revenueAfterRefunds ? firstTimeNetRevenue / revenueAfterRefunds : null;
  const firstTimeCostKeys = ["first_time_product_cost","first_time_fulfillment_cost","first_time_platform_fees","first_time_other_variable_costs"];
  const firstTimeCostsKnown = firstTimeCostKeys.every(key => !isBlank(metrics[key]));
  const firstTimeVariableCosts = firstTimeCostsKnown
    ? firstTimeCostKeys.reduce((sum, key) => sum + Number(metrics[key]), 0)
    : null;
  const firstTimeContributionBeforeMarketing = firstTimeRevenueKnown && firstTimeCostsKnown
    ? firstTimeNetRevenue - firstTimeVariableCosts
    : null;

  const newCustomersKnown = !isBlank(metrics.new_customers);
  const newCustomers = newCustomersKnown ? Number(metrics.new_customers) : null;
  const actualCAC = newCustomersKnown && newCustomers > 0 ? marketing / newCustomers : null;
  const cohortCountsReconcile = firstTimeOrdersKnown && newCustomersKnown &&
    newCustomers > 0 && Number(metrics.first_time_orders) === newCustomers;
  const firstTimeContributionAfterAcquisition = firstTimeContributionBeforeMarketing !== null && cohortCountsReconcile
    ? firstTimeContributionBeforeMarketing - marketing
    : null;
  const firstTimeContributionPerNewCustomer = firstTimeContributionAfterAcquisition !== null
    ? firstTimeContributionAfterAcquisition / newCustomers
    : null;
  const averageOrderValueAfterDiscounts = Number(metrics.orders) > 0
    ? netSalesBeforeRefunds / Number(metrics.orders)
    : null;
  const actualROAS = marketing > 0 ? grossRevenue / marketing : null;

  return {
    status: "calculated",
    netSalesBeforeRefunds,
    revenueAfterRefunds,
    contributionBeforeProductAndOtherCosts,
    contributionAfterListedVariableCosts,
    contributionCoverage,
    actualCAC,
    newCustomers,
    firstTimeOrders: firstTimeOrdersKnown ? Number(metrics.first_time_orders) : null,
    firstTimeNetRevenue,
    repeatOrders,
    repeatNetRevenue,
    firstTimeRevenueShare,
    firstTimeCostsKnown,
    firstTimeVariableCosts,
    firstTimeContributionBeforeMarketing,
    firstTimeContributionAfterAcquisition,
    firstTimeContributionPerNewCustomer,
    cohortCountsReconcile,
    averageOrderValueAfterDiscounts,
    actualROAS,
    orders: Number(metrics.orders),
    marketingSpend: marketing,
    notes: [
      "All figures are owner-entered and attribution is not independently verified.",
      "Contribution is not net profit; fixed overhead, taxes, financing and omitted costs are excluded.",
      "Actual CAC uses new customers, not orders. Do not substitute orders for new customers.",
      "First-time cohort contribution requires complete first-purchase revenue and cost inputs, plus matching first-time order and new-customer counts.",
      "First-time contribution after acquisition subtracts the full owner-attributed campaign spend from the first-time cohort; it is a conservative campaign-level allocation, not order-level causal attribution.",
      "ROAS uses gross revenue divided by campaign spend and is not profit or proof of incrementality."
    ]
  };
}
