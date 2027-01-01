revoke all on function public.handle_new_user() from public, anon, authenticated;
grant execute on function public.handle_new_user() to service_role;
create index if not exists evidence_events_comparable_sale_idx on public.evidence_verification_events(comparable_sale_id);
