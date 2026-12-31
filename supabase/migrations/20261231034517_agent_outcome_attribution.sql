create table public.agent_outcomes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  agent_id text not null check (agent_id = any (array[
    'deal-analyst','inventory-manager','sourcing-scout','pricing-analyst',
    'market-researcher','billing-operator','account-monitor',
    'marketing-strategist','content-creator','growth-analyst'
  ])),
  agent_activity_id uuid references public.agent_activity(id) on delete set null,
  outcome_type text not null check (outcome_type in ('revenue','verified_savings','prevented_loss','cost')),
  amount numeric(18,2) not null check (amount > 0),
  currency text not null default 'USD' check (currency = 'USD'),
  evidence_reference text not null check (length(trim(evidence_reference)) between 3 and 1000),
  notes text check (notes is null or length(notes) <= 1000),
  verification_status text not null default 'unverified' check (verification_status in ('unverified','verified','rejected')),
  verified_at timestamptz,
  created_at timestamptz not null default now(),
  constraint agent_outcomes_verified_timestamp_check check (
    (verification_status = 'verified' and verified_at is not null)
    or (verification_status <> 'verified' and verified_at is null)
  )
);
create index agent_outcomes_user_created_idx on public.agent_outcomes(user_id, created_at desc);
create index agent_outcomes_user_agent_idx on public.agent_outcomes(user_id, agent_id, verification_status);
alter table public.agent_outcomes enable row level security;
revoke all on table public.agent_outcomes from anon, authenticated;
grant select, insert on table public.agent_outcomes to authenticated;
grant all on table public.agent_outcomes to service_role;
create policy agent_outcomes_select_own on public.agent_outcomes
  for select to authenticated using ((select auth.uid()) = user_id);
create policy agent_outcomes_insert_unverified_own on public.agent_outcomes
  for insert to authenticated
  with check (
    (select auth.uid()) = user_id
    and verification_status = 'unverified'
    and verified_at is null
  );
