-- BUY SMART built-in agents: plan-aware daily quota and refunds for failed provider calls.
--
-- Before: consume_agent_run_quota allowed every signed-in account (including free) 10 runs per UTC day,
-- and a run was counted even when the AI provider rejected the request.
-- After: only an active Starter, Pro or Advanced subscription (same rule as campaign kits) can run agents.
-- Daily limits: Starter 10, Pro 30, Advanced/legacy Power 60. A run that fails at the provider is refunded.

drop function if exists public.consume_agent_run_quota();

create function public.consume_agent_run_quota()
returns table(allowed boolean, calls_used integer, daily_limit integer, resets_at timestamptz, reason text, plan text)
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
  v_date date := (now() at time zone 'utc')::date;
  v_calls integer;
  v_limit integer;
  v_plan text;
  v_status text;
  v_period_end timestamptz;
  v_updated_at timestamptz;
  v_reset timestamptz := ((v_date + 1)::timestamp at time zone 'UTC');
begin
  if v_user is null then
    raise exception 'authentication required' using errcode = '42501';
  end if;

  select e.plan, e.status, e.current_period_end, e.updated_at
    into v_plan, v_status, v_period_end, v_updated_at
    from public.account_entitlements e
   where e.user_id = v_user;

  if not found
     or v_plan not in ('starter', 'pro', 'advanced', 'power')
     or not (
       (v_status in ('active', 'trialing') and coalesce(v_period_end > now(), false))
       or (v_status = 'past_due' and coalesce(v_updated_at > now() - interval '30 days', false))
     ) then
    return query select false, 0, 0, v_reset, 'subscription_required'::text, coalesce(v_plan, 'free');
    return;
  end if;

  v_limit := case v_plan
    when 'starter' then 10
    when 'pro' then 30
    else 60
  end;

  insert into private.agent_daily_usage(user_id, usage_date, calls)
  values (v_user, v_date, 1)
  on conflict (user_id, usage_date)
  do update set calls = private.agent_daily_usage.calls + 1,
                updated_at = now()
  where private.agent_daily_usage.calls < v_limit
  returning calls into v_calls;

  if v_calls is null then
    select u.calls into v_calls
    from private.agent_daily_usage u
    where u.user_id = v_user and u.usage_date = v_date;
    return query select false, coalesce(v_calls, v_limit), v_limit, v_reset, 'daily_limit_reached'::text, v_plan;
  else
    return query select true, v_calls, v_limit, v_reset, 'ok'::text, v_plan;
  end if;
end;
$$;

revoke all on function public.consume_agent_run_quota() from public, anon;
grant execute on function public.consume_agent_run_quota() to authenticated;

-- Returns one reserved run to a user's allowance for today. Only the agent runtime (service role) may call it,
-- and only when the AI provider failed, timed out or returned no text, so failed runs do not use up the day.
-- Clients cannot call it, so nobody can reset their own daily allowance.
create or replace function public.refund_agent_run_quota(p_user_id uuid)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_calls integer;
begin
  if p_user_id is null then
    raise exception 'A user ID is required';
  end if;
  update private.agent_daily_usage
     set calls = calls - 1, updated_at = now()
   where user_id = p_user_id
     and usage_date = (now() at time zone 'utc')::date
     and calls > 0
  returning calls into v_calls;
  return coalesce(v_calls, 0);
end;
$$;

revoke all on function public.refund_agent_run_quota(uuid) from public, anon, authenticated;
grant execute on function public.refund_agent_run_quota(uuid) to service_role;
