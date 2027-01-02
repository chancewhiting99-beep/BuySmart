-- Consent and suppression evidence ledgers.
-- This migration remains staged only; apply only after the full staged migration set is reviewed
-- and an explicit production release is approved.

create unique index if not exists crm_contacts_id_user_id_uidx
  on public.crm_contacts (id, user_id);

create table if not exists public.crm_contact_consent_events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  contact_id uuid references public.crm_contacts(id) on delete set null,
  channel text not null check (channel in ('email', 'sms')),
  purpose text not null check (purpose in ('marketing', 'transactional', 'service_update')),
  action text not null check (action in ('granted', 'revoked')),
  source text not null check (source in ('form', 'checkout', 'import', 'manual', 'provider_webhook')),
  consent_text text,
  policy_version text,
  provider text,
  provider_event_id text,
  evidence jsonb not null default '{}'::jsonb check (jsonb_typeof(evidence) = 'object'),
  occurred_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  constraint crm_consent_provider_event_identity_check check (
    (provider is null and provider_event_id is null)
    or (source = 'provider_webhook' and provider is not null and length(trim(provider)) between 1 and 80
      and provider_event_id is not null and length(trim(provider_event_id)) between 1 and 200)
  ),
  constraint crm_consent_grant_evidence_check check (
    action <> 'granted' or (
      consent_text is not null
      and length(trim(consent_text)) between 1 and 4000
      and policy_version is not null
      and length(trim(policy_version)) between 1 and 80
    )
  ),
  constraint crm_consent_evidence_size_check check (pg_column_size(evidence) <= 8192)
);

create table if not exists public.crm_contact_suppression_events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  contact_id uuid references public.crm_contacts(id) on delete set null,
  channel text not null check (channel in ('email', 'sms', 'all')),
  purpose text check (purpose is null or purpose in ('marketing', 'transactional', 'service_update')),
  action text not null check (action in ('suppressed', 'released')),
  reason text not null check (reason in ('unsubscribe', 'complaint', 'hard_bounce', 'manual_request', 'legal_requirement', 'provider_block')),
  source text not null check (source in ('form', 'checkout', 'import', 'manual', 'provider_webhook')),
  provider text,
  provider_event_id text,
  evidence jsonb not null default '{}'::jsonb check (jsonb_typeof(evidence) = 'object'),
  occurred_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  constraint crm_suppression_release_evidence_check check (
    action <> 'released' or (
      source = 'manual'
      and evidence <> '{}'::jsonb
    )
  ),
  constraint crm_suppression_evidence_size_check check (pg_column_size(evidence) <= 8192),
  constraint crm_suppression_provider_event_identity_check check (
    (provider is null and provider_event_id is null)
    or (source = 'provider_webhook' and provider is not null and length(trim(provider)) between 1 and 80
      and provider_event_id is not null and length(trim(provider_event_id)) between 1 and 200)
  )
);

create index if not exists crm_consent_contact_scope_idx
  on public.crm_contact_consent_events (user_id, contact_id, channel, purpose, occurred_at desc);
create index if not exists crm_suppression_contact_scope_idx
  on public.crm_contact_suppression_events (user_id, contact_id, channel, purpose, occurred_at desc);
create unique index if not exists crm_consent_provider_event_uidx
  on public.crm_contact_consent_events (user_id, provider, provider_event_id)
  where provider_event_id is not null;
create unique index if not exists crm_suppression_provider_event_uidx
  on public.crm_contact_suppression_events (user_id, provider, provider_event_id)
  where provider_event_id is not null;

alter table public.crm_contact_consent_events enable row level security;
alter table public.crm_contact_suppression_events enable row level security;

revoke all on table public.crm_contact_consent_events from public, anon, authenticated;
revoke all on table public.crm_contact_suppression_events from public, anon, authenticated;
grant select, insert on table public.crm_contact_consent_events to authenticated;
grant select, insert on table public.crm_contact_suppression_events to authenticated;
grant select, insert on table public.crm_contact_consent_events to service_role;
grant select, insert on table public.crm_contact_suppression_events to service_role;

create policy "Users can view their own consent evidence"
  on public.crm_contact_consent_events for select to authenticated
  using ((select auth.uid()) = user_id);

create policy "Users can append consent evidence for their own contacts"
  on public.crm_contact_consent_events for insert to authenticated
  with check (
    (select auth.uid()) = user_id
    and contact_id is not null
    and source <> 'provider_webhook'
    and exists (
      select 1 from public.crm_contacts c
      where c.id = contact_id and c.user_id = (select auth.uid())
    )
  );

create policy "Users can view their own suppression evidence"
  on public.crm_contact_suppression_events for select to authenticated
  using ((select auth.uid()) = user_id);

create policy "Users can append suppression evidence for their own contacts"
  on public.crm_contact_suppression_events for insert to authenticated
  with check (
    (select auth.uid()) = user_id
    and contact_id is not null
    and source <> 'provider_webhook'
    and exists (
      select 1 from public.crm_contacts c
      where c.id = contact_id and c.user_id = (select auth.uid())
    )
  );

-- Server timestamps cannot be backdated or future-dated by browser clients.
create or replace function public.stamp_crm_marketing_event()
returns trigger
language plpgsql
set search_path = pg_catalog
as $$
begin
  new.occurred_at := pg_catalog.clock_timestamp();
  new.created_at := pg_catalog.clock_timestamp();
  return new;
end;
$$;

revoke all on function public.stamp_crm_marketing_event() from public, anon, authenticated;

create trigger crm_consent_events_stamp_insert
  before insert on public.crm_contact_consent_events
  for each row execute function public.stamp_crm_marketing_event();

create trigger crm_suppression_events_stamp_insert
  before insert on public.crm_contact_suppression_events
  for each row execute function public.stamp_crm_marketing_event();

-- Application roles have no UPDATE or DELETE grants or policies. Referential
-- SET NULL on contact deletion preserves the evidence row while removing its
-- direct contact link. Service-role operations remain server-only and audited.

-- Foreign-key columns are indexed so deleting a CRM contact (ON DELETE SET NULL)
-- does not scan the whole ledger. The scope indexes above start with user_id.
create index if not exists crm_consent_events_contact_fk_idx
  on public.crm_contact_consent_events (contact_id);
create index if not exists crm_suppression_events_contact_fk_idx
  on public.crm_contact_suppression_events (contact_id);
