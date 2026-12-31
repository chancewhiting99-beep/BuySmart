create or replace function public.enqueue_agent_work_item(
  p_agent_id text, p_task_type text, p_payload jsonb default '{}'::jsonb,
  p_priority integer default 100, p_max_attempts integer default 5,
  p_available_at timestamptz default now()
) returns uuid language plpgsql security definer set search_path = pg_catalog, public
as $$
declare new_id uuid;
begin
  if p_agent_id not in ('deal-analyst','inventory-manager','sourcing-scout','pricing-analyst','market-researcher','billing-operator','account-monitor','marketing-strategist','content-creator','growth-analyst')
     or p_task_type is null or length(p_task_type) > 100
     or p_priority < 0 or p_priority > 1000
     or p_max_attempts < 1 or p_max_attempts > 10
     or pg_column_size(coalesce(p_payload,'{}'::jsonb)) > 32768 then raise exception 'Invalid agent work item'; end if;
  insert into public.agent_work_items(agent_id,task_type,payload,priority,max_attempts,available_at)
  values (p_agent_id,p_task_type,coalesce(p_payload,'{}'::jsonb),p_priority,p_max_attempts,coalesce(p_available_at,now()))
  returning id into new_id;
  return new_id;
end;
$$;

create or replace function public.claim_agent_work_item(p_worker_name text, p_lease_seconds integer default 300)
returns setof public.agent_work_items language plpgsql security definer set search_path = pg_catalog, public
as $$
begin
  if p_worker_name is null or length(p_worker_name) < 3 or length(p_worker_name) > 100
     or p_lease_seconds < 30 or p_lease_seconds > 900 then raise exception 'Invalid worker lease request'; end if;
  return query
  with candidate as (
    select id from public.agent_work_items where status='queued' and available_at <= now() and attempts < max_attempts
    order by priority desc, available_at, created_at for update skip locked limit 1
  )
  update public.agent_work_items w
  set status='processing', attempts=w.attempts+1, lease_owner=p_worker_name,
      lease_expires_at=now()+make_interval(secs=>p_lease_seconds), updated_at=now(), last_error=null
  from candidate c where w.id=c.id returning w.*;
end;
$$;

create or replace function public.complete_agent_work_item(p_id uuid,p_worker_name text,p_result_summary jsonb default '{}'::jsonb)
returns boolean language plpgsql security definer set search_path = pg_catalog, public
as $$
declare changed integer;
begin
  update public.agent_work_items set status='succeeded', result_summary=coalesce(p_result_summary,'{}'::jsonb),
      lease_owner=null, lease_expires_at=null, updated_at=now(), completed_at=now()
  where id=p_id and status='processing' and lease_owner=p_worker_name and lease_expires_at>now();
  get diagnostics changed = row_count;
  return changed=1;
end;
$$;

create or replace function public.fail_agent_work_item(p_id uuid,p_worker_name text,p_error text,p_retry_delay_seconds integer default 60)
returns text language plpgsql security definer set search_path = pg_catalog, public
as $$
declare current_row public.agent_work_items%rowtype;
declare next_status text;
begin
  select * into current_row from public.agent_work_items
   where id=p_id and status='processing' and lease_owner=p_worker_name and lease_expires_at>now() for update;
  if not found then return 'lease_not_owned'; end if;
  next_status := case when current_row.attempts >= current_row.max_attempts then 'failed' else 'queued' end;
  update public.agent_work_items set status=next_status, lease_owner=null, lease_expires_at=null,
      available_at=case when next_status='queued' then now()+make_interval(secs=>greatest(5,least(p_retry_delay_seconds,3600))) else available_at end,
      last_error=left(coalesce(p_error,'Worker reported failure'),2000), updated_at=now(),
      completed_at=case when next_status='failed' then now() else null end where id=p_id;
  return next_status;
end;
$$;

revoke all on function public.enqueue_agent_work_item(text,text,jsonb,integer,integer,timestamptz) from public,anon,authenticated;
revoke all on function public.claim_agent_work_item(text,integer) from public,anon,authenticated;
revoke all on function public.complete_agent_work_item(uuid,text,jsonb) from public,anon,authenticated;
revoke all on function public.fail_agent_work_item(uuid,text,text,integer) from public,anon,authenticated;
grant execute on function public.enqueue_agent_work_item(text,text,jsonb,integer,integer,timestamptz) to service_role;
grant execute on function public.claim_agent_work_item(text,integer) to service_role;
grant execute on function public.complete_agent_work_item(uuid,text,jsonb) to service_role;
grant execute on function public.fail_agent_work_item(uuid,text,text,integer) to service_role;
