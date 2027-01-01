-- Harden the Free limit so a new row cannot bypass the active-item cap by being inserted as sold.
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

  if v_paid then
    return new;
  end if;

  if tg_op = 'INSERT' and new.status = 'sold' then
    raise exception 'FREE_INVENTORY_STATUS_GUARD: Create an active inventory item first, then record its actual sale.'
      using errcode = 'P0001';
  end if;

  if tg_op = 'UPDATE'
     and new.status = 'sold'
     and old.status is distinct from 'sold'
     and (new.actual_sale_price is null or new.actual_fees is null
          or new.actual_other_costs is null or new.sold_at is null) then
    raise exception 'SALE_RECORD_INCOMPLETE: Record the actual sale price, fees, other costs and sold date before closing an item.'
      using errcode = 'P0001';
  end if;

  if new.status is distinct from 'sold' then
    select count(*)
      into v_active_count
    from public.inventory_items i
    where i.user_id = new.user_id
      and i.status is distinct from 'sold'
      and i.id <> new.id;

    if v_active_count >= 5 then
      raise exception 'FREE_ACTIVE_INVENTORY_LIMIT: Free accounts can keep up to 5 active inventory items. Mark an item sold or upgrade when Pro is available.'
        using errcode = 'P0001';
    end if;
  end if;

  return new;
end;
$$;

revoke all on function public.enforce_free_active_inventory_limit() from public, anon, authenticated;
