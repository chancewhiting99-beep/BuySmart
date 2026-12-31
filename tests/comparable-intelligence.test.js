import test from "node:test";
import assert from "node:assert/strict";
import { scoreComparableConfidence } from "../src/comparable-intelligence.js";

const rows=[
 {id:"a",sale_status:"sold",evidence_type:"user_reported",condition:"Used - Good",marketplace:"eBay"},
 {id:"b",sale_status:"sold",evidence_type:"user_reported",condition:"Used - Good",marketplace:"eBay"},
 {id:"c",sale_status:"sold",evidence_type:"user_reported",condition:"New",marketplace:"eBay"},
 {id:"d",sale_status:"asking",evidence_type:"active_listing",condition:"Used - Good",marketplace:"eBay"}
];
const events=rows.slice(0,3).map((r,i)=>({comparable_sale_id:r.id,verification_status:"verified",verified_sold_price:90+i*5,verified_sale_at:"2026-12-20T12:00:00Z",checked_at:"2026-12-21T12:00:00Z"}));

test("confidence only includes verified completed sales with matching condition and marketplace",()=>{
 const result=scoreComparableConfidence(rows,events,{condition:"Used - Good",marketplace:"eBay"},Date.parse("2026-12-30T12:00:00Z"));
 assert.equal(result.matches.length,2);
 assert.equal(result.summary.median,92.5);
 assert.equal(result.grade,"HIGH");
});
test("unverified, asking and mismatched-condition records never enter the sold median",()=>{
 const result=scoreComparableConfidence(rows,[],{condition:"Used - Good",marketplace:"eBay"});
 assert.equal(result.score,0);
 assert.equal(result.matches.length,0);
 assert.equal(result.grade,"NO MATCHING VERIFIED SALES");
});
test("an omitted marketplace does not reject otherwise matching verified sales",()=>{
 const result=scoreComparableConfidence(rows,events,{condition:"Used - Good"});
 assert.equal(result.matches.length,2);
});
