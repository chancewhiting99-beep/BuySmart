import test from "node:test";
import assert from "node:assert/strict";
import { calculateDealRiskScore } from "../src/deal-risk-score.js";

const base = {targetProfit:15,targetRoi:.2,estimatedProfit:30,roi:75,downsideProfit:20,expectedSalePrice:100};
const evidence = (price,date="2026-12-20T12:00:00Z") => ({price,saleAt:date});

test("strong, recent, consistent evidence and resilient economics score higher",()=>{
 const result=calculateDealRiskScore(base,[evidence(98),evidence(100),evidence(102)]);
 assert.ok(result.score>=80,JSON.stringify(result));
 assert.equal(result.comparableSummary.median,100);
 assert.equal(result.level,"LOWER RISK");
});

test("no verified evidence is explicitly unverified and score is capped",()=>{
 const result=calculateDealRiskScore(base,[]);
 assert.equal(result.level,"UNVERIFIED");
 assert.ok(result.score<=44);
 assert.ok(result.warnings.some(x=>x.includes("verified sales")));
});

test("wide sale-price spread and stale evidence reduce score",()=>{
 const result=calculateDealRiskScore({...base,expectedSalePrice:150,downsideProfit:-5},[
  evidence(60,"2024-01-01T00:00:00Z"),evidence(100,"2024-02-01T00:00:00Z"),evidence(140,"2024-03-01T00:00:00Z")
 ]);
 assert.ok(result.score<60,JSON.stringify(result));
 assert.ok(result.warnings.some(x=>x.includes("vary")));
 assert.ok(result.warnings.some(x=>x.includes("more than six months")));
});
