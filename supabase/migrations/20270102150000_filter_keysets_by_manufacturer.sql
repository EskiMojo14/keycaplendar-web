-- Explore can filter by manufacturer, and both Explore and Statistics can exclude
-- manufacturers, like materials. Sets without a known manufacturer are kept when
-- excluding.

DROP FUNCTION public.keyset_results(text, text, text, text, text, public.user_keyset_category, text[], text[], text[], boolean, boolean, text[], boolean, boolean, boolean, jsonb, text, text[], boolean, boolean, text, text);

CREATE FUNCTION public.keyset_results(p_group_by text DEFAULT 'none'::text, p_sort_by text DEFAULT 'name'::text, p_sort_dir text DEFAULT 'asc'::text, p_query text DEFAULT NULL::text, p_tab text DEFAULT 'archive'::text, p_category user_keyset_category DEFAULT NULL::user_keyset_category, p_profiles text[] DEFAULT NULL::text[], p_vendors text[] DEFAULT NULL::text[], p_regions text[] DEFAULT NULL::text[], p_shipped boolean DEFAULT NULL::boolean, p_cherry boolean DEFAULT NULL::boolean, p_designers text[] DEFAULT NULL::text[], p_exclude_designers boolean DEFAULT false, p_exclude_regions boolean DEFAULT false, p_exclude_vendors boolean DEFAULT false, p_colours jsonb DEFAULT NULL::jsonb, p_colour_match text DEFAULT 'some'::text, p_materials text[] DEFAULT NULL::text[], p_exclude_profiles boolean DEFAULT false, p_exclude_materials boolean DEFAULT false, p_collection text DEFAULT NULL::text, p_share_token text DEFAULT NULL::text, p_manufacturers text[] DEFAULT NULL::text[], p_exclude_manufacturers boolean DEFAULT false)
 RETURNS SETOF keyset_result_entries
 LANGUAGE plpgsql
 STABLE
 SET search_path TO ''
AS $function$
DECLARE
  membership_ids text[] := '{}';
  collection_ids text[] := '{}';
