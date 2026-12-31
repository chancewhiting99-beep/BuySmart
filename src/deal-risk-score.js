const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
const round = value => Math.round(value * 10) / 10;
const median = values => {
  const sorted = [...values].sort((a,b)=>a-b);
  const mid = Math.floor(sorted.length/2);
  return sorted.length % 2 ? sorted[mid] : (sorted[mid-1] + sorted[mid]) / 2;
};

export function calculateDealRiskScore(input, verifiedEvidence, now = Date.now()) {
  const prices = verifiedEvidence.map(item => item.price).filter(value => Number.isFinite(value) && value > 0);
  const count = prices.length;
  const targetProfit = Number(input.targetProfit);
  const targetRoi = Number(input.targetRoi) * 100;
  const profit = Number(input.estimatedProfit);
  const roi = Number(input.roi);
  const downsideProfit = Number(input.downsideProfit);
  const financialProfitFit = targetProfit > 0 ? clamp(profit / targetProfit, 0, 1) : (profit > 0 ? 1 : 0);
  const financialRoiFit = targetRoi > 0 ? clamp(roi / targetRoi, 0, 1) : (roi > 0 ? 1 : 0);
  const financial = 30 * (financialProfitFit * .6 + financialRoiFit * .4);
  const downside = 20 * (targetProfit > 0 ? clamp(downsideProfit / targetProfit, 0, 1) : (downsideProfit > 0 ? 1 : 0));
  const medianPrice = count ? median(prices) : null;
  const minPrice = count ? Math.min(...prices) : null;
  const maxPrice = count ? Math.max(...prices) : null;
  const spreadRatio = count && medianPrice ? (maxPrice - minPrice) / medianPrice : null;
  const countScore = Math.min(count / 3, 1) * 12.5;
  const consistencyScore = count >= 2 ? 12.5 * (1 - clamp(spreadRatio, 0, 1)) : count === 1 ? 3.5 : 0;
  const evidence = countScore + consistencyScore;
  const deviation = count && medianPrice ? Math.abs(Number(input.expectedSalePrice) - medianPrice) / medianPrice : null;
  const priceAlignment = count ? 15 * (1 - clamp(deviation / .5, 0, 1)) : 0;
  const dates = verifiedEvidence.map(item => Date.parse(item.saleAt)).filter(Number.isFinite);
  const newestAgeDays = dates.length ? Math.max(0, (now - Math.max(...dates)) / 86400000) : null;
  const recency = newestAgeDays === null ? 0 : newestAgeDays <= 90 ? 10 : newestAgeDays <= 180 ? 7 : newestAgeDays <= 365 ? 4 : 1;
  const rawScore = financial + downside + evidence + priceAlignment + recency;
  const score = count ? Math.round(clamp(rawScore, 0, 100)) : Math.min(44, Math.round(financial + downside));
  const level = count === 0 ? "UNVERIFIED" : score >= 80 ? "LOWER RISK" : score >= 60 ? "MODERATE RISK" : score >= 40 ? "HIGHER RISK" : "VERY HIGH RISK";
  const factors = [
    { name: "Profit and ROI fit", score: round(financial), outOf: 30, detail: "How closely the entered deal meets your profit and ROI targets." },
    { name: "Downside resilience", score: round(downside), outOf: 20, detail: "Whether the deal still meets your profit target after a 15% sale-price decline." },
    { name: "Verified evidence", score: round(evidence), outOf: 25, detail: count + " verified sales; consistency is based on their observed price range." },
    { name: "Expected-price alignment", score: round(priceAlignment), outOf: 15, detail: count ? "Your entered sale price compared with the verified-sale median." : "No verified median is available." },
    { name: "Evidence recency", score: round(recency), outOf: 10, detail: newestAgeDays === null ? "No verified sale date is available." : "Newest verified sale is " + Math.floor(newestAgeDays) + " days old." }
  ];
  const warnings = [];
  if (count < 2) warnings.push("Fewer than two verified sales: the price evidence is too thin for a dependable comparison.");
  if (count && deviation > .15) warnings.push("Your expected sale price is more than 15% away from the verified-sale median.");
  if (count && spreadRatio > .25) warnings.push("Verified sale prices vary by more than 25% of their median.");
  if (downsideProfit < targetProfit) warnings.push("A 15% lower sale price would miss your target profit.");
  if (newestAgeDays !== null && newestAgeDays > 180) warnings.push("The newest verified sale is more than six months old.");
  return { score, level, factors, warnings, comparableSummary: { count, median: medianPrice, low: minPrice, high: maxPrice, spreadRatio, deviation, newestAgeDays } };
}
