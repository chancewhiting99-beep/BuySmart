-- Free tier guardrail: up to five active inventory items; paid plans are unlimited.
create or replace function public.enforce_free_active_inventory_limit()
returns trigger
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  v_paid boolean := false;
  v_active_count integer := 0;
begin
  if auth.role() = 'service_role' then
    return new;
  end if;

  select exists (
    select 1
    from public.account_entitlements e
    where e.user_id = new.user_id
      and e.plan in ('pro', 'power')
      and e.status in ('active', 'trialing')
  ) into v_paid;

  if v_paid or new.status = 'sold' then
    return new;
  end if;

  select count(*)
    into v_active_count
  from public.inventory_items i
  where i.user_id = new.user_id
    and i.status <> 'sold'
    and i.id <> new.id;

  if v_active_count >= 5 then
    raise exception 'FREE_ACTIVE_INVENTORY_LIMIT: Free accounts can keep up to 5 active inventory items. Mark an item sold or upgrade when Pro is available.'
      using errcode = 'P0001';
  end if;

  return new;
end;
$$;

revoke all on function public.enforce_free_active_inventory_limit() from public, anon, authenticated;

drop trigger if exists inventory_free_active_limit on public.inventory_items;
create trigger inventory_free_active_limit
before insert or update of status, user_id
on public.inventory_items
for each row
execute function public.enforce_free_active_inventory_limit();
