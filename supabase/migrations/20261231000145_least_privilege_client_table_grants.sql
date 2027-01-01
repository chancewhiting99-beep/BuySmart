-- Least-privilege grants for every exposed application table.
REVOKE ALL PRIVILEGES ON ALL TABLES IN SCHEMA public FROM anon, authenticated;

-- Signed-out visitors have no direct table access.
-- Signed-in users receive only the operations the BUY SMART client uses.
GRANT SELECT, UPDATE ON TABLE public.profiles TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.inventory_items TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.comparable_sales TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.marketplace_listings TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.sourcing_opportunities TO authenticated;
GRANT SELECT ON TABLE public.evidence_verification_events TO authenticated;

-- Prevent default grants from reappearing on future tables created by postgres.
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public
  REVOKE ALL ON TABLES FROM anon, authenticated;
