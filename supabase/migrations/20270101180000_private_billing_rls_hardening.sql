-- Defense-in-depth for legacy billing tables.
-- These tables are private implementation details and must not be queried
-- directly by browser roles. The observed direct table grants are limited to
-- postgres and service_role. Existing security-definer billing functions are
-- owned by postgres; service_role retains its privileged operational access.
--
-- Do not FORCE RLS: doing so would change behavior for table-owner functions
-- and requires a separate dependency review.
--
-- Staged only. Apply only after production migration-history reconciliation
-- and review of every function/job that accesses these tables.

ALTER TABLE private.billing_accounts
  ENABLE ROW LEVEL SECURITY;

ALTER TABLE private.stripe_webhook_events
  ENABLE ROW LEVEL SECURITY;
