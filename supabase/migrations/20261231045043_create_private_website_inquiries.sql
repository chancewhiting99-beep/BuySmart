create table if not exists public.website_inquiries (
  id uuid primary key default gen_random_uuid(),
  full_name text not null check (length(trim(full_name)) between 1 and 100),
  email text not null check (length(email) between 3 and 254),
  business text check (business is null or length(business) <= 120),
  message text not null check (length(trim(message)) between 1 and 1500),
  status text not null default 'new' check (status in ('new','contacted','closed')),
  ip_hash text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists website_inquiries_created_idx on public.website_inquiries (created_at desc);
create index if not exists website_inquiries_ip_created_idx on public.website_inquiries (ip_hash, created_at desc) where ip_hash is not null;
alter table public.website_inquiries enable row level security;
revoke all on table public.website_inquiries from anon, authenticated;
grant select, update, delete on public.website_inquiries to authenticated;
create policy "BUY SMART owner can view website inquiries"
on public.website_inquiries for select to authenticated
using (lower(coalesce(auth.jwt() ->> 'email','')) = lower('Chancewhiting99@gmail.com'));
create policy "BUY SMART owner can update website inquiries"
on public.website_inquiries for update to authenticated
using (lower(coalesce(auth.jwt() ->> 'email','')) = lower('Chancewhiting99@gmail.com'))
with check (lower(coalesce(auth.jwt() ->> 'email','')) = lower('Chancewhiting99@gmail.com'));
create policy "BUY SMART owner can delete website inquiries"
on public.website_inquiries for delete to authenticated
using (lower(coalesce(auth.jwt() ->> 'email','')) = lower('Chancewhiting99@gmail.com'));
