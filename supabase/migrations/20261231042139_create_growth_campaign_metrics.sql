create table if not exists public.growth_campaign_metrics (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  growth_asset_id uuid not null references public.growth_assets(id) on delete cascade,
  period_start date not null default current_date,
  period_end date not null default current_date,
  landing_visits integer not null default 0 check (landing_visits >= 0),
  leads integer not null default 0 check (leads >= 0),
  clicks integer not null default 0 check (clicks >= 0),
  orders integer not null default 0 check (orders >= 0),
  gross_revenue numeric(12,2) not null default 0 check (gross_revenue >= 0),
  refunds numeric(12,2) not null default 0 check (refunds >= 0),
  discounts numeric(12,2) not null default 0 check (discounts >= 0),
  fulfillment_cost numeric(12,2) not null default 0 check (fulfillment_cost >= 0),
  platform_fees numeric(12,2) not null default 0 check (platform_fees >= 0),
  marketing_spend numeric(12,2) not null default 0 check (marketing_spend >= 0),
  notes text,
  created_at timestamptz not null default now(),
  check (period_end >= period_start)
);
create index if not exists growth_campaign_metrics_user_period_idx
  on public.growth_campaign_metrics (user_id, period_end desc);
create index if not exists growth_campaign_metrics_asset_idx
  on public.growth_campaign_metrics (growth_asset_id, created_at desc);
alter table public.growth_campaign_metrics enable row level security;
revoke all on table public.growth_campaign_metrics from anon, authenticated;
grant select, insert, update, delete on table public.growth_campaign_metrics to authenticated;
create policy "Users can view their own campaign metrics"
  on public.growth_campaign_metrics for select to authenticated
  using ((select auth.uid()) = user_id);
create policy "Users can create their own campaign metrics"
  on public.growth_campaign_metrics for insert to authenticated
  with check (
    (select auth.uid()) = user_id
    and exists (
      select 1 from public.growth_assets a
      where a.id = growth_asset_id and a.user_id = (select auth.uid())
    )
  );
create policy "Users can update their own campaign metrics"
  on public.growth_campaign_metrics for update to authenticated
  using ((select auth.uid()) = user_id)
  with check (
    (select auth.uid()) = user_id
    and exists (
      select 1 from public.growth_assets a
      where a.id = growth_asset_id and a.user_id = (select auth.uid())
    )
  );
create policy "Users can delete their own campaign metrics"
  on public.growth_campaign_metrics for delete to authenticated
  using ((select auth.uid()) = user_id);
