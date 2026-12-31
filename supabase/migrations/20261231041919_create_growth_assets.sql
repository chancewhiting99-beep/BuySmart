create table if not exists public.growth_assets (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  asset_name text not null check (length(trim(asset_name)) between 1 and 160),
  business_name text not null check (length(trim(business_name)) between 1 and 160),
  audience text not null check (length(trim(audience)) between 1 and 500),
  primary_problem text not null check (length(trim(primary_problem)) between 1 and 1000),
  offer text not null check (length(trim(offer)) between 1 and 500),
  channel text not null check (channel in ('omnichannel','social','email','landing_page','digital_product')),
  content jsonb not null default '{}'::jsonb,
  status text not null default 'draft' check (status in ('draft','review','approved','published','archived')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists growth_assets_user_created_idx
  on public.growth_assets (user_id, created_at desc);
alter table public.growth_assets enable row level security;
revoke all on table public.growth_assets from anon, authenticated;
grant select, insert, update, delete on table public.growth_assets to authenticated;
create policy "Users can view their own growth assets"
  on public.growth_assets for select to authenticated
  using ((select auth.uid()) = user_id);
create policy "Users can create their own growth assets"
  on public.growth_assets for insert to authenticated
  with check ((select auth.uid()) = user_id);
create policy "Users can update their own growth assets"
  on public.growth_assets for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);
create policy "Users can delete their own growth assets"
  on public.growth_assets for delete to authenticated
  using ((select auth.uid()) = user_id);
