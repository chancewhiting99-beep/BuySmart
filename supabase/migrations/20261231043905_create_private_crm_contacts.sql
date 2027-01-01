create table if not exists public.crm_contacts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  full_name text not null check (length(trim(full_name)) between 1 and 160),
  email text,
  company text,
  phone text,
  stage text not null default 'new' check (stage in ('new','qualified','proposal','customer','inactive')),
  source text,
  estimated_value numeric(12,2) not null default 0 check (estimated_value >= 0),
  next_follow_up date,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (email is null or length(email) <= 254),
  check (phone is null or length(phone) <= 40)
);
create index if not exists crm_contacts_user_updated_idx on public.crm_contacts (user_id, updated_at desc);
create index if not exists crm_contacts_user_followup_idx on public.crm_contacts (user_id, next_follow_up) where next_follow_up is not null;
alter table public.crm_contacts enable row level security;
revoke all on table public.crm_contacts from anon, authenticated;
grant select, insert, update, delete on public.crm_contacts to authenticated;
create policy "Users can view their own CRM contacts" on public.crm_contacts for select to authenticated using ((select auth.uid()) = user_id);
create policy "Users can create their own CRM contacts" on public.crm_contacts for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "Users can update their own CRM contacts" on public.crm_contacts for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "Users can delete their own CRM contacts" on public.crm_contacts for delete to authenticated using ((select auth.uid()) = user_id);
