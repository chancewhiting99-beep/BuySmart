const clean = value => String(value ?? "").replace(/[\u0000-\u001f\u007f]/g, " ").replace(/\s+/g, " ").trim();
const STOP_WORDS = new Set(["the","and","for","with","from","that","this","they","them","their","your","you","are","was","were","will","would","could","should","into","onto","about","have","has","had","need","needs","want","wants","what","when","where","who","how","can","not","but","all","any","our","out","use","using","today","current","more","less","than","then","very","also","just","make","help","helps","get","got","one","two","per","its","it","a","an","of","to","in","on","at","by","or","as","is","be","do","does","if"]);
const tokens = value => [...new Set(clean(value).toLowerCase().match(/[a-z0-9][a-z0-9-]{2,}/g) || [])].filter(word => !STOP_WORDS.has(word));
const REVIEW_MAP = [
  { key:"desiredOutcome", label:"Desired outcome", offerFields:["offer","included"], question:"Does the offer clearly explain how its actual deliverables relate to the buyer's desired outcome?" },
  { key:"decisionCriteria", label:"Decision criteria", offerFields:["included","differentiator"], question:"Can the buyer verify the criteria they care about from the inclusions or a substantiated difference?" },
  { key:"currentAlternative", label:"Current alternative", offerFields:["differentiator","included"], question:"Does the offer explain a concrete, verifiable difference from the buyer's current workaround?" },
  { key:"buyerConstraints", label:"Buyer constraints", offerFields:["included","objectionAnswer"], question:"Do the details address the buyer's stated limits, prerequisites, effort or compatibility concerns?" },
  { key:"buyerObjection", label:"Main concern or objection", offerFields:["objectionAnswer","proof","included"], question:"Is the concern answered with confirmed product facts or permissioned, relevant proof?" },
  { key:"fitBoundary", label:"Fit boundary", offerFields:["offer","included","objectionAnswer"], question:"Does the offer make its limitations and unsuitable situations clear enough for buyers to self-select?" }
];
export function assessOfferAudienceAlignment(input = {}) {
  const offerFields = { offer:clean(input.offer), included:clean(input.included), differentiator:clean(input.differentiator), objectionAnswer:clean(input.objectionAnswer), proof:clean(input.proof) };
  const evidenceBasis = clean(input.researchBasis) || "unknown";
  const rows = REVIEW_MAP.map(rule => {
    const buyerText = clean(input[rule.key]);
    if (!buyerText) return { key:rule.key,label:rule.label,status:"buyer_context_missing",statusLabel:"Buyer information missing",buyerText:null,offerFieldsReviewed:rule.offerFields,matchedTerms:[],reviewQuestion:rule.question,nextStep:"Gather this buyer insight from a clearly labeled research source or record it as an owner hypothesis." };
    const buyerTokens = tokens(buyerText);
    const offerTokens = new Set(rule.offerFields.flatMap(field => tokens(offerFields[field])));
    const matchedTerms = buyerTokens.filter(word => offerTokens.has(word));
    const missingOfferFields = rule.offerFields.filter(field => !offerFields[field]);
    const status = matchedTerms.length ? "textual_overlap_only" : "no_explicit_textual_overlap";
    return { key:rule.key,label:rule.label,status,statusLabel:matchedTerms.length ? "Some shared wording found — relevance not verified" : "No shared wording found in the mapped offer details",buyerText,offerFieldsReviewed:rule.offerFields,matchedTerms,reviewQuestion:rule.question,nextStep:matchedTerms.length ? "Check whether the shared wording describes a real product capability and genuinely addresses this buyer need. Do not treat word overlap as proof." : "Review the buyer's exact language and decide whether the offer genuinely addresses it. If not, clarify the limitation or change the target buyer.",missingOfferFields };
  });
  return {
    title:"Offer-to-audience alignment review",rows,
    summary:{buyerAttributesAvailable:rows.filter(row=>row.status!=="buyer_context_missing").length,buyerAttributesReviewed:rows.length,textualOverlapCount:rows.filter(row=>row.status==="textual_overlap_only").length,noOverlapCount:rows.filter(row=>row.status==="no_explicit_textual_overlap").length,missingBuyerContextCount:rows.filter(row=>row.status==="buyer_context_missing").length},
    evidenceBasis,
    evidenceNote:"This is a transparent wording comparison of owner-entered fields, not semantic validation, customer research, proof of product fit, market demand or a conversion prediction. Shared words may be coincidental; no shared words do not prove the offer is unsuitable.",
    privacyNote:"Use non-sensitive buying context only. Do not enter customer identities, contact details or sensitive/protected personal attributes."
  };
}
