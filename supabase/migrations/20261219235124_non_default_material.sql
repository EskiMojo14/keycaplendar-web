-- Cards and lists show a keyset's material beside its name when it differs
-- from its profile's default, so expose the keyset's own material in that case.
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
  k.sales_graph_third_party,
  CASE
    WHEN k.material IS DISTINCT FROM p.default_material THEN k.material
  END AS non_default_material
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

CREATE OR REPLACE VIEW public.keyset_result_entries
WITH (security_invoker = true)
AS
SELECT keysets.id,
    keysets.created_at,
    keysets.profile,
    keysets.colorway,
    keysets.ic_date,
    keysets.gb_launch,
    keysets.gb_end,
    keysets.status_override,
    keysets.thumbnail,
    keysets.manufacturer,
    keysets.details,
    keysets.sales_graph,
    keysets.notes,
    keysets.shipped,
    keysets.revision,
    keysets.eta,
    keysets.eta_precision,
    keysets.ship_date,
    keysets.ship_date_precision,
    keysets.original_eta,
    keysets.original_eta_precision,
    keysets.status,
    keysets.seed_color,
    keysets.supplemental_images,
    keysets.gb_launch_precision,
    keysets.updated_at,
    keysets.short_id,
    keysets.material,
    sort_designer(keysets.*) AS sort_designer,
    occurrence.group_by,
    occurrence.group_value,
    lower(occurrence.group_value) AS group_sort,
    vendors.names AS vendors,
    vendors.sort_vendor,
    NULL::bigint AS group_count,
    keysets.sculpt,
    keysets.non_default_material
   FROM ((keysets_with_status keysets
     CROSS JOIN LATERAL ( SELECT COALESCE(array_agg(DISTINCT listings.vendor_name ORDER BY listings.vendor_name), '{}'::text[]) AS names,
            min(lower(listings.vendor_name)) AS sort_vendor
           FROM listings
          WHERE (listings.keyset_id = keysets.id)) vendors)
     CROSS JOIN LATERAL ( VALUES ('none'::text,NULL::text), ('profile'::text,keysets.profile), ('gb_launch'::text,((((date_trunc(
                CASE
                    WHEN (keysets.gb_launch_precision = ANY (ARRAY['year'::date_precision, 'quarter'::date_precision])) THEN (keysets.gb_launch_precision)::text
                    ELSE 'month'::text
                END, (keysets.gb_launch)::timestamp without time zone))::date)::text || '/'::text) ||
                CASE
                    WHEN (keysets.gb_launch_precision = ANY (ARRAY['year'::date_precision, 'quarter'::date_precision])) THEN (keysets.gb_launch_precision)::text
                    ELSE 'month'::text
                END)), ('ic_date'::text,((date_trunc('month'::text, (keysets.ic_date)::timestamp without time zone))::date)::text)
        UNION ALL
         SELECT 'designer'::text AS text,
            designs.designer_name
           FROM designs
          WHERE (designs.keyset_id = keysets.id)
        UNION ALL
         SELECT 'vendor'::text AS text,
            vendor_name.vendor_name
           FROM unnest(vendors.names) vendor_name(vendor_name)
        UNION ALL
         SELECT 'vendor'::text AS text,
            NULL::text AS text
          WHERE (cardinality(vendors.names) = 0)) occurrence(group_by, group_value));

CREATE OR REPLACE FUNCTION public.keyset_results(p_group_by text DEFAULT 'none'::text, p_sort_by text DEFAULT 'name'::text, p_sort_dir text DEFAULT 'asc'::text, p_query text DEFAULT NULL::text, p_tab text DEFAULT 'archive'::text, p_category user_keyset_category DEFAULT NULL::user_keyset_category, p_profiles text[] DEFAULT NULL::text[], p_vendors text[] DEFAULT NULL::text[], p_regions text[] DEFAULT NULL::text[], p_shipped boolean DEFAULT NULL::boolean, p_cherry boolean DEFAULT false, p_saved_categories user_keyset_category[] DEFAULT NULL::user_keyset_category[], p_designers text[] DEFAULT NULL::text[], p_exclude_designers boolean DEFAULT false, p_exclude_regions boolean DEFAULT false, p_exclude_vendors boolean DEFAULT false, p_colours jsonb DEFAULT NULL::jsonb, p_every_colour boolean DEFAULT false)
 RETURNS SETOF keyset_result_entries
 LANGUAGE plpgsql
 STABLE
 SET search_path TO ''
AS $function$
DECLARE
  membership_ids text[] := '{}';
  filtered_ids text[] := '{}';
