-- Revenue Engine foundation: immutable, tenant-scoped CRM activity history.
-- This migration does not enable outbound messaging, publish content, or change billing.

alter table public.crm_contacts
  add column if not exists source_inquiry_id uuid
  references public.website_inquiries(id) on delete set null;

create unique index if not exists crm_contacts_source_inquiry_unique
  on public.crm_contacts(source_inquiry_id)
  where source_inquiry_id is not null;

create table if not exists public.crm_contact_events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  contact_id uuid references public.crm_contacts(id) on delete set null,
  event_type text not null check (event_type in (
    'contact_created','contact_updated','stage_changed',
    'follow_up_scheduled','follow_up_cleared'
  )),
  event_source text not null default 'user' check (event_source in (
    'user','system','website_inquiry','import'
  )),
  previous_stage text check (previous_stage is null or previous_stage in ('new','qualified','proposal','customer','inactive')),
  current_stage text check (current_stage is null or current_stage in ('new','qualified','proposal','customer','inactive')),
  metadata jsonb not null default '{}'::jsonb
    check (jsonb_typeof(metadata) = 'object' and pg_column_size(metadata) <= 4096),
  created_at timestamptz not null default now()
);

create index if not exists crm_contact_events_user_created_idx
  on public.crm_contact_events(user_id, created_at desc);
create index if not exists crm_contact_events_contact_created_idx
  on public.crm_contact_events(user_id, contact_id, created_at desc);

alter table public.crm_contact_events enable row level security;
revoke all on public.crm_contact_events from public, anon, authenticated;
grant select on public.crm_contact_events to authenticated;
grant all on public.crm_contact_events to service_role;

create policy crm_contact_events_select_own
  on public.crm_contact_events for select to authenticated
  using ((select auth.uid()) = user_id);

create or replace function public.capture_crm_contact_event()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  changed_fields text[] := array[]::text[];
  event_owner uuid;
  source_name text;
begin
  if tg_op = 'INSERT' then
    event_owner := new.user_id;
    source_name := case when new.source_inquiry_id is not null then 'website_inquiry' else 'user' end;
    insert into public.crm_contact_events(
      user_id, contact_id, event_type, event_source, current_stage, metadata
    ) values (
      event_owner, new.id, 'contact_created', source_name, new.stage,
      jsonb_build_object('source', coalesce(new.source, 'unknown'),
                         'has_email', new.email is not null,
                         'has_business', new.company is not null,
                         'has_follow_up', new.next_follow_up is not null)
    );
    if new.next_follow_up is not null then
      insert into public.crm_contact_events(
        user_id, contact_id, event_type, event_source, current_stage, metadata
      ) values (
        event_owner, new.id, 'follow_up_scheduled', source_name, new.stage,
        jsonb_build_object('next_follow_up', new.next_follow_up)
      );
    end if;
    return new;
  end if;

  event_owner := new.user_id;
  if new.user_id is distinct from old.user_id then
    raise exception 'CRM contact owner cannot be changed';
  end if;

  if new.stage is distinct from old.stage then
    insert into public.crm_contact_events(
      user_id, contact_id, event_type, event_source,
      previous_stage, current_stage, metadata
    ) values (
      event_owner, new.id, 'stage_changed', 'user',
      old.stage, new.stage, '{}'::jsonb
    );
  end if;

  if new.next_follow_up is distinct from old.next_follow_up then
    insert into public.crm_contact_events(
      user_id, contact_id, event_type, event_source, current_stage, metadata
    ) values (
      event_owner, new.id,
      case when new.next_follow_up is null then 'follow_up_cleared' else 'follow_up_scheduled' end,
      'user', new.stage,
      jsonb_build_object('previous_follow_up', old.next_follow_up,
                         'next_follow_up', new.next_follow_up)
    );
  end if;

  if new.full_name is distinct from old.full_name
     or new.email is distinct from old.email
     or new.company is distinct from old.company
     or new.phone is distinct from old.phone
     or new.source is distinct from old.source
     or new.notes is distinct from old.notes
     or new.estimated_value is distinct from old.estimated_value then
    changed_fields := array_remove(array[
      case when new.full_name is distinct from old.full_name then 'full_name' end,
      case when new.email is distinct from old.email then 'email' end,
      case when new.company is distinct from old.company then 'company' end,
      case when new.phone is distinct from old.phone then 'phone' end,
      case when new.source is distinct from old.source then 'source' end,
      case when new.notes is distinct from old.notes then 'notes' end,
      case when new.estimated_value is distinct from old.estimated_value then 'estimated_value' end
    ], null);
    insert into public.crm_contact_events(
      user_id, contact_id, event_type, event_source, current_stage, metadata
    ) values (
      event_owner, new.id, 'contact_updated', 'user', new.stage,
      jsonb_build_object('changed_fields', to_jsonb(changed_fields))
    );
  end if;
  return new;
end;
$$;

revoke all on function public.capture_crm_contact_event() from public, anon, authenticated;
drop trigger if exists crm_contacts_capture_event on public.crm_contacts;
create trigger crm_contacts_capture_event
  after insert or update on public.crm_contacts
  for each row execute function public.capture_crm_contact_event();

comment on table public.crm_contact_events is
  'Append-only CRM activity history. Contains event metadata only; no message body or contact PII.';
comment on column public.crm_contacts.source_inquiry_id is
  'Unique link to the originating website inquiry when a lead is converted into the CRM.';