BEGIN
  IF p_group_by IS NULL OR p_group_by NOT IN ('none', 'profile', 'designer', 'vendor', 'gb_launch', 'ic_date', 'created_at', 'updated_at')
    OR p_sort_by IS NULL OR p_sort_by NOT IN ('name', 'designer', 'vendor', 'gb_launch', 'gb_end', 'ic_date', 'created_at', 'updated_at', 'relevance')
    OR p_sort_dir IS NULL OR p_sort_dir NOT IN ('asc', 'desc')
    OR p_tab IS NULL OR p_tab NOT IN ('calendar', 'live', 'ic', 'previous', 'timeline', 'archive')
    OR p_colour_match IS NULL OR p_colour_match NOT IN ('some', 'every', 'exclude')
    OR (p_sort_by = 'relevance' AND p_query IS NULL)
    OR (p_colours IS NOT NULL AND jsonb_typeof(p_colours) <> 'array')
    OR (p_collection IS NOT NULL AND p_share_token IS NOT NULL)
  THEN
    RAISE EXCEPTION 'Invalid keyset result selection' USING ERRCODE = '22023';
  END IF;
  IF (p_category IS NOT NULL OR p_collection IS NOT NULL) AND (SELECT auth.uid()) IS NULL THEN
    RAISE EXCEPTION 'Authentication is required to load saved sets' USING ERRCODE = '42501';
  END IF;
  IF (SELECT auth.uid()) IS NOT NULL THEN
    SELECT coalesce(array_agg(saved.keyset_id), '{}'::text[])
    INTO membership_ids
    FROM public.user_keysets AS saved
    WHERE saved.user_id = (SELECT auth.uid())
      AND saved.category = coalesce(p_category, 'hidden'::public.user_keyset_category);
  END IF;

  IF p_collection IS NOT NULL THEN
    -- Row-level security leaves other people's collections empty.
    SELECT coalesce(array_agg(item.keyset_id), '{}'::text[])
    INTO collection_ids
    FROM public.collections AS collection
    JOIN public.collection_keysets AS item ON item.collection_id = collection.id
    WHERE collection.short_id = p_collection;
  ELSIF p_share_token IS NOT NULL THEN
    SELECT shared.keyset_ids
    INTO collection_ids
    FROM public.shared_collection(p_share_token) AS shared;
  END IF;

  RETURN QUERY
  WITH matches AS MATERIALIZED (
    SELECT search.id, search.ordinality
    FROM public.search_keysets(p_query) WITH ORDINALITY AS search
    WHERE p_query IS NOT NULL
  )
  SELECT
    entries.id,
    entries.created_at,
    entries.profile,
    entries.colorway,
    entries.ic_date,
    entries.gb_launch,
    entries.gb_end,
    entries.status_override,
    entries.thumbnail,
    entries.manufacturer,
    entries.details,
    entries.notes,
    entries.shipped,
    entries.revision,
    entries.eta,
    entries.eta_precision,
    entries.ship_date,
    entries.ship_date_precision,
    entries.original_eta,
    entries.original_eta_precision,
    entries.status,
    entries.seed_color,
    entries.supplemental_images,
    entries.gb_launch_precision,
    entries.updated_at,
    entries.short_id,
    entries.material,
    entries.sort_designer,
    entries.group_by,
    entries.group_value,
    entries.group_sort,
    entries.vendors,
    entries.sort_vendor,
    count(*) OVER (PARTITION BY entries.group_value) AS group_count,
    entries.sculpt,
    entries.non_default_material,
    entries.square_thumbnail
  FROM public.keyset_result_entries AS entries
  LEFT JOIN matches ON matches.id = entries.id
  CROSS JOIN LATERAL (
    SELECT
      (entries.gb_launch
        + CASE entries.gb_launch_precision
            WHEN 'day'::public.date_precision THEN '1 day'::interval
            WHEN 'month'::public.date_precision THEN '1 month'::interval
            WHEN 'quarter'::public.date_precision THEN '3 months'::interval
            WHEN 'year'::public.date_precision THEN '1 year'::interval
          END
        - '1 day'::interval
      )::date AS last_day,
      CASE
        WHEN entries.gb_launch_precision = 'day'::public.date_precision THEN 'month'::public.date_precision
        ELSE entries.gb_launch_precision
      END AS group_precision
  ) AS launch
  CROSS JOIN LATERAL (
    SELECT date_trunc(launch.group_precision::text, entries.gb_launch)::date AS first_day
  ) AS launch_group_start
  CROSS JOIN LATERAL (
    SELECT
      launch_group_start.first_day,
      (launch_group_start.first_day
        + CASE launch.group_precision
            WHEN 'month'::public.date_precision THEN '1 month'::interval
            WHEN 'quarter'::public.date_precision THEN '3 months'::interval
            WHEN 'year'::public.date_precision THEN '1 year'::interval
          END
        - '1 day'::interval
      )::date AS last_day
  ) AS launch_group
  WHERE entries.group_by = p_group_by
    AND (
      p_profiles IS NULL
      OR (
        coalesce(p_exclude_profiles, false)
        AND cardinality(p_profiles) > 0
        AND coalesce(entries.profile <> ALL(p_profiles), true)
      )
      OR (
        NOT coalesce(p_exclude_profiles, false)
        AND entries.profile = ANY(p_profiles)
      )
    )
    AND (
      p_materials IS NULL
      OR (
        coalesce(p_exclude_materials, false)
        AND cardinality(p_materials) > 0
        AND coalesce(entries.material <> ALL(p_materials), true)
      )
      OR (
        NOT coalesce(p_exclude_materials, false)
        AND entries.material = ANY(p_materials)
      )
    )
    AND (
      p_manufacturers IS NULL
      OR (
        coalesce(p_exclude_manufacturers, false)
        AND cardinality(p_manufacturers) > 0
        AND coalesce(entries.manufacturer <> ALL(p_manufacturers), true)
      )
      OR (
        NOT coalesce(p_exclude_manufacturers, false)
        AND entries.manufacturer = ANY(p_manufacturers)
      )
    )
    AND (p_cherry IS NULL OR p_cherry = EXISTS (
      SELECT 1 FROM public.profiles AS profile
      WHERE profile.name = entries.profile AND profile.cherry
    ))
    AND (p_shipped IS NULL OR coalesce(entries.shipped, false) = p_shipped)
    AND (
      p_colours IS NULL OR p_colours = '[]'::jsonb
      OR (
        SELECT CASE p_colour_match
          WHEN 'every' THEN count(DISTINCT selected.colour) = (
            SELECT count(DISTINCT requested.colour)
            FROM jsonb_array_elements(p_colours) AS requested(colour)
          )
          WHEN 'exclude' THEN count(*) = 0
          ELSE count(*) > 0
        END
        FROM jsonb_array_elements(p_colours) AS selected(colour)
        JOIN public.keyset_colors AS colour
          ON colour.keyset_id = entries.id
          AND selected.colour = jsonb_build_array(colour.system_name, colour.color_code)
      )
    )
    AND (
      p_designers IS NULL
      OR (
        p_exclude_designers
        AND cardinality(p_designers) > 0
        AND CASE
          WHEN p_group_by = 'designer' THEN NOT coalesce(entries.group_value = ANY(p_designers), false)
          ELSE NOT EXISTS (
            SELECT 1
            FROM public.designs AS design
            WHERE design.keyset_id = entries.id
              AND design.designer_name = ANY(p_designers)
          )
        END
      )
      OR (
        NOT p_exclude_designers
        AND EXISTS (
          SELECT 1
          FROM public.designs AS design
          WHERE design.keyset_id = entries.id
            AND design.designer_name = ANY(p_designers)
            AND (p_group_by <> 'designer' OR design.designer_name = entries.group_value)
        )
      )
    )
    AND (
      (p_vendors IS NULL AND p_regions IS NULL)
      OR EXISTS (
        SELECT 1
        FROM public.listings AS listing
        WHERE listing.keyset_id = entries.id
          AND (
            p_vendors IS NULL
            OR (
              p_exclude_vendors
              AND cardinality(p_vendors) > 0
              AND coalesce(listing.vendor_name <> ALL(p_vendors), true)
            )
            OR (
              NOT p_exclude_vendors
              AND listing.vendor_name = ANY(p_vendors)
            )
          )
          AND (
            p_regions IS NULL
            OR (
              p_exclude_regions
              AND cardinality(p_regions) > 0
              AND NOT EXISTS (
                SELECT 1 FROM public.listing_regions AS listed
                WHERE listed.listing_id = listing.listing_id AND listed.region_name = ANY(p_regions)
              )
            )
            OR (
              NOT p_exclude_regions
              AND EXISTS (
                SELECT 1 FROM public.listing_regions AS listed
                WHERE listed.listing_id = listing.listing_id AND listed.region_name = ANY(p_regions)
              )
            )
          )
          AND (p_group_by <> 'vendor' OR listing.vendor_name = entries.group_value)
      )
    )
    AND (p_query IS NULL OR matches.id IS NOT NULL)
    AND CASE p_tab
      WHEN 'calendar' THEN entries.status IN ('ongoing', 'future')
      WHEN 'live' THEN entries.status = 'ongoing'
      WHEN 'ic' THEN entries.gb_launch IS NULL AND entries.status NOT IN ('closed', 'canceled')
      WHEN 'previous' THEN entries.status IN ('closed', 'canceled')
      WHEN 'timeline' THEN entries.gb_launch IS NOT NULL
      ELSE true
    END
    AND CASE
      WHEN p_collection IS NOT NULL OR p_share_token IS NOT NULL THEN entries.id = ANY(collection_ids)
      WHEN p_category IS NOT NULL THEN entries.id = ANY(membership_ids)
      ELSE NOT (entries.id = ANY(membership_ids))
    END
  ORDER BY
    CASE WHEN p_group_by = 'gb_launch' AND p_sort_dir = 'asc' THEN launch_group.last_day END ASC NULLS LAST,
    CASE WHEN p_group_by = 'gb_launch' AND p_sort_dir = 'desc' THEN launch_group.first_day END DESC NULLS LAST,
    CASE WHEN p_group_by = 'gb_launch' AND entries.gb_launch IS NOT NULL THEN launch.group_precision END,
    CASE WHEN p_sort_dir = 'asc' THEN entries.group_sort END ASC NULLS LAST,
    CASE WHEN p_sort_dir = 'desc' THEN entries.group_sort END DESC NULLS LAST,
    CASE WHEN p_sort_dir = 'asc' THEN entries.group_value END ASC NULLS LAST,
    CASE WHEN p_sort_dir = 'desc' THEN entries.group_value END DESC NULLS LAST,
    CASE WHEN p_sort_by = 'relevance' THEN matches.ordinality END,
    CASE WHEN p_sort_by = 'name' AND p_sort_dir = 'asc' THEN entries.profile END ASC,
    CASE WHEN p_sort_by = 'name' AND p_sort_dir = 'desc' THEN entries.profile END DESC,
    CASE WHEN p_sort_by = 'name' AND p_sort_dir = 'asc' THEN entries.colorway END ASC,
    CASE WHEN p_sort_by = 'name' AND p_sort_dir = 'desc' THEN entries.colorway END DESC,
    CASE WHEN p_sort_by = 'designer' AND p_sort_dir = 'asc' THEN entries.sort_designer END ASC NULLS LAST,
    CASE WHEN p_sort_by = 'designer' AND p_sort_dir = 'desc' THEN entries.sort_designer END DESC NULLS LAST,
    CASE WHEN p_sort_by = 'designer' THEN entries.profile END,
    CASE WHEN p_sort_by = 'designer' THEN entries.colorway END,
    CASE WHEN p_sort_by = 'vendor' AND p_sort_dir = 'asc' THEN entries.sort_vendor END ASC NULLS LAST,
    CASE WHEN p_sort_by = 'vendor' AND p_sort_dir = 'desc' THEN entries.sort_vendor END DESC NULLS LAST,
    CASE WHEN p_sort_by = 'vendor' THEN entries.profile END,
    CASE WHEN p_sort_by = 'vendor' THEN entries.colorway END,
    CASE WHEN p_sort_by = 'gb_launch' AND p_sort_dir = 'asc' THEN launch.last_day END ASC NULLS LAST,
    CASE WHEN p_sort_by = 'gb_launch' AND p_sort_dir = 'desc' THEN entries.gb_launch END DESC NULLS LAST,
    CASE WHEN p_sort_by = 'gb_launch' AND entries.gb_launch IS NOT NULL THEN entries.gb_launch_precision END,
    CASE WHEN p_sort_by = 'gb_end' AND p_sort_dir = 'asc' THEN entries.gb_end END ASC NULLS LAST,
    CASE WHEN p_sort_by = 'gb_end' AND p_sort_dir = 'desc' THEN entries.gb_end END DESC NULLS LAST,
    CASE WHEN p_sort_by = 'ic_date' AND p_sort_dir = 'asc' THEN entries.ic_date END ASC NULLS LAST,
    CASE WHEN p_sort_by = 'ic_date' AND p_sort_dir = 'desc' THEN entries.ic_date END DESC NULLS LAST,
    CASE WHEN p_sort_by = 'created_at' AND p_sort_dir = 'asc' THEN entries.created_at END ASC,
    CASE WHEN p_sort_by = 'created_at' AND p_sort_dir = 'desc' THEN entries.created_at END DESC,
    CASE WHEN p_sort_by = 'updated_at' AND p_sort_dir = 'asc' THEN entries.updated_at END ASC,
    CASE WHEN p_sort_by = 'updated_at' AND p_sort_dir = 'desc' THEN entries.updated_at END DESC,
    entries.id;
