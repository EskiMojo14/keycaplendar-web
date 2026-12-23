-- Statistics are aggregated on demand from the catalogue. `statistics_keysets`
-- selects the sets a statistic covers: those whose anchor date falls inside
-- the time window and that match the catalogue filters. Each aggregate calls
-- it and returns a small typed row set. See docs/statistics.md.

CREATE FUNCTION public.statistics_keysets(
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
RETURNS SETOF public.keysets_with_status
LANGUAGE plpgsql
STABLE
SET search_path TO ''
AS $function$
BEGIN
  IF p_anchor IS NULL OR p_anchor NOT IN ('ic', 'gb', 'launch') THEN
    RAISE EXCEPTION 'Invalid statistics anchor' USING ERRCODE = '22023';
  END IF;

  RETURN QUERY
  SELECT keyset.*
  FROM public.keysets_with_status AS keyset
  CROSS JOIN LATERAL (
    SELECT CASE p_anchor
      WHEN 'ic' THEN keyset.ic_date
      WHEN 'gb' THEN keyset.gb_launch
      ELSE coalesce(keyset.gb_launch, keyset.ic_date)
    END AS day
  ) AS anchor
  WHERE anchor.day IS NOT NULL
    AND (p_from IS NULL OR anchor.day >= p_from)
    AND (p_to IS NULL OR anchor.day < p_to)
    AND (p_profiles IS NULL OR keyset.profile = ANY(p_profiles))
    AND (p_materials IS NULL OR keyset.material = ANY(p_materials))
    AND (p_manufacturers IS NULL OR keyset.manufacturer = ANY(p_manufacturers))
    AND (NOT coalesce(p_cherry, false) OR EXISTS (
      SELECT 1 FROM public.profiles AS profile
      WHERE profile.name = keyset.profile AND profile.cherry
    ))
    AND (p_shipped IS NULL OR coalesce(keyset.shipped, false) = p_shipped)
    AND (
      p_designers IS NULL
      OR (
        coalesce(p_exclude_designers, false)
        AND cardinality(p_designers) > 0
        AND NOT EXISTS (
          SELECT 1 FROM public.designs AS design
          WHERE design.keyset_id = keyset.id
            AND design.designer_name = ANY(p_designers)
        )
      )
      OR (
        NOT coalesce(p_exclude_designers, false)
        AND EXISTS (
          SELECT 1 FROM public.designs AS design
          WHERE design.keyset_id = keyset.id
            AND design.designer_name = ANY(p_designers)
        )
      )
    )
    AND (
      (p_vendors IS NULL AND p_regions IS NULL)
      OR EXISTS (
        SELECT 1
        FROM public.listings AS listing
        WHERE listing.keyset_id = keyset.id
          AND (
            p_vendors IS NULL
            OR (
              coalesce(p_exclude_vendors, false)
              AND cardinality(p_vendors) > 0
              AND listing.vendor_name <> ALL(p_vendors)
            )
            OR (
              NOT coalesce(p_exclude_vendors, false)
              AND listing.vendor_name = ANY(p_vendors)
            )
          )
          AND (
            p_regions IS NULL
            OR (
              coalesce(p_exclude_regions, false)
              AND cardinality(p_regions) > 0
              AND NOT coalesce(listing.regions && p_regions, false)
            )
            OR (
              NOT coalesce(p_exclude_regions, false)
              AND coalesce(listing.regions && p_regions, false)
            )
          )
      )
    );
END;
$function$;

REVOKE ALL ON FUNCTION public.statistics_keysets(text, date, date, text[], boolean, text[], text[], text[], boolean, text[], boolean, text[], boolean, boolean) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.statistics_keysets(text, date, date, text[], boolean, text[], text[], text[], boolean, text[], boolean, text[], boolean, boolean) TO anon, authenticated, postgres, service_role;

-- The groups a set belongs to for a breakdown. A set counts once for each of
-- its designers or vendors, and in no group when the value is unknown. The
-- vendor, region and designer filters limit the groups as well as the sets, as
-- in Explore: a set chosen for one vendor isn't also grouped under its others.
CREATE FUNCTION public.statistics_group_values(
  p_group_by text,
  p_keyset public.keysets_with_status,
  p_vendors text[] DEFAULT NULL,
  p_exclude_vendors boolean DEFAULT false,
  p_regions text[] DEFAULT NULL,
  p_exclude_regions boolean DEFAULT false,
  p_designers text[] DEFAULT NULL,
  p_exclude_designers boolean DEFAULT false
)
RETURNS SETOF text
LANGUAGE sql
STABLE
SET search_path TO ''
AS $function$
  SELECT p_keyset.profile WHERE p_group_by = 'profile'
  UNION ALL
  SELECT p_keyset.manufacturer WHERE p_group_by = 'manufacturer' AND p_keyset.manufacturer IS NOT NULL
  UNION ALL
  SELECT p_keyset.material WHERE p_group_by = 'material' AND p_keyset.material IS NOT NULL
  UNION ALL
  SELECT design.designer_name
  FROM public.designs AS design
  WHERE p_group_by = 'designer'
    AND design.keyset_id = p_keyset.id
    AND (
      p_designers IS NULL
      OR (design.designer_name = ANY(p_designers)) <> coalesce(p_exclude_designers, false)
    )
  UNION ALL
  SELECT DISTINCT listing.vendor_name
  FROM public.listings AS listing
  WHERE p_group_by = 'vendor'
    AND listing.keyset_id = p_keyset.id
    AND (
      p_vendors IS NULL
      OR (listing.vendor_name = ANY(p_vendors)) <> coalesce(p_exclude_vendors, false)
    )
    AND (
      p_regions IS NULL
      OR coalesce(listing.regions && p_regions, false) <> coalesce(p_exclude_regions, false)
    )
$function$;

REVOKE ALL ON FUNCTION public.statistics_group_values(text, public.keysets_with_status, text[], boolean, text[], boolean, text[], boolean) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.statistics_group_values(text, public.keysets_with_status, text[], boolean, text[], boolean, text[], boolean) TO anon, authenticated, postgres, service_role;

-- Sets per status, anchored on their GB launch, or their IC when they have not
-- launched. With a group, groups come largest first, limited to the largest
-- p_limit when given, and group_keysets counts each group's sets across every
-- status.
CREATE FUNCTION public.statistics_status(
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
RETURNS TABLE (group_value text, status public.keyset_status, keysets integer, group_keysets integer)
LANGUAGE plpgsql
STABLE
SET search_path TO ''
AS $function$
BEGIN
  IF p_group_by IS NULL
    OR p_group_by NOT IN ('none', 'profile', 'designer', 'vendor', 'manufacturer', 'material')
    OR p_limit < 1
  THEN
    RAISE EXCEPTION 'Invalid statistics selection' USING ERRCODE = '22023';
  END IF;

  RETURN QUERY
  WITH selected AS (
    SELECT *
    FROM public.statistics_keysets(
      p_anchor => 'launch',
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
  grouped AS (
    SELECT NULL::text AS group_value, selected.status
    FROM selected
    WHERE p_group_by = 'none'
    UNION ALL
    SELECT value.group_value, selected.status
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
    WHERE p_group_by <> 'none'
  ),
  totals AS (
    SELECT grouped.group_value, count(*)::integer AS group_keysets
    FROM grouped
    GROUP BY grouped.group_value
    ORDER BY group_keysets DESC, grouped.group_value
    LIMIT p_limit
  )
  SELECT grouped.group_value, grouped.status, count(*)::integer, totals.group_keysets
  FROM grouped
  JOIN totals ON totals.group_value IS NOT DISTINCT FROM grouped.group_value
  GROUP BY grouped.group_value, grouped.status, totals.group_keysets
  ORDER BY totals.group_keysets DESC, grouped.group_value, grouped.status;
END;
$function$;

REVOKE ALL ON FUNCTION public.statistics_status(text, integer, date, date, text[], boolean, text[], text[], text[], boolean, text[], boolean, text[], boolean, boolean) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.statistics_status(text, integer, date, date, text[], boolean, text[], text[], text[], boolean, text[], boolean, text[], boolean, boolean) TO anon, authenticated, postgres, service_role;

-- The years statistics can cover: from the earliest year any set has a date in,
-- to the latest, or the current year if no set is dated later.
CREATE FUNCTION public.statistics_year_bounds()
RETURNS TABLE (first_year integer, last_year integer)
LANGUAGE sql
STABLE
SET search_path TO ''
AS $function$
  SELECT
    coalesce(
      extract(year FROM min(least(keyset.ic_date, keyset.gb_launch)))::integer,
      extract(year FROM current_date)::integer
    ),
    greatest(
      extract(year FROM max(greatest(keyset.ic_date, keyset.gb_launch)))::integer,
      extract(year FROM current_date)::integer
    )
  FROM public.keysets AS keyset
$function$;

REVOKE ALL ON FUNCTION public.statistics_year_bounds() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.statistics_year_bounds() TO anon, authenticated, postgres, service_role;
