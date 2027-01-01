-- Paddle Live billing foundation for BUY SMART.
-- This migration is intentionally staged for review; do not apply until the
-- repository/production migration history reconciliation is approved.

alter table private.billing_accounts
  add column if not exists paddle_customer_id text,
  add column if not exists paddle_subscription_id text,
  add column if not exists paddle_price_id text,
  add column if not exists last_event_at timestamptz,
  add column if not exists paddle_access_suspended boolean not null default false,
  add column if not exists paddle_access_suspended_at timestamptz,
  add column if not exists paddle_access_suspension_reason text check (
    paddle_access_suspension_reason is null or
    paddle_access_suspension_reason in ('refund', 'chargeback', 'chargeback_warning')
  ),
  add column if not exists paddle_access_suspension_event_id text;

create unique index if not exists billing_accounts_paddle_customer_id_uidx
  on private.billing_accounts (paddle_customer_id)
  where paddle_customer_id is not null;

create unique index if not exists billing_accounts_paddle_subscription_id_uidx
  on private.billing_accounts (paddle_subscription_id)
  where paddle_subscription_id is not null;

create table if not exists private.paddle_webhook_events (
  event_id text primary key,
  event_type text not null,
  occurred_at timestamptz not null,
  processed_at timestamptz not null default now()
);

-- This ledger is accessed through the owner-privileged billing sync RPC only.
-- No browser or service-role table grants are required.
alter table private.paddle_webhook_events enable row level security;
revoke all on table private.paddle_webhook_events from public, anon, authenticated, service_role;

create or replace function public.sync_billing_from_paddle(
  p_event_id text,
  p_event_type text,
  p_occurred_at timestamptz,
  p_user_id uuid,
  p_customer_id text,
  p_subscription_id text,
  p_price_id text,
  p_plan text,
  p_status text,
  p_period_end timestamptz
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_rows integer;
  v_access_suspended boolean;
begin
  if p_event_id is null or length(trim(p_event_id)) = 0
     or p_event_type is null
     or p_event_type not in ('subscription.created', 'subscription.updated')
     or p_occurred_at is null
     or p_user_id is null
     or p_customer_id is null
     or p_subscription_id is null
     or p_price_id is null
     or p_plan not in ('starter', 'pro', 'advanced')
     or p_status is null
     or p_status not in ('active', 'trialing', 'past_due', 'paused', 'canceled', 'inactive') then
    raise exception 'Invalid Paddle billing event';
  end if;

  insert into private.paddle_webhook_events(event_id, event_type, occurred_at)
  values (p_event_id, p_event_type, p_occurred_at)
  on conflict (event_id) do nothing;

  if not found then
    return false;
  end if;

  insert into private.billing_accounts(
    user_id,
    paddle_customer_id,
    paddle_subscription_id,
    paddle_price_id,
    subscription_status,
    current_period_end,
    last_event_at,
    updated_at
  )
  values (
    p_user_id,
    p_customer_id,
    p_subscription_id,
    p_price_id,
    p_status,
    p_period_end,
    p_occurred_at,
    now()
  )
  on conflict (user_id) do update set
    paddle_customer_id = excluded.paddle_customer_id,
    paddle_subscription_id = excluded.paddle_subscription_id,
    paddle_price_id = excluded.paddle_price_id,
    subscription_status = excluded.subscription_status,
    current_period_end = excluded.current_period_end,
    last_event_at = excluded.last_event_at,
    updated_at = now()
  where private.billing_accounts.last_event_at is null
     or excluded.last_event_at >= private.billing_accounts.last_event_at;

  get diagnostics v_rows = row_count;

  if v_rows > 0 then
    select b.paddle_access_suspended into v_access_suspended
    from private.billing_accounts as b
    where b.user_id = p_user_id;

    insert into public.account_entitlements(user_id, plan, status, current_period_end, updated_at)
    values (
      p_user_id,
      case when v_access_suspended then 'free'
           when p_status in ('active', 'trialing', 'past_due') then p_plan
           else 'free' end,
      case when v_access_suspended then 'inactive'
           when p_status in ('active', 'trialing', 'past_due', 'canceled') then p_status
           else 'inactive' end,
      case when v_access_suspended then null else p_period_end end,
      now()
    )
    on conflict (user_id) do update set
      plan = excluded.plan,
      status = excluded.status,
      current_period_end = excluded.current_period_end,
      updated_at = now();
  end if;

  return true;
end;
$function$;

revoke all on function public.sync_billing_from_paddle(text, text, timestamptz, uuid, text, text, text, text, text, timestamptz)
  from public, anon, authenticated;
grant execute on function public.sync_billing_from_paddle(text, text, timestamptz, uuid, text, text, text, text, text, timestamptz)
  to service_role;


-- Customer portal context is exposed only through a service-role-only RPC.
-- Browser clients never receive access to the private billing schema.
create or replace function public.get_paddle_portal_context(p_user_id uuid)
returns table (paddle_customer_id text, paddle_subscription_id text)
language sql
stable
security definer
set search_path = ''
as $function$
  select b.paddle_customer_id, b.paddle_subscription_id
  from private.billing_accounts as b
  where b.user_id = p_user_id
  limit 1;
$function$;

revoke all on function public.get_paddle_portal_context(uuid) from public, anon, authenticated;
grant execute on function public.get_paddle_portal_context(uuid) to service_role;

-- A checkout guard for accounts suspended after an approved refund/chargeback.
-- The browser never reads the private billing table directly.
create or replace function public.get_paddle_access_suspension(p_user_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $function$
  select coalesce((
    select b.paddle_access_suspended
    from private.billing_accounts as b
    where b.user_id = p_user_id
  ), false);
$function$;

revoke all on function public.get_paddle_access_suspension(uuid) from public, anon, authenticated;
grant execute on function public.get_paddle_access_suspension(uuid) to service_role;
