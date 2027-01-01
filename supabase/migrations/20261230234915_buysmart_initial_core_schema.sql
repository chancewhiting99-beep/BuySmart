create extension if not exists pgcrypto;

create or replace function public.set_updated_at()
returns trigger language plpgsql set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  insert into public.profiles (id) values (new.id)
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
for each row execute function public.handle_new_user();

create table if not exists public.inventory_items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  item_name text not null check (length(trim(item_name)) between 1 and 240),
  marketplace text,
  purchase_cost numeric(12,2) not null default 0 check (purchase_cost >= 0),
  expected_sale_price numeric(12,2) not null default 0 check (expected_sale_price >= 0),
  fee_rate numeric(7,5) not null default 0 check (fee_rate >= 0 and fee_rate <= 1),
  shipping_cost numeric(12,2) not null default 0 check (shipping_cost >= 0),
  packaging_cost numeric(12,2) not null default 0 check (packaging_cost >= 0),
  promotion_cost numeric(12,2) not null default 0 check (promotion_cost >= 0),
  return_allowance numeric(12,2) not null default 0 check (return_allowance >= 0),
  target_profit numeric(12,2) not null default 0 check (target_profit >= 0),
  target_roi numeric(9,4) not null default 0 check (target_roi >= 0),
  status text not null default 'researching' check (status in ('researching','listed','sold','returned','removed')),
  actual_sale_price numeric(12,2) check (actual_sale_price is null or actual_sale_price >= 0),
  actual_fees numeric(12,2) check (actual_fees is null or actual_fees >= 0),
  actual_other_costs numeric(12,2) check (actual_other_costs is null or actual_other_costs >= 0),
  sold_at timestamptz,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.comparable_sales (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  item_description text not null check (length(trim(item_description)) between 1 and 300),
  sold_price numeric(12,2) not null check (sold_price > 0),
  condition text not null,
  sale_status text not null default 'sold' check (sale_status in ('sold','asking')),
  marketplace text,
  source_url text,
  sale_date timestamptz,
  notes text,
  brand text,
  model text,
  upc text,
  ean text,
  gtin text,
  mpn text,
  product_variant jsonb not null default '{}'::jsonb,
  evidence_type text not null default 'user_reported' check (evidence_type in ('user_reported','completed_sale','active_listing','retail_catalog')),
  source_verified boolean not null default false,
  verification_status text not null default 'unverified' check (verification_status in ('unverified','verified','rejected','unavailable')),
  verified_sold_price numeric(12,2),
  verified_sale_at timestamptz,
  verified_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.marketplace_listings (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  title text not null check (length(trim(title)) between 1 and 300),
  brand text,
  model text,
  upc text,
  ean text,
  gtin text,
  mpn text,
  condition text,
  price numeric(12,2) not null check (price > 0),
  shipping_cost numeric(12,2) check (shipping_cost is null or shipping_cost >= 0),
  provider text not null,
  listing_url text,
  currency text not null default 'USD',
  evidence_type text not null default 'active_listing' check (evidence_type = 'active_listing'),
  source_verified boolean not null default false check (source_verified = false),
  product_variant jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.sourcing_opportunities (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  title text not null check (length(trim(title)) between 1 and 300),
  provider text,
  purchase_price numeric(12,2) not null check (purchase_price >= 0),
  shipping_cost numeric(12,2) check (shipping_cost is null or shipping_cost >= 0),
  fee_rate numeric(7,5) not null default 0 check (fee_rate >= 0 and fee_rate <= 1),
  condition text,
  product_data jsonb not null default '{}'::jsonb,
  status text not null default 'researching' check (status in ('researching','watching','purchased','passed')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.evidence_verification_events (
  id uuid primary key default gen_random_uuid(),
  comparable_sale_id uuid references public.comparable_sales(id) on delete set null,
  user_id uuid not null references auth.users(id) on delete cascade,
  provider text not null,
  provider_record_id text,
  evidence_url text,
  verification_status text not null check (verification_status in ('verified','rejected','unavailable')),
  verification_method text not null,
  product_match_score numeric(5,2),
  verified_sold_price numeric(12,2),
  verified_sale_at timestamptz,
  reason text,
  checked_at timestamptz not null default now(),
  expires_at timestamptz
);

create index if not exists inventory_items_user_updated_idx on public.inventory_items(user_id, updated_at desc);
create index if not exists comparable_sales_user_item_idx on public.comparable_sales(user_id, item_description);
create index if not exists marketplace_listings_user_created_idx on public.marketplace_listings(user_id, created_at desc);
create index if not exists sourcing_opportunities_user_created_idx on public.sourcing_opportunities(user_id, created_at desc);
create index if not exists evidence_events_user_checked_idx on public.evidence_verification_events(user_id, checked_at desc);

do $$
declare t text;
begin
  foreach t in array array['profiles','inventory_items','comparable_sales','marketplace_listings','sourcing_opportunities','evidence_verification_events']
  loop
    execute format('alter table public.%I enable row level security', t);
  end loop;
end $$;

drop policy if exists "profiles_select_own" on public.profiles;
create policy "profiles_select_own" on public.profiles for select to authenticated using ((select auth.uid()) = id);
drop policy if exists "profiles_update_own" on public.profiles;
create policy "profiles_update_own" on public.profiles for update to authenticated using ((select auth.uid()) = id) with check ((select auth.uid()) = id);

do $$
declare t text;
begin
  foreach t in array array['inventory_items','comparable_sales','marketplace_listings','sourcing_opportunities']
  loop
    execute format('drop policy if exists %I on public.%I', t || '_select_own', t);
    execute format('create policy %I on public.%I for select to authenticated using ((select auth.uid()) = user_id)', t || '_select_own', t);
    execute format('drop policy if exists %I on public.%I', t || '_insert_own', t);
    execute format('create policy %I on public.%I for insert to authenticated with check ((select auth.uid()) = user_id)', t || '_insert_own', t);
    execute format('drop policy if exists %I on public.%I', t || '_update_own', t);
    execute format('create policy %I on public.%I for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id)', t || '_update_own', t);
    execute format('drop policy if exists %I on public.%I', t || '_delete_own', t);
    execute format('create policy %I on public.%I for delete to authenticated using ((select auth.uid()) = user_id)', t || '_delete_own', t);
  end loop;
end $$;

drop policy if exists "evidence_events_select_own" on public.evidence_verification_events;
create policy "evidence_events_select_own" on public.evidence_verification_events for select to authenticated using ((select auth.uid()) = user_id);

grant select, update on public.profiles to authenticated;
grant select, insert, update, delete on public.inventory_items to authenticated;
grant select, insert, update, delete on public.comparable_sales to authenticated;
grant select, insert, update, delete on public.marketplace_listings to authenticated;
grant select, insert, update, delete on public.sourcing_opportunities to authenticated;
grant select on public.evidence_verification_events to authenticated;
grant all on public.profiles, public.inventory_items, public.comparable_sales, public.marketplace_listings, public.sourcing_opportunities, public.evidence_verification_events to service_role;

do $$
declare t text;
begin
  foreach t in array array['profiles','inventory_items','comparable_sales','marketplace_listings','sourcing_opportunities']
  loop
    execute format('drop trigger if exists %I on public.%I', t || '_set_updated_at', t);
    execute format('create trigger %I before update on public.%I for each row execute function public.set_updated_at()', t || '_set_updated_at', t);
  end loop;
end $$;
