-- Add optional fields for true first-order contribution and new-customer CAC.
-- Versioned after the currently applied production migrations and staged index migration.
-- NULL means the owner has not supplied the figure; it must not be treated as zero.
alter table public.growth_campaign_metrics
  add column if not exists product_cost numeric(12,2)
    check (product_cost is null or product_cost >= 0),
  add column if not exists other_variable_costs numeric(12,2)
    check (other_variable_costs is null or other_variable_costs >= 0),
  add column if not exists new_customers integer
    check (new_customers is null or new_customers >= 0);

comment on column public.growth_campaign_metrics.product_cost is
  'Owner-entered total product cost / cost of goods for the reporting period; NULL means unknown.';
comment on column public.growth_campaign_metrics.other_variable_costs is
  'Owner-entered other variable costs not already captured in fulfillment or platform fees; NULL means unknown.';
comment on column public.growth_campaign_metrics.new_customers is
  'Owner-entered count of newly acquired customers attributable to this campaign; NULL means unknown. Not equivalent to total orders.';
