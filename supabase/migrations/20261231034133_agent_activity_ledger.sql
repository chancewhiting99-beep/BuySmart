-- Evidence-aware activity ledger for Money Mode.
-- Writes are restricted to the server-side service_role. Signed-in users can read only their own records.
create table public.agent_activity (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  agent_id text not null check (agent_id = any (array[
    'deal-analyst','inventory-manager','sourcing-scout','pricing-analyst',
    'market-researcher','billing-operator','account-monitor',
    'marketing-strategist','content-creator','growth-analyst'
  ])),
  status text not null check (status in ('succeeded','provider_error','empty_response')),
  model text not null,
  provider_response_id text,
  task_fingerprint text not null check (length(task_fingerprint) = 64),
  input_tokens integer check (input_tokens is null or input_tokens >= 0),
  output_tokens integer check (output_tokens is null or output_tokens >= 0),
  latency_ms integer check (latency_ms is null or latency_ms >= 0),
  provider_cost_usd numeric(12,6) check (provider_cost_usd is null or provider_cost_usd >= 0),
  linked_record_type text check (linked_record_type is null or linked_record_type in ('inventory_item','sourcing_opportunity','campaign','billing_event','incident')),
  linked_record_id uuid,
  created_at timestamptz not null default now(),
  constraint agent_activity_provider_response_id_key unique (provider_response_id)
);
create index agent_activity_user_created_idx on public.agent_activity(user_id, created_at desc);
create index agent_activity_user_agent_created_idx on public.agent_activity(user_id, agent_id, created_at desc);
alter table public.agent_activity enable row level security;
revoke all on table public.agent_activity from anon, authenticated;
grant select on table public.agent_activity to authenticated;
grant all on table public.agent_activity to service_role;
create policy agent_activity_select_own on public.agent_activity
  for select to authenticated using ((select auth.uid()) = user_id);
