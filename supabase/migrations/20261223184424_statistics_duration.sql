-- How long each set took, for histograms, box plots and averages.
--   'gb': the GB's length in days, from launch to end. It needs a launch known
--         to the day and an end on or after it. Cancelled sets are left out,
--         since their planned end is not how long they ran.
--   'ic': calendar months from the IC to the GB launch. It needs a launch
--         known to the month; a launch before its IC is left out.
-- Sets are anchored on their GB launch. A set that can't be measured comes back
-- with a NULL value, so charts can say how many they leave out. With a group, a
-- set counts once for each of its groups.
CREATE FUNCTION public.statistics_durations(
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
    OR p_measure NOT IN ('gb', 'ic')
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
      WHEN p_measure = 'gb' THEN CASE
        WHEN selected.gb_launch_precision = 'day'
          AND selected.status <> 'canceled'
          AND selected.gb_end >= selected.gb_launch
          THEN selected.gb_end - selected.gb_launch
      END
      ELSE CASE
        WHEN selected.gb_launch_precision IN ('day', 'month')
          AND date_trunc('month', selected.gb_launch) >= date_trunc('month', selected.ic_date)
          THEN (
            12 * (extract(year FROM selected.gb_launch) - extract(year FROM selected.ic_date))
            + extract(month FROM selected.gb_launch) - extract(month FROM selected.ic_date)
          )::integer
      END
    END AS duration
    FROM selected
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

REVOKE ALL ON FUNCTION public.statistics_durations(text, text, date, date, text[], boolean, text[], text[], text[], boolean, text[], boolean, text[], boolean, boolean) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.statistics_durations(text, text, date, date, text[], boolean, text[], text[], text[], boolean, text[], boolean, text[], boolean, boolean) TO anon, authenticated, postgres, service_role;
