-- Staged: apply after 20270101180000_private_billing_rls_hardening.sql.
-- Durable record of automatic Paddle cancellations after approved full refunds.
create table if not exists private.paddle_refund_cancellations (
  paddle_subscription_id text primary key,
  paddle_adjustment_id text not null,
  last_event_id text not null,
  status text not null check (status in ('pending', 'canceled', 'already_canceled', 'failed')),
  attempts integer not null default 1,
  last_error text,
  last_http_status integer,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table private.paddle_refund_cancellations enable row level security;
revoke all on table private.paddle_refund_cancellations from public, anon, authenticated, service_role;

create or replace function public.begin_paddle_refund_cancellation(
  p_subscription_id text,
  p_adjustment_id text,
  p_event_id text
)
returns text
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_suspended boolean;
  v_subscription_status text;
  v_previous text;
begin
  if p_subscription_id is null or p_adjustment_id is null or p_event_id is null then
    raise exception 'Invalid Paddle cancellation request';
  end if;

  select b.paddle_access_suspended, b.subscription_status
    into v_suspended, v_subscription_status
    from private.billing_accounts as b
   where b.paddle_subscription_id = p_subscription_id;

  if not found or v_suspended is distinct from true then
    return 'not_suspended';
  end if;

  insert into private.paddle_refund_cancellations (
    paddle_subscription_id, paddle_adjustment_id, last_event_id, status
  ) values (p_subscription_id, p_adjustment_id, p_event_id, 'pending')
  on conflict (paddle_subscription_id) do nothing;

  if not found then
    select c.status into v_previous
      from private.paddle_refund_cancellations as c
     where c.paddle_subscription_id = p_subscription_id
     for update;

    if v_previous in ('canceled', 'already_canceled') then
      return 'already_canceled';
    end if;

    update private.paddle_refund_cancellations
       set last_event_id = p_event_id,
           paddle_adjustment_id = p_adjustment_id,
           status = 'pending',
           attempts = attempts + 1,
           updated_at = now()
     where paddle_subscription_id = p_subscription_id;
  end if;

  if v_subscription_status = 'canceled' then
    update private.paddle_refund_cancellations
       set status = 'already_canceled',
           last_error = null,
           last_http_status = null,
           updated_at = now()
     where paddle_subscription_id = p_subscription_id;
    return 'already_canceled';
  end if;

  return 'cancel';
end;
$function$;

create or replace function public.record_paddle_refund_cancellation(
  p_subscription_id text,
  p_adjustment_id text,
  p_event_id text,
  p_status text,
  p_error text,
  p_http_status integer
)
returns void
language plpgsql
security definer
set search_path = ''
as $function$
begin
  if p_status is null or p_status not in ('canceled', 'already_canceled', 'failed') then
    raise exception 'Invalid Paddle cancellation result';
  end if;

  insert into private.paddle_refund_cancellations as c (
    paddle_subscription_id, paddle_adjustment_id, last_event_id,
    status, last_error, last_http_status
  ) values (
    p_subscription_id, p_adjustment_id, p_event_id,
    p_status, left(p_error, 200), p_http_status
  )
  on conflict (paddle_subscription_id) do update
     set status = excluded.status,
         last_event_id = excluded.last_event_id,
         last_error = excluded.last_error,
         last_http_status = excluded.last_http_status,
         updated_at = now()
   where c.status not in ('canceled', 'already_canceled');
end;
$function$;

revoke all on function public.begin_paddle_refund_cancellation(text, text, text)
  from public, anon, authenticated;
grant execute on function public.begin_paddle_refund_cancellation(text, text, text)
  to service_role;

revoke all on function public.record_paddle_refund_cancellation(text, text, text, text, text, integer)
  from public, anon, authenticated;
grant execute on function public.record_paddle_refund_cancellation(text, text, text, text, text, integer)
  to service_role;
