-- Paddle adjustment (refund / chargeback) handling for BUY SMART.
-- Staged for review together with 20270101160000_paddle_live_billing.sql.
-- Do not apply until the repository/production migration history reconciliation
-- is approved. Depends on the Paddle columns and event ledger created by that
-- earlier staged migration.

-- Records refund, credit, and chargeback notifications exactly once. Approved
-- full refunds, chargebacks, and chargeback warnings create a persistent access
-- suspension that later subscription events cannot silently clear.
--
-- The webhook decides nothing about entitlement on its own beyond forwarding the
-- verified adjustment fields; the revocation rule is enforced here.
create or replace function public.apply_paddle_adjustment(
  p_event_id text,
  p_event_type text,
  p_occurred_at timestamptz,
  p_customer_id text,
  p_subscription_id text,
  p_action text,
  p_adjustment_type text,
  p_status text
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_user_id uuid;
  v_rows integer;
  v_revoke boolean;
begin
  if p_event_id is null or length(trim(p_event_id)) = 0
     or p_event_type is null
     or p_event_type not in ('adjustment.created', 'adjustment.updated')
     or p_occurred_at is null
     or (p_customer_id is null and p_subscription_id is null)
     or p_action is null
     or p_action not in ('credit', 'refund', 'chargeback', 'chargeback_reverse',
                         'chargeback_warning', 'chargeback_warning_reverse', 'credit_reverse')
     or p_adjustment_type is null
     or p_adjustment_type not in ('full', 'partial')
     or p_status is null
     or p_status not in ('pending_approval', 'approved', 'rejected', 'reversed') then
    raise exception 'Invalid Paddle adjustment event';
  end if;

  -- Resolve the account before recording the event. If Paddle delivers an
  -- adjustment before its subscription mapping event, raise so the webhook
  -- returns 5xx and Paddle retries instead of permanently losing the adjustment.
  -- Prefer the subscription mapping; use customer mapping only when no
  -- subscription ID is supplied.
  if p_subscription_id is not null then
    select b.user_id into v_user_id
    from private.billing_accounts as b
    where b.paddle_subscription_id = p_subscription_id;
  else
    select b.user_id into v_user_id
    from private.billing_accounts as b
    where b.paddle_customer_id = p_customer_id;
  end if;

  if v_user_id is null then
    raise exception 'Paddle adjustment account mapping not ready';
  end if;

  insert into private.paddle_webhook_events(event_id, event_type, occurred_at)
  values (p_event_id, p_event_type, p_occurred_at)
  on conflict (event_id) do nothing;

  if not found then
    return false;
  end if;

  v_revoke := p_status = 'approved' and (
    (p_action = 'refund' and p_adjustment_type = 'full')
    or p_action in ('chargeback', 'chargeback_warning')
  );

  if not v_revoke then
    return false;
  end if;

  update private.billing_accounts
  set paddle_access_suspended = true,
      paddle_access_suspended_at = coalesce(paddle_access_suspended_at, p_occurred_at),
      paddle_access_suspension_reason = case
        when paddle_access_suspended then paddle_access_suspension_reason
        else p_action
      end,
      paddle_access_suspension_event_id = case
        when paddle_access_suspended then paddle_access_suspension_event_id
        else p_event_id
      end,
      last_event_at = greatest(coalesce(last_event_at, p_occurred_at), p_occurred_at),
      updated_at = now()
  where user_id = v_user_id;

  get diagnostics v_rows = row_count;

  if v_rows > 0 then
    insert into public.account_entitlements(user_id, plan, status, current_period_end, updated_at)
    values (v_user_id, 'free', 'inactive', null, now())
    on conflict (user_id) do update set
      plan = 'free',
      status = 'inactive',
      current_period_end = null,
      updated_at = now();
  end if;

  return v_rows > 0;
end;
$function$;

revoke all on function public.apply_paddle_adjustment(text, text, timestamptz, text, text, text, text, text)
  from public, anon, authenticated;
grant execute on function public.apply_paddle_adjustment(text, text, timestamptz, text, text, text, text, text)
  to service_role;
