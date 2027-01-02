-- Three paid BUY SMART subscription tiers and monthly campaign-kit quotas.
-- Apply after the Paddle foundation, refund, and subscription-lifecycle migrations
-- already recorded in production. This migration does not create any
-- Paddle products, prices, transactions, or subscriptions.

alter table public.account_entitlements
  drop constraint if exists account_entitlements_plan_check;

alter table public.account_entitlements
  add constraint account_entitlements_plan_check
  check (plan in ('free', 'starter', 'pro', 'advanced', 'power'));

create table if not exists public.growth_pack_usage (
  user_id uuid not null references auth.users(id) on delete cascade,
  period_start date not null,
  usage_count integer not null default 0 check (usage_count >= 0),
  updated_at timestamptz not null default now(),
  primary key (user_id, period_start)
);

alter table public.growth_pack_usage enable row level security;
revoke all on table public.growth_pack_usage from public, anon, authenticated, service_role;

create or replace function public.consume_growth_pack_quota(p_user_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_plan text;
  v_status text;
  v_period_end timestamptz;
  v_updated_at timestamptz;
  v_limit integer;
  v_used integer;
  v_period_start date := (date_trunc('month', now() at time zone 'UTC'))::date;
begin
  if p_user_id is null then
    raise exception 'A user ID is required';
  end if;

  select e.plan, e.status, e.current_period_end, e.updated_at
    into v_plan, v_status, v_period_end, v_updated_at
    from public.account_entitlements e
   where e.user_id = p_user_id;

  if not found then
    return jsonb_build_object('allowed', false, 'reason', 'subscription_required');
  end if;

  if v_plan not in ('starter', 'pro', 'advanced', 'power')
     or not (
       (v_status in ('active', 'trialing') and coalesce(v_period_end > now(), false))
       or (v_status = 'past_due' and coalesce(v_updated_at > now() - interval '30 days', false))
     ) then
    return jsonb_build_object('allowed', false, 'reason', 'subscription_required');
  end if;

  v_limit := case v_plan
    when 'starter' then 5
    when 'pro' then 25
    else 100
  end;

  insert into public.growth_pack_usage(user_id, period_start, usage_count)
  values (p_user_id, v_period_start, 0)
  on conflict (user_id, period_start) do nothing;

  update public.growth_pack_usage
     set usage_count = usage_count + 1,
         updated_at = now()
   where user_id = p_user_id
     and period_start = v_period_start
     and usage_count < v_limit
  returning usage_count into v_used;

  if v_used is null then
    select usage_count into v_used
      from public.growth_pack_usage
     where user_id = p_user_id and period_start = v_period_start;
    return jsonb_build_object(
      'allowed', false, 'reason', 'monthly_limit_reached',
      'plan', v_plan, 'limit', v_limit, 'used', v_used, 'remaining', 0,
      'period_start', v_period_start
    );
  end if;

  return jsonb_build_object(
    'allowed', true, 'plan', v_plan, 'limit', v_limit,
    'used', v_used, 'remaining', greatest(v_limit - v_used, 0),
    'period_start', v_period_start
  );
end;
$function$;

revoke all on function public.consume_growth_pack_quota(uuid) from public, anon, authenticated;
grant execute on function public.consume_growth_pack_quota(uuid) to service_role;


-- Preserve the applied subscription lifecycle, ordering, and refund-suspension logic
-- while allowing the three configured paid plan tiers.
create or replace function public.sync_billing_from_paddle(
  p_event_id text,
  p_event_type text,
  p_occurred_at timestamptz,
  p_user_id uuid,
  p_customer_id text,
  p_subscription_id text,
  p_price_id text,
  p_plan text,
  p_status text,
  p_period_end timestamptz
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_rows integer;
  v_access_suspended boolean;
begin
  if p_event_id is null or length(trim(p_event_id)) = 0
     or p_event_type is null
     or p_event_type not in (
       'subscription.created', 'subscription.updated', 'subscription.canceled',
       'subscription.past_due', 'subscription.paused'
     )
     or p_occurred_at is null
     or p_user_id is null
     or p_customer_id is null
     or p_subscription_id is null
     or p_price_id is null
     or p_plan not in ('starter', 'pro', 'advanced')
     or p_status is null
     or p_status not in ('active', 'trialing', 'past_due', 'paused', 'canceled', 'inactive') then
    raise exception 'Invalid Paddle billing event';
  end if;

  insert into private.paddle_webhook_events(event_id, event_type, occurred_at)
  values (p_event_id, p_event_type, p_occurred_at)
  on conflict (event_id) do nothing;

  if not found then
    return false;
  end if;

  insert into private.billing_accounts(
    user_id,
    paddle_customer_id,
    paddle_subscription_id,
    paddle_price_id,
    subscription_status,
    current_period_end,
    last_event_at,
    updated_at
  )
  values (
    p_user_id,
    p_customer_id,
    p_subscription_id,
    p_price_id,
    p_status,
    p_period_end,
    p_occurred_at,
    now()
  )
  on conflict (user_id) do update set
    paddle_customer_id = excluded.paddle_customer_id,
    paddle_subscription_id = excluded.paddle_subscription_id,
    paddle_price_id = excluded.paddle_price_id,
    subscription_status = excluded.subscription_status,
    current_period_end = excluded.current_period_end,
    last_event_at = excluded.last_event_at,
    updated_at = now()
  where private.billing_accounts.last_event_at is null
     or excluded.last_event_at >= private.billing_accounts.last_event_at;

  get diagnostics v_rows = row_count;

  if v_rows > 0 then
    select b.paddle_access_suspended into v_access_suspended
    from private.billing_accounts as b
    where b.user_id = p_user_id;

    insert into public.account_entitlements(user_id, plan, status, current_period_end, updated_at)
    values (
      p_user_id,
      case when v_access_suspended then 'free'
           when p_status in ('active', 'trialing', 'past_due') then p_plan
           else 'free' end,
      case when v_access_suspended then 'inactive'
           when p_status in ('active', 'trialing', 'past_due', 'canceled') then p_status
           else 'inactive' end,
      case when v_access_suspended then null else p_period_end end,
      now()
    )
    on conflict (user_id) do update set
      plan = excluded.plan,
      status = excluded.status,
      current_period_end = excluded.current_period_end,
      updated_at = now();
  end if;

  return true;
end;
$function$;

revoke all on function public.sync_billing_from_paddle(text, text, timestamptz, uuid, text, text, text, text, text, timestamptz)
  from public, anon, authenticated;
grant execute on function public.sync_billing_from_paddle(text, text, timestamptz, uuid, text, text, text, text, text, timestamptz)
  to service_role;

-- Advanced inherits Pro's paid inventory allowance. Replace the existing
-- invoker trigger function without editing any already-applied migration.
create or replace function public.enforce_free_active_inventory_limit()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_paid boolean := false;
  v_active_count integer := 0;
begin
  -- Serialize inventory writes per account so concurrent inserts cannot
  -- both pass the five-item count check and exceed the free-tier limit.
  perform pg_advisory_xact_lock(hashtextextended(new.user_id::text, 0));

  select exists (
    select 1
    from public.account_entitlements e
    where e.user_id = new.user_id
      and e.plan in ('pro', 'advanced', 'power')
      and (
        (e.status in ('active', 'trialing') and coalesce(e.current_period_end > now(), false))
        or (e.status = 'past_due' and e.updated_at > now() - interval '30 days')
      )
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
      raise exception 'FREE_ACTIVE_INVENTORY_LIMIT: Free and Starter accounts can keep up to 5 active inventory items. Mark an item sold or upgrade to Pro or Advanced.'
        using errcode = 'P0001';
    end if;
  end if;

  return new;
end;
$$;

revoke all on function public.enforce_free_active_inventory_limit() from public, anon, authenticated;
