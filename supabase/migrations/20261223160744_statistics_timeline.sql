-- Sets per month, anchored on their IC or GB launch. A GB launch only known to
-- the quarter or year has no month: its sets come back with a NULL month, so
-- charts can say how many they leave out. With a group, a set counts once for
-- each of its groups; groups are ranked by size, and those after the largest
-- p_limit come back with a NULL group_value, to show as "Other".
CREATE FUNCTION public.statistics_timeline(
  p_category text,
  p_group_by text DEFAULT 'none',
  p_limit integer DEFAULT NULL,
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
RETURNS TABLE (month date, group_value text, keysets integer)
LANGUAGE plpgsql
STABLE
SET search_path TO ''
AS $function$
BEGIN
  IF p_category IS NULL
    OR p_category NOT IN ('ic', 'gb')
    OR p_group_by IS NULL
    OR p_group_by NOT IN ('none', 'profile', 'designer', 'vendor', 'manufacturer', 'material')
    OR p_limit < 1
  THEN
    RAISE EXCEPTION 'Invalid statistics selection' USING ERRCODE = '22023';
  END IF;

  RETURN QUERY
  WITH selected AS (
    SELECT *
    FROM public.statistics_keysets(
      p_anchor => p_category,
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
  bucketed AS (
    SELECT selected.id, CASE
      WHEN p_category = 'ic' THEN date_trunc('month', selected.ic_date)::date
      WHEN selected.gb_launch_precision IN ('day', 'month')
        THEN date_trunc('month', selected.gb_launch)::date
    END AS month
    FROM selected
  ),
  grouped AS (
    SELECT bucketed.month, NULL::text AS group_value
    FROM bucketed
    WHERE p_group_by = 'none'
    UNION ALL
    SELECT bucketed.month, value.group_value
    FROM selected
    JOIN bucketed ON bucketed.id = selected.id
    CROSS JOIN LATERAL public.statistics_group_values(p_group_by, selected) AS value(group_value)
    WHERE p_group_by <> 'none'
  ),
  ranked AS (
    SELECT
      grouped.group_value,
      row_number() OVER (ORDER BY count(*) DESC, grouped.group_value) AS rank
    FROM grouped
    GROUP BY grouped.group_value
  ),
  labelled AS (
    SELECT
      grouped.month,
      CASE WHEN p_limit IS NULL OR ranked.rank <= p_limit THEN grouped.group_value END AS group_value,
      CASE WHEN p_limit IS NULL OR ranked.rank <= p_limit THEN ranked.rank END AS rank
    FROM grouped
    JOIN ranked ON ranked.group_value IS NOT DISTINCT FROM grouped.group_value
  )
  SELECT labelled.month, labelled.group_value, count(*)::integer
  FROM labelled
  GROUP BY labelled.month, labelled.group_value, labelled.rank
  ORDER BY labelled.month NULLS LAST, labelled.rank NULLS LAST;
END;
$function$;

REVOKE ALL ON FUNCTION public.statistics_timeline(text, text, integer, date, date, text[], boolean, text[], text[], text[], boolean, text[], boolean, text[], boolean, boolean) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.statistics_timeline(text, text, integer, date, date, text[], boolean, text[], text[], text[], boolean, text[], boolean, text[], boolean, boolean) TO anon, authenticated, postgres, service_role;

-- Sets per group, largest first, anchored as statistics_keysets anchors them.
-- A set counts once for each of its groups.
CREATE FUNCTION public.statistics_ranked(
  p_group_by text,
  p_anchor text DEFAULT 'launch',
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
RETURNS TABLE (group_value text, keysets integer)
LANGUAGE plpgsql
STABLE
SET search_path TO ''
AS $function$
BEGIN
  IF p_group_by IS NULL
    OR p_group_by NOT IN ('profile', 'designer', 'vendor', 'manufacturer', 'material')
  THEN
    RAISE EXCEPTION 'Invalid statistics selection' USING ERRCODE = '22023';
  END IF;

  RETURN QUERY
  SELECT value.group_value, count(*)::integer AS keysets
  FROM public.statistics_keysets(
    p_anchor => p_anchor,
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
  ) AS selected
  CROSS JOIN LATERAL public.statistics_group_values(p_group_by, selected) AS value(group_value)
  GROUP BY value.group_value
  ORDER BY keysets DESC, value.group_value;
END;
$function$;

REVOKE ALL ON FUNCTION public.statistics_ranked(text, text, date, date, text[], boolean, text[], text[], text[], boolean, text[], boolean, text[], boolean, boolean) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.statistics_ranked(text, text, date, date, text[], boolean, text[], text[], text[], boolean, text[], boolean, text[], boolean, boolean) TO anon, authenticated, postgres, service_role;
