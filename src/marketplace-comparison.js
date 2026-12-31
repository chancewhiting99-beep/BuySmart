export function compareMarketplaceScenarios(base, scenarios) {
  const fields = ["buy", "sale", "pack", "promo", "returns", "target"];
  for (const field of fields) {
    if (!Number.isFinite(base[field]) || base[field] < 0) throw new Error("Invalid " + field);
  }
  if (base.sale <= 0) throw new Error("Sale price must be greater than zero");
  if (!Array.isArray(scenarios) || scenarios.length < 1 || scenarios.length > 5) {
    throw new Error("Provide between one and five marketplace scenarios");
  }
  return scenarios.map((scenario, index) => {
    const fee = Number(scenario.fee);
    const shipping = Number(scenario.shipping);
    if (!Number.isFinite(fee) || fee < 0 || fee >= 100) throw new Error("Invalid fee rate for scenario " + (index + 1));
    if (!Number.isFinite(shipping) || shipping < 0) throw new Error("Invalid shipping for scenario " + (index + 1));
    const fees = base.sale * fee / 100;
    const profit = base.sale - base.buy - base.pack - base.promo - base.returns - shipping - fees;
    const roi = base.buy > 0 ? profit / base.buy * 100 : 0;
    const breakEven = (base.buy + base.pack + base.promo + base.returns + shipping) / (1 - fee / 100);
    const decision = profit >= base.target && roi >= 20 ? "BUY" : profit > 0 ? "REVIEW" : "PASS";
    return { name: String(scenario.name || "Scenario " + (index + 1)).slice(0, 50), fee, shipping, fees, profit, roi, breakEven, decision };
  }).sort((a, b) => b.profit - a.profit);
}
