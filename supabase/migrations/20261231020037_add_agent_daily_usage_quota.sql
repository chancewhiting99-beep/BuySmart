create table if not exists private.agent_daily_usage (
  user_id uuid not null references auth.users(id) on delete cascade,
  usage_date date not null default (now() at time zone 'utc')::date,
  calls integer not null default 0 check (calls >= 0),
  updated_at timestamptz not null default now(),
  primary key (user_id, usage_date)
);
alter table private.agent_daily_usage enable row level security;
revoke all on table private.agent_daily_usage from anon, authenticated, public;
create or replace function public.consume_agent_run_quota()
returns table(allowed boolean, calls_used integer, daily_limit integer, resets_at timestamptz)
language plpgsql
security definer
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
