-- Adds two measures to statistics_durations, both in calendar months, since
-- ship dates and ETAs are rarely known to the day:
--   'ship':  from the GB end to the ship date of a set marked shipped. It needs
--            a ship date known to the month, no earlier than the GB end's month.
--   'delay': from the original ETA to the ship date, or for an unshipped set to
--            its current ETA. Both need to be known to the month. Negative when
--            a set shipped, or is now expected, earlier than first planned.
-- Cancelled sets are left out of both, as they are of 'gb'.
-- 'gb' and 'ic' are unchanged; see 20261223184424_statistics_duration.sql.
CREATE OR REPLACE FUNCTION public.statistics_durations(
  p_measure text,
  p_group_by text DEFAULT 'none',
  p_from date DEFAULT NULL,
  p_to date DEFAULT NULL,
  p_profiles text[] DEFAULT NULL,
  p_cherry boolean DEFAULT false,
  p_materials text[] DEFAULT NULL,
  p_manufacturers text[] DEFAULT NULL,
  p_vendors text[] DEFAULT NULL,
  p_exclude_vendors boolean DEFAULT false,
  p_regions text[] DEFAULT NULL,
  p_exclude_regions boolean DEFAULT false,
  p_designers text[] DEFAULT NULL,
  p_exclude_designers boolean DEFAULT false,
  p_shipped boolean DEFAULT NULL
)
RETURNS TABLE (keyset_id text, group_value text, duration integer)
LANGUAGE plpgsql
STABLE
SET search_path TO ''
AS $function$
BEGIN
  IF p_measure IS NULL
    OR p_measure NOT IN ('gb', 'ic', 'ship', 'delay')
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
      p_cherry => p_cherry,
      p_materials => p_materials,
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
  )
  SELECT measured.id, NULL::text, measured.duration
  FROM measured
  WHERE p_group_by = 'none'
  UNION ALL
  SELECT measured.id, value.group_value, measured.duration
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
  ORDER BY 2, 3, 1;
END;
$function$;


-- Sets by whether they've shipped, anchored on their GB launch.
--   Overall (p_group_by 'none'): one row per GB-end month and shipped flag. Sets
--   without a GB end come back with a NULL month.
--   By group: one row per group and shipped flag, with a NULL month. A set
--   counts once for each of its groups.
-- A set counts as shipped only when it's marked shipped. Cancelled sets will never
-- ship, so groups leave them out, and overall they come back as one row with a
-- NULL month and shipped flag.
CREATE FUNCTION public.statistics_shipped(
  p_group_by text DEFAULT 'none',
  p_from date DEFAULT NULL,
  p_to date DEFAULT NULL,
  p_profiles text[] DEFAULT NULL,
  p_cherry boolean DEFAULT false,
  p_materials text[] DEFAULT NULL,
  p_manufacturers text[] DEFAULT NULL,
  p_vendors text[] DEFAULT NULL,
  p_exclude_vendors boolean DEFAULT false,
  p_regions text[] DEFAULT NULL,
  p_exclude_regions boolean DEFAULT false,
  p_designers text[] DEFAULT NULL,
  p_exclude_designers boolean DEFAULT false,
  p_shipped boolean DEFAULT NULL
)
RETURNS TABLE (month date, group_value text, shipped boolean, keysets integer)
LANGUAGE plpgsql
STABLE
SET search_path TO ''
AS $function$
BEGIN
  IF p_group_by IS NULL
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
      p_cherry => p_cherry,
      p_materials => p_materials,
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
  rows AS (
    SELECT
      CASE WHEN selected.status <> 'canceled'
        THEN date_trunc('month', selected.gb_end)::date
      END AS month,
      NULL::text AS group_value,
      CASE WHEN selected.status <> 'canceled'
        THEN coalesce(selected.shipped, false)
      END AS shipped
    FROM selected
    WHERE p_group_by = 'none'
    UNION ALL
    SELECT NULL::date, value.group_value, coalesce(selected.shipped, false)
    FROM selected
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
    WHERE p_group_by <> 'none' AND selected.status <> 'canceled'
  )
  SELECT rows.month, rows.group_value, rows.shipped, count(*)::integer
  FROM rows
  GROUP BY rows.month, rows.group_value, rows.shipped
  ORDER BY 1, 2, 3;
END;
$function$;

REVOKE ALL ON FUNCTION public.statistics_shipped(text, date, date, text[], boolean, text[], text[], text[], boolean, text[], boolean, text[], boolean, boolean) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.statistics_shipped(text, date, date, text[], boolean, text[], text[], text[], boolean, text[], boolean, text[], boolean, boolean) TO anon, authenticated, postgres, service_role;
