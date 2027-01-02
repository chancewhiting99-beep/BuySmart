-- Performance advisor: public.agent_outcomes.agent_activity_id is a foreign key without a covering index.
-- The foreign key uses ON DELETE SET NULL, so deleting an agent_activity row otherwise scans agent_outcomes.
create index if not exists agent_outcomes_agent_activity_id_idx
  on public.agent_outcomes (agent_activity_id)
  where agent_activity_id is not null;
