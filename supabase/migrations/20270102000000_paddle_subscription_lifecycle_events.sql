-- Handle dedicated Paddle subscription lifecycle notifications.
-- All supported subscription events share the existing deduplication,
-- event-ordering, entitlement mapping, and refund suspension logic.
-- Apply this migration before deploying the updated paddle-webhook function.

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
     or p_event_type not in (
       'subscription.created', 'subscription.updated', 'subscription.canceled',
       'subscription.past_due', 'subscription.paused'
     )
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
