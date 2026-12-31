create extension if not exists pg_cron;
create extension if not exists pgmq;

create table if not exists public.agent_work_items (
  id uuid primary key default gen_random_uuid(),
  agent_id text not null check (agent_id in (
    'deal-analyst','inventory-manager','sourcing-scout','pricing-analyst',
    'market-researcher','billing-operator','account-monitor',
    'marketing-strategist','content-creator','growth-analyst'
  )),
  task_type text not null,
  payload jsonb not null default '{}'::jsonb,
  status text not null default 'queued' check (status in ('queued','processing','succeeded','failed','cancelled')),
  priority integer not null default 100 check (priority between 0 and 1000),
  attempts integer not null default 0 check (attempts >= 0),
  max_attempts integer not null default 5 check (max_attempts between 1 and 10),
  available_at timestamptz not null default now(),
  lease_owner text,
  lease_expires_at timestamptz,
  last_error text,
  result_summary jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  completed_at timestamptz
);
create index if not exists agent_work_items_ready_idx
  on public.agent_work_items (status, available_at, priority desc, created_at)
  where status in ('queued','processing');

create table if not exists public.agent_worker_heartbeats (
  worker_name text primary key,
  last_tick_at timestamptz not null,
  tick_count bigint not null default 0,
  last_recovery_count integer not null default 0,
  status text not null default 'healthy',
  updated_at timestamptz not null default now()
);
alter table public.agent_work_items enable row level security;
alter table public.agent_worker_heartbeats enable row level security;
revoke all on public.agent_work_items from anon, authenticated;
revoke all on public.agent_worker_heartbeats from anon, authenticated;
grant all on public.agent_work_items to service_role;
grant all on public.agent_worker_heartbeats to service_role;

create or replace function public.agent_worker_scheduler_tick()
returns jsonb language plpgsql security definer
set search_path = pg_catalog, public
as $$
declare recovered integer := 0;
begin
  update public.agent_work_items
     set status = case when attempts >= max_attempts then 'failed' else 'queued' end,
         lease_owner = null, lease_expires_at = null,
         available_at = case when attempts >= max_attempts then available_at else now() + interval '30 seconds' end,
         last_error = coalesce(last_error, 'Worker lease expired; safely returned to queue'),
         updated_at = now(),
         completed_at = case when attempts >= max_attempts then now() else null end
   where status = 'processing' and lease_expires_at < now();
  get diagnostics recovered = row_count;
  insert into public.agent_worker_heartbeats(worker_name,last_tick_at,tick_count,last_recovery_count,status,updated_at)
  values ('buy-smart-agent-scheduler',now(),1,recovered,'healthy',now())
  on conflict (worker_name) do update
    set last_tick_at = excluded.last_tick_at,
        tick_count = public.agent_worker_heartbeats.tick_count + 1,
        last_recovery_count = excluded.last_recovery_count,
        status = 'healthy', updated_at = now();
  return jsonb_build_object('status','scheduler_tick_ok','recovered_expired_leases',recovered,'tick_at',now());
end;
$$;
revoke all on function public.agent_worker_scheduler_tick() from public, anon, authenticated;
grant execute on function public.agent_worker_scheduler_tick() to postgres, service_role;
select cron.unschedule(jobid) from cron.job where jobname = 'buy-smart-agent-scheduler-tick';
select cron.schedule('buy-smart-agent-scheduler-tick','* * * * *',$$select public.agent_worker_scheduler_tick();$$);
select public.agent_worker_scheduler_tick();
