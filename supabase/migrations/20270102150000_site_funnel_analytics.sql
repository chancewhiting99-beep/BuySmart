-- Cookieless funnel analytics: landing view, pricing view, checkout opened, checkout completed.
-- No PII, no IP address, no cookies, no account id. Anonymous visitors may only INSERT.
-- Versioned after 20270102090000 on main and after the Growth Sprints migrations (20270102100000-140000).

create table if not exists public.site_funnel_events (
  id bigint generated always as identity primary key,
  event_name text not null check (event_name in ('landing_view', 'pricing_view', 'checkout_opened', 'checkout_completed')),
  utm_source text check (utm_source is null or (length(utm_source) between 1 and 80 and utm_source = lower(utm_source))),
  utm_medium text check (utm_medium is null or (length(utm_medium) between 1 and 80 and utm_medium = lower(utm_medium))),
  utm_campaign text check (utm_campaign is null or (length(utm_campaign) between 1 and 80 and utm_campaign = lower(utm_campaign))),
  referrer_host text check (referrer_host is null or (length(referrer_host) between 1 and 120 and referrer_host = lower(referrer_host) and referrer_host !~ '[/?#@ ]')),
  created_at timestamptz not null default now()
);

comment on table public.site_funnel_events is
  'Anonymous funnel events with first-touch campaign tags. Contains no personal data, IP addresses or account ids. Insert-only for anon.';

create index if not exists site_funnel_events_created_idx on public.site_funnel_events (created_at desc);
create index if not exists site_funnel_events_event_created_idx on public.site_funnel_events (event_name, created_at desc);

alter table public.site_funnel_events enable row level security;

revoke all on table public.site_funnel_events from public, anon, authenticated;
grant insert (event_name, utm_source, utm_medium, utm_campaign, referrer_host) on table public.site_funnel_events to anon;
grant select on table public.site_funnel_events to service_role;

drop policy if exists "Anonymous visitors can record funnel events" on public.site_funnel_events;
create policy "Anonymous visitors can record funnel events"
  on public.site_funnel_events for insert to anon
  with check (true);

-- Server timestamp; browsers cannot backdate or future-date events.
-- Global rate limits protect the free database from floods without identifying visitors:
-- at most 60 events per event type per minute, and at most 600 events per minute overall.
create or replace function public.guard_site_funnel_event()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog
as $$
declare
  v_recent_same integer;
  v_recent_all integer;
begin
  new.created_at := pg_catalog.clock_timestamp();
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtext('site_funnel_events_rate_limit'));
  select count(*) into v_recent_same
    from public.site_funnel_events e
    where e.event_name = new.event_name
      and e.created_at > new.created_at - interval '1 minute';
  if v_recent_same >= 60 then
    raise exception 'funnel analytics rate limit reached' using errcode = '54000';
  end if;
  select count(*) into v_recent_all
    from public.site_funnel_events e
    where e.created_at > new.created_at - interval '1 minute';
  if v_recent_all >= 600 then
    raise exception 'funnel analytics rate limit reached' using errcode = '54000';
  end if;
  return new;
end;
$$;

revoke all on function public.guard_site_funnel_event() from public, anon, authenticated;

drop trigger if exists site_funnel_events_guard on public.site_funnel_events;
create trigger site_funnel_events_guard
  before insert on public.site_funnel_events
  for each row execute function public.guard_site_funnel_event();

-- Admin summary: funnel counts by first-touch channel. Channel = utm_source, else referring site, else direct.
-- security_invoker keeps the caller's permissions; only service_role (SQL editor / server) can read it.
create or replace view public.site_funnel_by_channel
with (security_invoker = true) as
select
  coalesce(utm_source, referrer_host, 'direct') as channel,
  utm_medium,
  utm_campaign,
  count(*) filter (where event_name = 'landing_view') as landing_views,
  count(*) filter (where event_name = 'pricing_view') as pricing_views,
  count(*) filter (where event_name = 'checkout_opened') as checkouts_opened,
  count(*) filter (where event_name = 'checkout_completed') as checkouts_completed,
  min(created_at) as first_event_at,
  max(created_at) as last_event_at
from public.site_funnel_events
group by 1, 2, 3;

revoke all on table public.site_funnel_by_channel from public, anon, authenticated;
grant select on table public.site_funnel_by_channel to service_role;
