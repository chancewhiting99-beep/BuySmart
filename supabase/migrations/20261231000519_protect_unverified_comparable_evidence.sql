REVOKE UPDATE ON TABLE public.comparable_sales FROM authenticated;
GRANT UPDATE (
  item_description,
  sold_price,
  condition,
  sale_status,
  marketplace,
  source_url,
  sale_date,
  notes,
  brand,
  model,
  upc,
  ean,
  gtin,
  mpn,
  product_variant
) ON TABLE public.comparable_sales TO authenticated;

REVOKE UPDATE ON TABLE public.profiles FROM authenticated;
GRANT UPDATE (display_name) ON TABLE public.profiles TO authenticated;