END;
$function$;

REVOKE ALL ON FUNCTION public.keyset_results(text, text, text, text, text, public.user_keyset_category, text[], text[], text[], boolean, boolean, text[], boolean, boolean, boolean, jsonb, text, text[], boolean, boolean, text, text, text[], boolean) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.keyset_results(text, text, text, text, text, public.user_keyset_category, text[], text[], text[], boolean, boolean, text[], boolean, boolean, boolean, jsonb, text, text[], boolean, boolean, text, text, text[], boolean) TO anon, authenticated, service_role;

DROP FUNCTION public.statistics_keysets(text, date, date, text[], boolean, boolean, text[], boolean, text[], text[], boolean, text[], boolean, text[], boolean, boolean);

CREATE FUNCTION public.statistics_keysets(p_anchor text DEFAULT 'launch'::text, p_from date DEFAULT NULL::date, p_to date DEFAULT NULL::date, p_profiles text[] DEFAULT NULL::text[], p_exclude_profiles boolean DEFAULT false, p_cherry boolean DEFAULT NULL::boolean, p_materials text[] DEFAULT NULL::text[], p_exclude_materials boolean DEFAULT false, p_manufacturers text[] DEFAULT NULL::text[], p_exclude_manufacturers boolean DEFAULT false, p_vendors text[] DEFAULT NULL::text[], p_exclude_vendors boolean DEFAULT false, p_regions text[] DEFAULT NULL::text[], p_exclude_regions boolean DEFAULT false, p_designers text[] DEFAULT NULL::text[], p_exclude_designers boolean DEFAULT false, p_shipped boolean DEFAULT NULL::boolean)
 RETURNS SETOF keysets_with_status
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
    AND (
      p_profiles IS NULL
      OR (
        coalesce(p_exclude_profiles, false)
        AND cardinality(p_profiles) > 0
        AND coalesce(keyset.profile <> ALL(p_profiles), true)
      )
      OR (
        NOT coalesce(p_exclude_profiles, false)
        AND keyset.profile = ANY(p_profiles)
      )
    )
    AND (
      p_materials IS NULL
      OR (
        coalesce(p_exclude_materials, false)
        AND cardinality(p_materials) > 0
        AND coalesce(keyset.material <> ALL(p_materials), true)
      )
      OR (
        NOT coalesce(p_exclude_materials, false)
        AND keyset.material = ANY(p_materials)
      )
    )
    AND (
      p_manufacturers IS NULL
      OR (
        coalesce(p_exclude_manufacturers, false)
        AND cardinality(p_manufacturers) > 0
        AND coalesce(keyset.manufacturer <> ALL(p_manufacturers), true)
      )
      OR (
        NOT coalesce(p_exclude_manufacturers, false)
        AND keyset.manufacturer = ANY(p_manufacturers)
      )
    )
    AND (p_cherry IS NULL OR p_cherry = EXISTS (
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
              AND NOT EXISTS (
                SELECT 1 FROM public.listing_regions AS listed
                WHERE listed.listing_id = listing.listing_id AND listed.region_name = ANY(p_regions)
              )
            )
            OR (
              NOT coalesce(p_exclude_regions, false)
              AND EXISTS (
                SELECT 1 FROM public.listing_regions AS listed
                WHERE listed.listing_id = listing.listing_id AND listed.region_name = ANY(p_regions)
              )
            )
          )
      )
    );
