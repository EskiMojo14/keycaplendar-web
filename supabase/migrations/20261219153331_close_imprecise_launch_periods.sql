-- A set with an imprecise launch and no known end date closes once its launch
-- period has passed, as though the period's last day were its end date.
CREATE OR REPLACE VIEW public.keysets_with_status
WITH (security_invoker = true)
AS
SELECT
  k.id,
  k.created_at,
  k.profile,
  k.colorway,
  k.ic_date,
  k.gb_launch,
  k.gb_end,
  k.status_override,
  k.thumbnail,
  COALESCE(k.manufacturer, p.default_manufacturer) AS manufacturer,
  k.details,
  k.sales_graph,
  k.notes,
  k.shipped,
  k.revision,
  k.eta,
  k.eta_precision,
  k.ship_date,
  k.ship_date_precision,
  k.original_eta,
  k.original_eta_precision,
  COALESCE(
    k.status_override,
    CASE
      WHEN k.gb_end < CURRENT_DATE THEN 'closed'::public.keyset_status
      WHEN k.gb_end IS NULL
        AND k.gb_launch_precision <> 'day'::public.date_precision
        AND launch_period.last_day < CURRENT_DATE
        THEN 'closed'::public.keyset_status
      WHEN launch_period.last_day > CURRENT_DATE THEN 'future'::public.keyset_status
      WHEN k.gb_launch IS NOT NULL THEN 'ongoing'::public.keyset_status
      ELSE 'ic'::public.keyset_status
    END
  ) AS status,
  k.seed_color,
  k.supplemental_images,
  k.gb_launch_precision,
  k.updated_at,
  k.short_id,
  COALESCE(k.material, p.default_material) AS material,
  COALESCE(k.sculpt, p.default_sculpt) AS sculpt,
  k.sales_graph_third_party
FROM public.keysets k
JOIN public.profiles p ON p.name = k.profile
CROSS JOIN LATERAL (
  SELECT (
    k.gb_launch
    + CASE k.gb_launch_precision
        WHEN 'day'::public.date_precision THEN '1 day'::interval
        WHEN 'month'::public.date_precision THEN '1 month'::interval
        WHEN 'quarter'::public.date_precision THEN '3 months'::interval
        WHEN 'year'::public.date_precision THEN '1 year'::interval
      END
    - '1 day'::interval
  )::date AS last_day
) launch_period;
