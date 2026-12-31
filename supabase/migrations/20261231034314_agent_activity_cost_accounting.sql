alter table public.agent_activity
  add column cached_input_tokens integer check (cached_input_tokens is null or cached_input_tokens >= 0),
  add column pricing_basis text;