BEGIN
  IF p_group_by IS NULL OR p_group_by NOT IN ('none', 'profile', 'designer', 'vendor', 'gb_launch', 'ic_date')
    OR p_sort_by IS NULL OR p_sort_by NOT IN ('name', 'designer', 'vendor', 'gb_launch', 'ic_date', 'relevance')
    OR p_sort_dir IS NULL OR p_sort_dir NOT IN ('asc', 'desc')
    OR p_tab IS NULL OR p_tab NOT IN ('calendar', 'live', 'ic', 'previous', 'timeline', 'archive')
    OR (p_sort_by = 'relevance' AND p_query IS NULL)
    OR (p_saved_categories IS NOT NULL AND NOT (p_saved_categories <@ ARRAY['favorites', 'bought']::public.user_keyset_category[]))
    OR (p_colours IS NOT NULL AND jsonb_typeof(p_colours) <> 'array')
  THEN
    RAISE EXCEPTION 'Invalid keyset result selection' USING ERRCODE = '22023';
  END IF;
  IF (p_category IS NOT NULL OR p_saved_categories IS NOT NULL) AND (SELECT auth.uid()) IS NULL THEN
    RAISE EXCEPTION 'Authentication is required to load saved sets' USING ERRCODE = '42501';
  END IF;
  IF (SELECT auth.uid()) IS NOT NULL THEN
    SELECT
      coalesce(array_agg(saved.keyset_id) FILTER (WHERE saved.category = coalesce(p_category, 'hidden'::public.user_keyset_category)), '{}'::text[]),
      coalesce(array_agg(saved.keyset_id) FILTER (WHERE saved.category = ANY(p_saved_categories)), '{}'::text[])
    INTO membership_ids, filtered_ids
    FROM public.user_keysets AS saved
    WHERE saved.user_id = (SELECT auth.uid())
      AND (saved.category = coalesce(p_category, 'hidden'::public.user_keyset_category)
        OR saved.category = ANY(p_saved_categories));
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
    entries.sales_graph,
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
    entries.non_default_material
  FROM public.keyset_result_entries AS entries
  LEFT JOIN matches ON matches.id = entries.id
  WHERE entries.group_by = p_group_by
    AND (p_profiles IS NULL OR entries.profile = ANY(p_profiles))
    AND (NOT coalesce(p_cherry, false) OR EXISTS (
      SELECT 1 FROM public.profiles AS profile
      WHERE profile.name = entries.profile AND profile.cherry
    ))
    AND (p_shipped IS NULL OR coalesce(entries.shipped, false) = p_shipped)
    AND (p_saved_categories IS NULL OR entries.id = ANY(filtered_ids))
    AND (
      p_colours IS NULL OR p_colours = '[]'::jsonb
      OR (
        SELECT CASE WHEN p_every_colour
          THEN count(DISTINCT selected.colour) = (
            SELECT count(DISTINCT requested.colour)
            FROM jsonb_array_elements(p_colours) AS requested(colour)
          )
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
              AND NOT coalesce(listing.regions && p_regions, false)
            )
            OR (
              NOT p_exclude_regions
              AND coalesce(listing.regions && p_regions, false)
            )
          )
          AND (p_group_by <> 'vendor' OR listing.vendor_name = entries.group_value)
      )
    )
    AND (p_query IS NULL OR matches.id IS NOT NULL)
    AND CASE p_tab
      WHEN 'calendar' THEN entries.status IN ('ongoing', 'future')
      WHEN 'live' THEN entries.status = 'ongoing'
      WHEN 'ic' THEN entries.gb_launch IS NULL AND entries.status <> 'canceled'
      WHEN 'previous' THEN entries.status IN ('closed', 'canceled')
      WHEN 'timeline' THEN entries.gb_launch IS NOT NULL
      ELSE true
    END
    AND CASE WHEN p_category IS NOT NULL
      THEN entries.id = ANY(membership_ids)
      ELSE NOT (entries.id = ANY(membership_ids))
    END
  ORDER BY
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
    CASE WHEN p_sort_by = 'gb_launch' AND p_sort_dir = 'asc' THEN entries.gb_launch END ASC NULLS LAST,
    CASE WHEN p_sort_by = 'gb_launch' AND p_sort_dir = 'desc' THEN entries.gb_launch END DESC NULLS LAST,
    CASE WHEN p_sort_by = 'ic_date' AND p_sort_dir = 'asc' THEN entries.ic_date END ASC NULLS LAST,
    CASE WHEN p_sort_by = 'ic_date' AND p_sort_dir = 'desc' THEN entries.ic_date END DESC NULLS LAST,
    entries.id;
END;
$function$;
