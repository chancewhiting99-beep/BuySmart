REVOKE INSERT ON TABLE public.comparable_sales FROM authenticated;
GRANT INSERT (
  user_id,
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
