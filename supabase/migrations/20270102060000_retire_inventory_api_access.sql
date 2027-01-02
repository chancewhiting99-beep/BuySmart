-- Retire the reseller inventory API after the temporary access restoration.
-- The marketing product does not expose inventory/sourcing workflows.
-- Keep the table, rows, RLS policies and service_role access for audit/rollback.
revoke all privileges on table public.inventory_items from public, anon, authenticated;

comment on table public.inventory_items is
  'Retired reseller workspace table. Retained for audit; no anon/authenticated Data API privileges.';
