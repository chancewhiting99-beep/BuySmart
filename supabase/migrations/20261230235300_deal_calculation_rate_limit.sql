create table if not exists public.user_rate_limits (
  user_id uuid not null references auth.users(id) on delete cascade,
  bucket text not null,
  used integer not null default 0 check (used >= 0),
  updated_at timestamptz not null default now(),
  primary key (user_id, bucket)
);
alter table public.user_rate_limits enable row level security;
revoke all on public.user_rate_limits from anon, authenticated;
grant all on public.user_rate_limits to service_role;

create or replace function public.consume_calculation_quota()
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  current_user_id uuid := auth.uid();
  current_bucket text := 'deal-calc:' || to_char(now() at time zone 'UTC', 'YYYYMMDDHH24MI');
  used_count integer;
begin
  if current_user_id is null then
    return false;
  end if;
  insert into public.user_rate_limits(user_id, bucket, used, updated_at)
  values (current_user_id, current_bucket, 1, now())
  on conflict (user_id, bucket)
  do update set used = public.user_rate_limits.used + 1, updated_at = now()
  returning used into used_count;
  return used_count <= 60;
end;
$$;
revoke all on function public.consume_calculation_quota() from public, anon;
grant execute on function public.consume_calculation_quota() to authenticated;
