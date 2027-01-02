-- Server-side, read-only eligibility gate for future message dispatch.
-- This function is deliberately service-role-only and does not send or schedule messages.
-- Staged only: apply after the preceding Growth and consent-ledger migrations are reviewed.

create or replace function public.evaluate_crm_contact_eligibility(
  p_user_id uuid,
  p_contact_id uuid,
  p_channel text,
  p_purpose text
)
returns jsonb
language plpgsql
security definer
set search_path = pg_catalog
as $$
declare
  v_contact public.crm_contacts%rowtype;
  v_consent public.crm_contact_consent_events%rowtype;
  v_suppression public.crm_contact_suppression_events%rowtype;
  v_scope record;
  v_destination text;
begin
  if p_user_id is null or p_contact_id is null then
    return pg_catalog.jsonb_build_object('eligible', false, 'reason', 'tenant_mismatch');
  end if;

  if p_channel is null or p_channel not in ('email', 'sms')
     or p_purpose is null or p_purpose not in ('marketing', 'transactional', 'service_update') then
    return pg_catalog.jsonb_build_object('eligible', false, 'reason', 'unsupported_scope');
  end if;

  select c.* into v_contact
  from public.crm_contacts c
  where c.id = p_contact_id
    and c.user_id = p_user_id;

  if not found then
    return pg_catalog.jsonb_build_object('eligible', false, 'reason', 'tenant_mismatch');
  end if;

  v_destination := case p_channel
    when 'email' then v_contact.email
    when 'sms' then v_contact.phone
    else null
  end;

  if v_destination is null or pg_catalog.length(pg_catalog.btrim(v_destination)) = 0 then
    return pg_catalog.jsonb_build_object('eligible', false, 'reason', 'missing_destination');
  end if;

  select e.* into v_consent
  from public.crm_contact_consent_events e
  where e.user_id = p_user_id
    and e.contact_id = p_contact_id
    and e.channel = p_channel
    and e.purpose = p_purpose
  order by e.occurred_at desc, (e.action = 'revoked') desc, e.id desc
  limit 1;

  if not found or v_consent.action <> 'granted' then
    return pg_catalog.jsonb_build_object('eligible', false, 'reason', 'no_current_consent');
  end if;

  if v_consent.consent_text is null or pg_catalog.length(pg_catalog.btrim(v_consent.consent_text)) = 0
     or v_consent.policy_version is null or pg_catalog.length(pg_catalog.btrim(v_consent.policy_version)) = 0 then
    return pg_catalog.jsonb_build_object('eligible', false, 'reason', 'consent_evidence_incomplete');
  end if;

  -- Evaluate every applicable suppression scope independently. A narrower
  -- release cannot override a broader channel-wide or purpose-wide block.
  for v_scope in
    select distinct e.channel, e.purpose
    from public.crm_contact_suppression_events e
    where e.user_id = p_user_id
      and e.contact_id = p_contact_id
      and (e.channel = p_channel or e.channel = 'all')
      and (e.purpose is null or e.purpose = p_purpose)
    order by e.channel, e.purpose nulls first
  loop
    select e.* into v_suppression
    from public.crm_contact_suppression_events e
    where e.user_id = p_user_id
      and e.contact_id = p_contact_id
      and e.channel = v_scope.channel
      and e.purpose is not distinct from v_scope.purpose
    order by e.occurred_at desc, (e.action = 'suppressed') desc, e.id desc
    limit 1;

    if not found then
      continue;
    end if;

    if v_suppression.action = 'suppressed' then
      return pg_catalog.jsonb_build_object(
        'eligible', false,
        'reason', 'active_suppression',
        'suppression_event_id', v_suppression.id
      );
    end if;

    if v_suppression.action <> 'released' then
      return pg_catalog.jsonb_build_object('eligible', false, 'reason', 'suppression_history_invalid');
    end if;

    if v_suppression.source <> 'manual'
       or pg_catalog.jsonb_typeof(v_suppression.evidence) is distinct from 'object'
       or v_suppression.evidence = '{}'::jsonb then
      return pg_catalog.jsonb_build_object('eligible', false, 'reason', 'suppression_release_unverified');
    end if;

    if v_consent.occurred_at <= v_suppression.occurred_at then
      return pg_catalog.jsonb_build_object('eligible', false, 'reason', 'fresh_consent_required_after_suppression');
    end if;
  end loop;

  return pg_catalog.jsonb_build_object(
    'eligible', true,
    'reason', 'eligible',
    'destination', v_destination,
    'consent_event_id', v_consent.id
  );
end;
$$;

revoke all on function public.evaluate_crm_contact_eligibility(uuid, uuid, text, text)
  from public, anon, authenticated;
grant usage on schema private to service_role;
grant execute on function public.evaluate_crm_contact_eligibility(uuid, uuid, text, text)
  to service_role;

comment on function public.evaluate_crm_contact_eligibility(uuid, uuid, text, text) is
  'Read-only, service-role-only, fail-closed eligibility gate for future dispatch. Returns the contact-owned destination only when exact channel/purpose consent is current and every applicable suppression scope is clear. Does not send or schedule messages.';
