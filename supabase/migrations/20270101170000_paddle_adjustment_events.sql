-- Paddle adjustment (refund / chargeback) handling for BUY SMART.
-- Staged for review together with 20270101160000_paddle_live_billing.sql.
-- Do not apply until the repository/production migration history reconciliation
-- is approved. Depends on the Paddle columns and event ledger created by that
-- earlier staged migration.

-- Records refund, credit, and chargeback notifications exactly once and revokes
-- Pro access only for an approved full refund, chargeback, or chargeback warning
-- that is not older than the last billing event applied to the account.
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
     or p_event_type not in ('adjustment.created', 'adjustment.updated')
     or p_occurred_at is null
     or (p_customer_id is null and p_subscription_id is null)
     or p_action not in ('credit', 'refund', 'chargeback', 'chargeback_reverse',
                         'chargeback_warning', 'chargeback_warning_reverse', 'credit_reverse')
     or p_adjustment_type not in ('full', 'partial')
     or p_status not in ('pending_approval', 'approved', 'rejected', 'reversed') then
    raise exception 'Invalid Paddle adjustment event';
  end if;

  insert into private.paddle_webhook_events(event_id, event_type, occurred_at)
  values (p_event_id, p_event_type, p_occurred_at)
  on conflict (event_id) do nothing;

  if not found then
    return false;
  end if;

  -- Prefer the subscription mapping; fall back to the customer mapping only
  -- when the adjustment carries no subscription.
  if p_subscription_id is not null then
    select b.user_id into v_user_id
    from private.billing_accounts as b
    where b.paddle_subscription_id = p_subscription_id;
  else
    select b.user_id into v_user_id
    from private.billing_accounts as b
    where b.paddle_customer_id = p_customer_id;
  end if;

  -- An adjustment for an unknown subscription or customer is acknowledged and
  -- recorded, but it must never touch another account.
  if v_user_id is null then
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
  set subscription_status = 'canceled',
      last_event_at = p_occurred_at,
      updated_at = now()
  where user_id = v_user_id
    and (last_event_at is null or p_occurred_at >= last_event_at);

  get diagnostics v_rows = row_count;

  if v_rows > 0 then
    insert into public.account_entitlements(user_id, plan, status, current_period_end, updated_at)
    values (v_user_id, 'free', 'inactive', null, now())
    on conflict (user_id) do update set
      plan = 'free',
      status = 'inactive',
      updated_at = now();
  end if;

  return v_rows > 0;
end;
$function$;

revoke all on function public.apply_paddle_adjustment(text, text, timestamptz, text, text, text, text, text)
  from public, anon, authenticated;
grant execute on function public.apply_paddle_adjustment(text, text, timestamptz, text, text, text, text, text)
  to service_role;