END;
$function$;

REVOKE ALL ON FUNCTION public.statistics_keysets(text, date, date, text[], boolean, boolean, text[], boolean, text[], boolean, text[], boolean, text[], boolean, text[], boolean, boolean) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.statistics_keysets(text, date, date, text[], boolean, boolean, text[], boolean, text[], boolean, text[], boolean, text[], boolean, text[], boolean, boolean) TO anon, authenticated, service_role;

DROP FUNCTION public.statistics_status(text, integer, date, date, text[], boolean, boolean, text[], boolean, text[], text[], boolean, text[], boolean, text[], boolean, boolean);

CREATE FUNCTION public.statistics_status(p_group_by text DEFAULT 'none'::text, p_limit integer DEFAULT NULL::integer, p_from date DEFAULT NULL::date, p_to date DEFAULT NULL::date, p_profiles text[] DEFAULT NULL::text[], p_exclude_profiles boolean DEFAULT false, p_cherry boolean DEFAULT NULL::boolean, p_materials text[] DEFAULT NULL::text[], p_exclude_materials boolean DEFAULT false, p_manufacturers text[] DEFAULT NULL::text[], p_exclude_manufacturers boolean DEFAULT false, p_vendors text[] DEFAULT NULL::text[], p_exclude_vendors boolean DEFAULT false, p_regions text[] DEFAULT NULL::text[], p_exclude_regions boolean DEFAULT false, p_designers text[] DEFAULT NULL::text[], p_exclude_designers boolean DEFAULT false, p_shipped boolean DEFAULT NULL::boolean)
 RETURNS TABLE(group_value text, status keyset_status, keysets integer, group_keysets integer)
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
      p_exclude_profiles => p_exclude_profiles,
      p_cherry => p_cherry,
      p_materials => p_materials,
      p_exclude_materials => p_exclude_materials,
      p_manufacturers => p_manufacturers,
      p_exclude_manufacturers => p_exclude_manufacturers,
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

