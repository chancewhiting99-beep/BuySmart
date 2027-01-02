-- First-purchase cohort costs are kept separate from blended campaign costs.
-- NULL means unknown, never zero.
alter table public.growth_campaign_metrics
  add column if not exists first_time_product_cost numeric(12,2)
    check (first_time_product_cost is null or first_time_product_cost >= 0),
  add column if not exists first_time_fulfillment_cost numeric(12,2)
    check (first_time_fulfillment_cost is null or first_time_fulfillment_cost >= 0),
  add column if not exists first_time_platform_fees numeric(12,2)
    check (first_time_platform_fees is null or first_time_platform_fees >= 0),
  add column if not exists first_time_other_variable_costs numeric(12,2)
    check (first_time_other_variable_costs is null or first_time_other_variable_costs >= 0);

comment on column public.growth_campaign_metrics.first_time_product_cost is
  'Owner-entered product cost / COGS for first-purchase orders only; NULL means unknown.';
comment on column public.growth_campaign_metrics.first_time_fulfillment_cost is
  'Owner-entered shipping and fulfillment costs for first-purchase orders only; NULL means unknown.';
comment on column public.growth_campaign_metrics.first_time_platform_fees is
  'Owner-entered payment and marketplace fees for first-purchase orders only; NULL means unknown.';
comment on column public.growth_campaign_metrics.first_time_other_variable_costs is
  'Owner-entered other variable costs for first-purchase orders only, excluding costs already counted above; NULL means unknown.';
