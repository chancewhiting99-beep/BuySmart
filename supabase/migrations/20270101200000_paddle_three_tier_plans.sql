-- Three paid BUY SMART subscription tiers and monthly campaign-kit quotas.
-- Apply only after the existing staged Paddle migrations have been reviewed
-- and applied in their documented order. This migration does not create any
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
