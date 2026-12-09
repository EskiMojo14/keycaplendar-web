INSERT INTO public.catalog_review_issues (vendor_name, reason)
SELECT name, 'missing_country'
FROM public.vendors
WHERE country IS NULL
ON CONFLICT (vendor_name, reason) DO NOTHING;