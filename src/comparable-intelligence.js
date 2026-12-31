const norm = value => String(value ?? "").trim().toLowerCase().replace(/[^a-z0-9]+/g," ").trim();
const validPrice = value => Number.isFinite(Number(value)) && Number(value) > 0;
const validDate = value => Number.isFinite(Date.parse(value));
const median = values => { const sorted=[...values].sort((a,b)=>a-b),mid=Math.floor(sorted.length/2); return sorted.length%2?sorted[mid]:(sorted[mid-1]+sorted[mid])/2; };

export function scoreComparableConfidence(records=[], events=[], target={}, now=Date.now()) {
  const wantedCondition=norm(target.condition), wantedMarket=norm(target.marketplace);
  const verified = records.flatMap(record => {
    const matching=events.filter(event=>event.comparable_sale_id===record.id&&event.verification_status==="verified"&&validPrice(event.verified_sold_price)&&validDate(event.verified_sale_at));
    if(record.sale_status!=="sold" || record.evidence_type==="active_listing" || record.evidence_type==="retail_catalog" || !matching.length) return [];
    const event=matching.sort((a,b)=>Date.parse(b.checked_at||0)-Date.parse(a.checked_at||0))[0];
    const condition=norm(record.condition), market=norm(record.marketplace);
    if(wantedCondition && condition!==wantedCondition) return [];
    if(wantedMarket && market!==wantedMarket) return [];
    return [{id:record.id,price:Number(event.verified_sold_price),saleAt:event.verified_sale_at,condition:record.condition,marketplace:record.marketplace}];
  });
  const count=verified.length;
  const newest=count?Math.max(...verified.map(x=>Date.parse(x.saleAt))):null;
  const ageDays=newest===null?null:Math.max(0,(now-newest)/86400000);
  const verification= count?35:0;
  const conditionFit=count?20:0;
  const marketplaceFit=count?(wantedMarket?10:7):0;
  const recency=ageDays===null?0:ageDays<=90?20:ageDays<=180?14:ageDays<=365?8:2;
  const sample=Math.min(count/5,1)*15;
  const score=Math.round(verification+conditionFit+marketplaceFit+recency+sample);
  const grade=count===0?"NO MATCHING VERIFIED SALES":score>=85?"HIGH":score>=65?"MODERATE":"LOW";
  const prices=verified.map(x=>x.price);
  return {score,grade,matches:verified,summary:{count,median:count?median(prices):null,low:count?Math.min(...prices):null,high:count?Math.max(...prices):null,newestSaleAt:newest===null?null:new Date(newest).toISOString(),ageDays:ageDays===null?null:Math.floor(ageDays)}};
}
