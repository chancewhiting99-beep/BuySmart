CREATE INDEX IF NOT EXISTS marketplace_search_audit_user_id_idx
ON public.marketplace_search_audit (user_id);

CREATE INDEX IF NOT EXISTS evidence_verification_events_user_verified_at_idx
ON public.evidence_verification_events (user_id, verification_status, verified_sale_at DESC)
WHERE verification_status = 'verified' AND verified_sold_price IS NOT NULL;
