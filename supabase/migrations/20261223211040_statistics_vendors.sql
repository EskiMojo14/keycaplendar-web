-- Adds a 'vendors' measure to statistics_durations: how many vendors list each
-- set. It counts every vendor of the set whatever the vendor and region filters,
-- since it describes the set, and keeps cancelled sets, which were still listed.
-- The other measures are unchanged; see 20261223200210_statistics_shipping.sql.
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

-- Sets and vendors per listing region, anchored on the GB launch, largest
-- first. A set or vendor counts once for each region it's listed in.
CREATE FUNCTION public.statistics_regions(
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
RETURNS TABLE (region text, keysets integer, vendors integer)
LANGUAGE sql
STABLE
SET search_path TO ''
AS $function$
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
  -- Listings of those sets that the vendor and region filters match, as in
  -- statistics_group_values.
  matched AS (
    SELECT listing.keyset_id, listing.vendor_name, listing.regions
    FROM selected
    JOIN public.listings AS listing ON listing.keyset_id = selected.id
    WHERE (
        p_vendors IS NULL
        OR (listing.vendor_name = ANY(p_vendors)) <> coalesce(p_exclude_vendors, false)
      )
      AND (
        p_regions IS NULL
        OR coalesce(listing.regions && p_regions, false) <> coalesce(p_exclude_regions, false)
      )
  ),
  -- Each matched listing's regions, keeping only the chosen regions, or
  -- leaving out the excluded ones, like designers in a designer breakdown.
  listed AS (
    SELECT matched.keyset_id, matched.vendor_name, region
    FROM matched
    CROSS JOIN LATERAL unnest(matched.regions) AS region
    WHERE p_regions IS NULL OR (region = ANY(p_regions)) <> coalesce(p_exclude_regions, false)
  )
  SELECT listed.region, count(DISTINCT listed.keyset_id)::integer,
    count(DISTINCT listed.vendor_name)::integer
  FROM listed
  GROUP BY listed.region
  ORDER BY 2 DESC, 1;
$function$;

REVOKE ALL ON FUNCTION public.statistics_regions(date, date, text[], boolean, text[], text[], text[], boolean, text[], boolean, text[], boolean, boolean) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.statistics_regions(date, date, text[], boolean, text[], text[], text[], boolean, text[], boolean, text[], boolean, boolean) TO anon, authenticated, postgres, service_role;

-- Sets and listing regions per vendor, anchored on the GB launch, most sets
-- first. A vendor's regions are those its matched listings name.
CREATE FUNCTION public.statistics_vendors(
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
RETURNS TABLE (vendor text, keysets integer, regions integer)
LANGUAGE sql
STABLE
SET search_path TO ''
AS $function$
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
  -- Listings of those sets that the vendor and region filters match, as in
  -- statistics_group_values.
  matched AS (
    SELECT listing.keyset_id, listing.vendor_name, listing.regions
    FROM selected
    JOIN public.listings AS listing ON listing.keyset_id = selected.id
    WHERE (
        p_vendors IS NULL
        OR (listing.vendor_name = ANY(p_vendors)) <> coalesce(p_exclude_vendors, false)
      )
      AND (
        p_regions IS NULL
        OR coalesce(listing.regions && p_regions, false) <> coalesce(p_exclude_regions, false)
      )
  ),
  -- Each matched listing's regions, keeping only the chosen regions, or
  -- leaving out the excluded ones, like designers in a designer breakdown.
  listed AS (
    SELECT matched.keyset_id, matched.vendor_name, region
    FROM matched
    CROSS JOIN LATERAL unnest(matched.regions) AS region
    WHERE p_regions IS NULL OR (region = ANY(p_regions)) <> coalesce(p_exclude_regions, false)
  )
  SELECT matched.vendor_name, count(DISTINCT matched.keyset_id)::integer,
    coalesce(regions.regions, 0)
  FROM matched
  LEFT JOIN (
    SELECT listed.vendor_name, count(DISTINCT listed.region)::integer AS regions
    FROM listed
    GROUP BY listed.vendor_name
  ) AS regions ON regions.vendor_name = matched.vendor_name
  GROUP BY matched.vendor_name, regions.regions
  ORDER BY 2 DESC, 1;
$function$;

REVOKE ALL ON FUNCTION public.statistics_vendors(date, date, text[], boolean, text[], text[], text[], boolean, text[], boolean, text[], boolean, boolean) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.statistics_vendors(date, date, text[], boolean, text[], text[], text[], boolean, text[], boolean, text[], boolean, boolean) TO anon, authenticated, postgres, service_role;
