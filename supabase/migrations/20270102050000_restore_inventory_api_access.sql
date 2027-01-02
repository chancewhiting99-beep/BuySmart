-- Restore customer access to the Inventory workspace.
-- Migration 20270102015729 revoked Data API privileges on the reseller tables.
-- Inventory stays part of BUY SMART, so signed-in accounts get their own-row
-- access back. Row-level security policies (owner-only) are unchanged.
-- Amazon/Keepa research stays retired: marketplace_listings, marketplace_search_audit,
-- sourcing_opportunities, comparable_sales and evidence_verification_events remain revoked.

grant select, insert, update, delete on table public.inventory_items to authenticated;

comment on table public.inventory_items is
  'Private inventory records for the signed-in account (Inventory workspace tab).';
