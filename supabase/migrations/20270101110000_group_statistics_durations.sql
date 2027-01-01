-- Return a row for each group rather than each set, so a breakdown does not need
-- several requests that each work out every duration again.
DROP FUNCTION public.statistics_durations(text, text, date, date, text[], boolean, boolean, text[], boolean, text[], text[], boolean, text[], boolean, text[], boolean, boolean);

CREATE FUNCTION public.statistics_durations(
  p_measure text,
  p_group_by text DEFAULT 'none',
  p_from date DEFAULT NULL,
  p_to date DEFAULT NULL,
  p_profiles text[] DEFAULT NULL,
  p_exclude_profiles boolean DEFAULT false,
  p_cherry boolean DEFAULT NULL,
  p_materials text[] DEFAULT NULL,
  p_exclude_materials boolean DEFAULT false,
  p_manufacturers text[] DEFAULT NULL,
  p_vendors text[] DEFAULT NULL,
  p_exclude_vendors boolean DEFAULT false,
  p_regions text[] DEFAULT NULL,
  p_exclude_regions boolean DEFAULT false,
  p_designers text[] DEFAULT NULL,
  p_exclude_designers boolean DEFAULT false,
  p_shipped boolean DEFAULT NULL
)
RETURNS TABLE (group_value text, durations integer[], unmeasured integer)
LANGUAGE plpgsql
STABLE
SET search_path TO ''
AS $function$
BEGIN
  IF p_measure IS NULL
    OR p_measure NOT IN ('gb', 'ic', 'ship', 'delay', 'vendors')
    OR p_group_by IS NULL
    OR p_group_by NOT IN ('none', 'profile', 'designer', 'vendor', 'manufacturer', 'material')
  THEN
    RAISE EXCEPTION 'Invalid statistics selection' USING ERRCODE = '22023';
  END IF;

  RETURN QUERY
  WITH selected AS (
    SELECT *
    FROM public.statistics_keysets(
      p_anchor => 'gb',
      p_from => p_from,
      p_to => p_to,
      p_profiles => p_profiles,
      p_exclude_profiles => p_exclude_profiles,
      p_cherry => p_cherry,
      p_materials => p_materials,
      p_exclude_materials => p_exclude_materials,
      p_manufacturers => p_manufacturers,
      p_vendors => p_vendors,
      p_exclude_vendors => p_exclude_vendors,
      p_regions => p_regions,
      p_exclude_regions => p_exclude_regions,
      p_designers => p_designers,
      p_exclude_designers => p_exclude_designers,
      p_shipped => p_shipped
    )
  ),
  measured AS (
    SELECT selected.id, CASE
      WHEN p_measure = 'vendors' THEN (
        SELECT count(DISTINCT listing.vendor_name)::integer
        FROM public.listings AS listing
        WHERE listing.keyset_id = selected.id
      )
      -- A cancelled set's planned dates aren't when anything happened.
      WHEN p_measure <> 'ic' AND selected.status = 'canceled' THEN NULL
      WHEN p_measure = 'gb' THEN CASE
        WHEN selected.gb_launch_precision = 'day'
          AND selected.gb_end >= selected.gb_launch
          THEN selected.gb_end - selected.gb_launch
      END
      ELSE (
        12 * (extract(year FROM span.end_date) - extract(year FROM span.start_date))
        + extract(month FROM span.end_date) - extract(month FROM span.start_date)
      )::integer
    END AS duration
    FROM selected
    -- The two dates a month measure counts between, when the set can be measured.
    -- A set that isn't marked shipped can still store a ship date, which is ignored.
    LEFT JOIN LATERAL (
      SELECT selected.ic_date, selected.gb_launch
      WHERE p_measure = 'ic'
        AND selected.gb_launch_precision IN ('day', 'month')
        AND date_trunc('month', selected.gb_launch) >= date_trunc('month', selected.ic_date)
      UNION ALL
      SELECT selected.gb_end, selected.ship_date
      WHERE p_measure = 'ship'
        AND coalesce(selected.shipped, false)
        AND selected.ship_date_precision IN ('day', 'month')
        AND date_trunc('month', selected.ship_date) >= date_trunc('month', selected.gb_end)
      UNION ALL
      SELECT selected.original_eta, selected.ship_date
      WHERE p_measure = 'delay'
        AND coalesce(selected.shipped, false)
        AND selected.original_eta_precision IN ('day', 'month')
        AND selected.ship_date_precision IN ('day', 'month')
      UNION ALL
      SELECT selected.original_eta, selected.eta
      WHERE p_measure = 'delay'
        AND selected.original_eta_precision IN ('day', 'month')
        AND NOT coalesce(selected.shipped, false)
        AND selected.eta_precision IN ('day', 'month')
    ) AS span(start_date, end_date) ON true
  ),
  grouped AS (
    SELECT NULL::text AS group_value, measured.duration
    FROM measured
    WHERE p_group_by = 'none'
    UNION ALL
    SELECT value.group_value, measured.duration
    FROM selected
    JOIN measured ON measured.id = selected.id
    CROSS JOIN LATERAL public.statistics_group_values(
      p_group_by => p_group_by,
      p_keyset => selected,
      p_vendors => p_vendors,
      p_exclude_vendors => p_exclude_vendors,
      p_regions => p_regions,
      p_exclude_regions => p_exclude_regions,
      p_designers => p_designers,
      p_exclude_designers => p_exclude_designers
    ) AS value(group_value)
    WHERE p_group_by <> 'none'
  )
  SELECT
    grouped.group_value,
    coalesce(
      array_agg(grouped.duration ORDER BY grouped.duration) FILTER (WHERE grouped.duration IS NOT NULL),
      '{}'::integer[]
    ),
    (count(*) FILTER (WHERE grouped.duration IS NULL))::integer
  FROM grouped
  GROUP BY grouped.group_value
  ORDER BY grouped.group_value;
END;
$function$;

REVOKE ALL ON FUNCTION public.statistics_durations(text, text, date, date, text[], boolean, boolean, text[], boolean, text[], text[], boolean, text[], boolean, text[], boolean, boolean) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.statistics_durations(text, text, date, date, text[], boolean, boolean, text[], boolean, text[], text[], boolean, text[], boolean, text[], boolean, boolean) TO anon, authenticated, postgres, service_role;
