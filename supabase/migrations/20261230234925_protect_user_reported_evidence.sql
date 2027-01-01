create or replace function public.protect_comparable_provenance()
returns trigger language plpgsql set search_path = ''
as $$
begin
  if coalesce(current_setting('request.jwt.claim.role', true), '') <> 'service_role' then
    new.evidence_type := 'user_reported';
    new.source_verified := false;
    new.verification_status := 'unverified';
    new.verified_sold_price := null;
    new.verified_sale_at := null;
    new.verified_at := null;
  end if;
  return new;
end;
$$;

drop trigger if exists protect_comparable_provenance on public.comparable_sales;
create trigger protect_comparable_provenance
before insert or update on public.comparable_sales
for each row execute function public.protect_comparable_provenance();
