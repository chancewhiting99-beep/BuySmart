-- Keep first-time buyer outcomes separate from repeat-customer activity.
-- All new fields are nullable: NULL means unknown, never zero.
alter table public.growth_campaign_metrics
  add column if not exists first_time_orders integer
    check (first_time_orders is null or first_time_orders >= 0),
  add column if not exists first_time_gross_revenue numeric(12,2)
    check (first_time_gross_revenue is null or first_time_gross_revenue >= 0),
  add column if not exists first_time_discounts numeric(12,2)
    check (first_time_discounts is null or first_time_discounts >= 0),
  add column if not exists first_time_refunds numeric(12,2)
    check (first_time_refunds is null or first_time_refunds >= 0);

comment on column public.growth_campaign_metrics.first_time_orders is
  'Owner-entered count of first-purchase orders from newly acquired customers in the reporting period; NULL means unknown.';
comment on column public.growth_campaign_metrics.first_time_gross_revenue is
  'Owner-entered gross sales before discounts and refunds from first-purchase orders only, excluding tax; NULL means unknown.';
comment on column public.growth_campaign_metrics.first_time_discounts is
  'Owner-entered discounts applied to first-purchase orders only; NULL means unknown.';
comment on column public.growth_campaign_metrics.first_time_refunds is
  'Owner-entered refunds attributed to first-purchase orders only; NULL means unknown.';
