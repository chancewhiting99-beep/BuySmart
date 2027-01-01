drop function if exists public.consume_agent_run_quota();
grant usage on schema private to authenticated;
grant select, insert, update on table private.agent_daily_usage to authenticated;
drop policy if exists agent_daily_usage_select_own on private.agent_daily_usage;
drop policy if exists agent_daily_usage_insert_own on private.agent_daily_usage;
drop policy if exists agent_daily_usage_update_own on private.agent_daily_usage;
create policy agent_daily_usage_select_own on private.agent_daily_usage
for select to authenticated using (user_id = (select auth.uid()));
create policy agent_daily_usage_insert_own on private.agent_daily_usage
for insert to authenticated with check (user_id = (select auth.uid()));
create policy agent_daily_usage_update_own on private.agent_daily_usage
for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create function public.consume_agent_run_quota()
returns table(allowed boolean, calls_used integer, daily_limit integer, resets_at timestamptz)
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
  v_date date := (now() at time zone 'utc')::date;
  v_calls integer;
  v_limit constant integer := 10;
begin
  if v_user is null then
    raise exception 'authentication required' using errcode = '42501';
  end if;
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
    return query select false, coalesce(v_calls, v_limit), v_limit,
      ((v_date + 1)::timestamp at time zone 'UTC');
  else
    return query select true, v_calls, v_limit,
      ((v_date + 1)::timestamp at time zone 'UTC');
  end if;
end;
$$;
revoke all on function public.consume_agent_run_quota() from public, anon;
grant execute on function public.consume_agent_run_quota() to authenticated;