REVOKE ALL ON FUNCTION public.statistics_status(text, integer, date, date, text[], boolean, boolean, text[], boolean, text[], boolean, text[], boolean, text[], boolean, text[], boolean, boolean) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.statistics_status(text, integer, date, date, text[], boolean, boolean, text[], boolean, text[], boolean, text[], boolean, text[], boolean, text[], boolean, boolean) TO anon, authenticated, service_role;

DROP FUNCTION public.statistics_timeline(text, text, integer, date, date, text[], boolean, boolean, text[], boolean, text[], text[], boolean, text[], boolean, text[], boolean, boolean);

CREATE FUNCTION public.statistics_timeline(p_category text, p_group_by text DEFAULT 'none'::text, p_limit integer DEFAULT NULL::integer, p_from date DEFAULT NULL::date, p_to date DEFAULT NULL::date, p_profiles text[] DEFAULT NULL::text[], p_exclude_profiles boolean DEFAULT false, p_cherry boolean DEFAULT NULL::boolean, p_materials text[] DEFAULT NULL::text[], p_exclude_materials boolean DEFAULT false, p_manufacturers text[] DEFAULT NULL::text[], p_exclude_manufacturers boolean DEFAULT false, p_vendors text[] DEFAULT NULL::text[], p_exclude_vendors boolean DEFAULT false, p_regions text[] DEFAULT NULL::text[], p_exclude_regions boolean DEFAULT false, p_designers text[] DEFAULT NULL::text[], p_exclude_designers boolean DEFAULT false, p_shipped boolean DEFAULT NULL::boolean)
 RETURNS TABLE(month date, group_value text, keysets integer)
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
      p_exclude_profiles => p_exclude_profiles,
      p_cherry => p_cherry,
      p_materials => p_materials,
      p_exclude_materials => p_exclude_materials,
      p_manufacturers => p_manufacturers,
      p_exclude_manufacturers => p_exclude_manufacturers,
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
  ranked AS (
    SELECT
      grouped.group_value,
      row_number() OVER (ORDER BY count(grouped.month) DESC, grouped.group_value) AS rank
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

REVOKE ALL ON FUNCTION public.statistics_timeline(text, text, integer, date, date, text[], boolean, boolean, text[], boolean, text[], boolean, text[], boolean, text[], boolean, text[], boolean, boolean) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.statistics_timeline(text, text, integer, date, date, text[], boolean, boolean, text[], boolean, text[], boolean, text[], boolean, text[], boolean, text[], boolean, boolean) TO anon, authenticated, service_role;

DROP FUNCTION public.statistics_durations(text, text, date, date, text[], boolean, boolean, text[], boolean, text[], text[], boolean, text[], boolean, text[], boolean, boolean);

CREATE FUNCTION public.statistics_durations(p_measure text, p_group_by text DEFAULT 'none'::text, p_from date DEFAULT NULL::date, p_to date DEFAULT NULL::date, p_profiles text[] DEFAULT NULL::text[], p_exclude_profiles boolean DEFAULT false, p_cherry boolean DEFAULT NULL::boolean, p_materials text[] DEFAULT NULL::text[], p_exclude_materials boolean DEFAULT false, p_manufacturers text[] DEFAULT NULL::text[], p_exclude_manufacturers boolean DEFAULT false, p_vendors text[] DEFAULT NULL::text[], p_exclude_vendors boolean DEFAULT false, p_regions text[] DEFAULT NULL::text[], p_exclude_regions boolean DEFAULT false, p_designers text[] DEFAULT NULL::text[], p_exclude_designers boolean DEFAULT false, p_shipped boolean DEFAULT NULL::boolean)
 RETURNS TABLE(group_value text, durations integer[], unmeasured integer)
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
      p_exclude_manufacturers => p_exclude_manufacturers,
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

REVOKE ALL ON FUNCTION public.statistics_durations(text, text, date, date, text[], boolean, boolean, text[], boolean, text[], boolean, text[], boolean, text[], boolean, text[], boolean, boolean) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.statistics_durations(text, text, date, date, text[], boolean, boolean, text[], boolean, text[], boolean, text[], boolean, text[], boolean, text[], boolean, boolean) TO anon, authenticated, service_role;

DROP FUNCTION public.statistics_shipped(text, date, date, text[], boolean, boolean, text[], boolean, text[], text[], boolean, text[], boolean, text[], boolean, boolean);

CREATE FUNCTION public.statistics_shipped(p_group_by text DEFAULT 'none'::text, p_from date DEFAULT NULL::date, p_to date DEFAULT NULL::date, p_profiles text[] DEFAULT NULL::text[], p_exclude_profiles boolean DEFAULT false, p_cherry boolean DEFAULT NULL::boolean, p_materials text[] DEFAULT NULL::text[], p_exclude_materials boolean DEFAULT false, p_manufacturers text[] DEFAULT NULL::text[], p_exclude_manufacturers boolean DEFAULT false, p_vendors text[] DEFAULT NULL::text[], p_exclude_vendors boolean DEFAULT false, p_regions text[] DEFAULT NULL::text[], p_exclude_regions boolean DEFAULT false, p_designers text[] DEFAULT NULL::text[], p_exclude_designers boolean DEFAULT false, p_shipped boolean DEFAULT NULL::boolean)
 RETURNS TABLE(month date, group_value text, shipped boolean, keysets integer)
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
      p_exclude_profiles => p_exclude_profiles,
      p_cherry => p_cherry,
      p_materials => p_materials,
      p_exclude_materials => p_exclude_materials,
      p_manufacturers => p_manufacturers,
      p_exclude_manufacturers => p_exclude_manufacturers,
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

REVOKE ALL ON FUNCTION public.statistics_shipped(text, date, date, text[], boolean, boolean, text[], boolean, text[], boolean, text[], boolean, text[], boolean, text[], boolean, boolean) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.statistics_shipped(text, date, date, text[], boolean, boolean, text[], boolean, text[], boolean, text[], boolean, text[], boolean, text[], boolean, boolean) TO anon, authenticated, service_role;

DROP FUNCTION public.statistics_regions(date, date, text[], boolean, boolean, text[], boolean, text[], text[], boolean, text[], boolean, text[], boolean, boolean);

CREATE FUNCTION public.statistics_regions(p_from date DEFAULT NULL::date, p_to date DEFAULT NULL::date, p_profiles text[] DEFAULT NULL::text[], p_exclude_profiles boolean DEFAULT false, p_cherry boolean DEFAULT NULL::boolean, p_materials text[] DEFAULT NULL::text[], p_exclude_materials boolean DEFAULT false, p_manufacturers text[] DEFAULT NULL::text[], p_exclude_manufacturers boolean DEFAULT false, p_vendors text[] DEFAULT NULL::text[], p_exclude_vendors boolean DEFAULT false, p_regions text[] DEFAULT NULL::text[], p_exclude_regions boolean DEFAULT false, p_designers text[] DEFAULT NULL::text[], p_exclude_designers boolean DEFAULT false, p_shipped boolean DEFAULT NULL::boolean)
 RETURNS TABLE(region text, keysets integer, vendors integer)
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
      p_exclude_profiles => p_exclude_profiles,
      p_cherry => p_cherry,
      p_materials => p_materials,
      p_exclude_materials => p_exclude_materials,
      p_manufacturers => p_manufacturers,
      p_exclude_manufacturers => p_exclude_manufacturers,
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
    SELECT listing.listing_id, listing.keyset_id, listing.vendor_name
    FROM selected
    JOIN public.listings AS listing ON listing.keyset_id = selected.id
    WHERE (
        p_vendors IS NULL
        OR (listing.vendor_name = ANY(p_vendors)) <> coalesce(p_exclude_vendors, false)
      )
      AND (
        p_regions IS NULL
        OR EXISTS (
          SELECT 1 FROM public.listing_regions AS listed
          WHERE listed.listing_id = listing.listing_id AND listed.region_name = ANY(p_regions)
        ) <> coalesce(p_exclude_regions, false)
      )
  ),
  -- Each matched listing's regions, keeping only the chosen regions, or
  -- leaving out the excluded ones, like designers in a designer breakdown.
  listed AS (
    SELECT matched.keyset_id, matched.vendor_name, listing_region.region_name AS region
    FROM matched
    JOIN public.listing_regions AS listing_region ON listing_region.listing_id = matched.listing_id
    WHERE p_regions IS NULL OR (listing_region.region_name = ANY(p_regions)) <> coalesce(p_exclude_regions, false)
  )
  SELECT listed.region, count(DISTINCT listed.keyset_id)::integer,
    count(DISTINCT listed.vendor_name)::integer
  FROM listed
  GROUP BY listed.region
  ORDER BY 2 DESC, 1;
