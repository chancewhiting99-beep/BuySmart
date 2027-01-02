-- Retire the reseller workspace API without deleting historical tables or rows.
-- The customer product is now the ecommerce marketing workspace. These tables are
-- retained for audit/rollback, but authenticated and anonymous clients must not
-- be able to read or write them through the Supabase Data API.

revoke all privileges on table
  public.inventory_items,
  public.marketplace_listings,
  public.marketplace_search_audit,
  public.sourcing_opportunities,
  public.comparable_sales,
  public.evidence_verification_events
from public, anon, authenticated;

comment on table public.inventory_items is
  'Retired reseller workspace table. Retained for audit; no anon/authenticated Data API privileges.';
comment on table public.marketplace_listings is
  'Retired reseller workspace table. Retained for audit; no anon/authenticated Data API privileges.';
comment on table public.marketplace_search_audit is
  'Retired Amazon/Keepa audit table. Retained for audit; no anon/authenticated Data API privileges.';
comment on table public.sourcing_opportunities is
  'Retired reseller workspace table. Retained for audit; no anon/authenticated Data API privileges.';
comment on table public.comparable_sales is
  'Retired reseller evidence table. Retained for audit; no anon/authenticated Data API privileges.';
comment on table public.evidence_verification_events is
  'Retired reseller evidence table. Retained for audit; no anon/authenticated Data API privileges.';
