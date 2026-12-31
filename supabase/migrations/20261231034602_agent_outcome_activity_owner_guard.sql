drop policy agent_outcomes_insert_unverified_own on public.agent_outcomes;
create policy agent_outcomes_insert_unverified_own on public.agent_outcomes
  for insert to authenticated
  with check (
    (select auth.uid()) = user_id
    and verification_status = 'unverified'
    and verified_at is null
    and (
      agent_activity_id is null
      or exists (
        select 1 from public.agent_activity a
        where a.id = agent_activity_id and a.user_id = (select auth.uid())
      )
    )
  );