$function$;

REVOKE ALL ON FUNCTION public.statistics_regions(date, date, text[], boolean, boolean, text[], boolean, text[], boolean, text[], boolean, text[], boolean, text[], boolean, boolean) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.statistics_regions(date, date, text[], boolean, boolean, text[], boolean, text[], boolean, text[], boolean, text[], boolean, text[], boolean, boolean) TO anon, authenticated, service_role;

DROP FUNCTION public.statistics_vendors(date, date, text[], boolean, boolean, text[], boolean, text[], text[], boolean, text[], boolean, text[], boolean, boolean);

CREATE FUNCTION public.statistics_vendors(p_from date DEFAULT NULL::date, p_to date DEFAULT NULL::date, p_profiles text[] DEFAULT NULL::text[], p_exclude_profiles boolean DEFAULT false, p_cherry boolean DEFAULT NULL::boolean, p_materials text[] DEFAULT NULL::text[], p_exclude_materials boolean DEFAULT false, p_manufacturers text[] DEFAULT NULL::text[], p_exclude_manufacturers boolean DEFAULT false, p_vendors text[] DEFAULT NULL::text[], p_exclude_vendors boolean DEFAULT false, p_regions text[] DEFAULT NULL::text[], p_exclude_regions boolean DEFAULT false, p_designers text[] DEFAULT NULL::text[], p_exclude_designers boolean DEFAULT false, p_shipped boolean DEFAULT NULL::boolean)
 RETURNS TABLE(vendor text, keysets integer, regions integer)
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
      p_exclude_profiles => p_exclude_profiles,
      p_cherry => p_cherry,
      p_materials => p_materials,
      p_exclude_materials => p_exclude_materials,
      p_manufacturers => p_manufacturers,
      p_exclude_manufacturers => p_exclude_manufacturers,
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
    SELECT listing.listing_id, listing.keyset_id, listing.vendor_name
    FROM selected
    JOIN public.listings AS listing ON listing.keyset_id = selected.id
    WHERE (
        p_vendors IS NULL
        OR (listing.vendor_name = ANY(p_vendors)) <> coalesce(p_exclude_vendors, false)
      )
      AND (
        p_regions IS NULL
        OR EXISTS (
          SELECT 1 FROM public.listing_regions AS listed
          WHERE listed.listing_id = listing.listing_id AND listed.region_name = ANY(p_regions)
        ) <> coalesce(p_exclude_regions, false)
      )
  ),
  -- Each matched listing's regions, keeping only the chosen regions, or
  -- leaving out the excluded ones, like designers in a designer breakdown.
  listed AS (
    SELECT matched.keyset_id, matched.vendor_name, listing_region.region_name AS region
    FROM matched
    JOIN public.listing_regions AS listing_region ON listing_region.listing_id = matched.listing_id
    WHERE p_regions IS NULL OR (listing_region.region_name = ANY(p_regions)) <> coalesce(p_exclude_regions, false)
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

REVOKE ALL ON FUNCTION public.statistics_vendors(date, date, text[], boolean, boolean, text[], boolean, text[], boolean, text[], boolean, text[], boolean, text[], boolean, boolean) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.statistics_vendors(date, date, text[], boolean, boolean, text[], boolean, text[], boolean, text[], boolean, text[], boolean, text[], boolean, boolean) TO anon, authenticated, service_role;
