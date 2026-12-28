-- Listing regions become reference data, so a listing can only name a known
-- region, rather than a misspelling or spacing variant of one.
BEGIN;

CREATE TABLE public.regions (
  name text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT regions_pkey PRIMARY KEY (name),
  CONSTRAINT regions_name_check
    CHECK (name <> '' AND name = btrim(regexp_replace(name, '\s+', ' ', 'g')))
);

CREATE UNIQUE INDEX regions_name_case_idx ON public.regions (lower(name));

-- The regions the legacy catalogue uses, which its import only matches.
INSERT INTO public.regions (name)
VALUES
  ('America'),
  ('Asia'),
  ('Australia'),
  ('Belarus'),
  ('Canada'),
  ('China'),
  ('Commonwealth of Independent States'),
  ('Denmark'),
  ('Europe'),
  ('France'),
  ('Germany'),
  ('Global'),
  ('Hong Kong'),
  ('India'),
  ('Indonesia'),
  ('Italy'),
  ('Japan'),
  ('Latin America'),
  ('Malaysia'),
  ('Mexico'),
  ('Middle East'),
  ('New Zealand'),
  ('Nordics'),
  ('North Africa'),
  ('Norway'),
  ('Oceania'),
  ('Philippines'),
  ('Russia'),
  ('Singapore'),
  ('South America'),
  ('South East Asia'),
  ('South Korea'),
  ('Spain'),
  ('Sweden'),
  ('Taiwan'),
  ('Thailand'),
  ('Türkiye'),
  ('Ukraine'),
  ('United Kingdom'),
  ('Vietnam');

CREATE TABLE public.listing_regions (
  listing_id bigint NOT NULL
    REFERENCES public.listings (listing_id) ON UPDATE CASCADE ON DELETE CASCADE,
  region_name text NOT NULL
    REFERENCES public.regions (name) ON UPDATE CASCADE,
  CONSTRAINT listing_regions_pkey PRIMARY KEY (listing_id, region_name)
);

CREATE INDEX listing_regions_region_name_idx ON public.listing_regions (region_name);

-- Stored regions with their spacing and known misspellings corrected.
CREATE TEMP TABLE stored_regions ON COMMIT DROP AS
SELECT listing_id, CASE lower(name)
    WHEN 'new zeland' THEN 'New Zealand'
    WHEN 'turkey' THEN 'Türkiye'
    WHEN 'turkiye' THEN 'Türkiye'
    ELSE name
  END AS name
FROM public.listings
CROSS JOIN LATERAL unnest(regions) AS stored
CROSS JOIN LATERAL btrim(regexp_replace(stored, '\s+', ' ', 'g')) AS name
WHERE name <> '';

-- Keep any other region a listing names, for an editor to correct.
INSERT INTO public.regions (name)
SELECT DISTINCT ON (lower(name)) name FROM stored_regions ORDER BY lower(name), name
ON CONFLICT DO NOTHING;

INSERT INTO public.listing_regions (listing_id, region_name)
SELECT DISTINCT stored.listing_id, region.name
FROM stored_regions AS stored
JOIN public.regions AS region ON lower(region.name) = lower(stored.name);

ALTER TABLE public.regions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.listing_regions ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.regions FROM anon, authenticated;
GRANT SELECT ON TABLE public.regions TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.regions TO authenticated;
GRANT ALL ON TABLE public.regions TO service_role;

CREATE POLICY "Public read access" ON public.regions
FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "Editors and admins can insert regions" ON public.regions
FOR INSERT TO authenticated
WITH CHECK ((SELECT private.has_any_role(ARRAY['admin', 'editor']::private.app_role[])));
CREATE POLICY "Editors and admins can update regions" ON public.regions
FOR UPDATE TO authenticated
USING ((SELECT private.has_any_role(ARRAY['admin', 'editor']::private.app_role[])))
WITH CHECK ((SELECT private.has_any_role(ARRAY['admin', 'editor']::private.app_role[])));
CREATE POLICY "Editors and admins can delete regions" ON public.regions
FOR DELETE TO authenticated
USING ((SELECT private.has_any_role(ARRAY['admin', 'editor']::private.app_role[])));

REVOKE ALL ON TABLE public.listing_regions FROM anon, authenticated;
GRANT SELECT ON TABLE public.listing_regions TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.listing_regions TO authenticated;
GRANT ALL ON TABLE public.listing_regions TO service_role;

CREATE POLICY "Public read access" ON public.listing_regions
FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "Editors and admins can insert listing regions" ON public.listing_regions
FOR INSERT TO authenticated
WITH CHECK ((SELECT private.has_any_role(ARRAY['admin', 'editor']::private.app_role[])));
CREATE POLICY "Editors and admins can update listing regions" ON public.listing_regions
FOR UPDATE TO authenticated
USING ((SELECT private.has_any_role(ARRAY['admin', 'editor']::private.app_role[])))
WITH CHECK ((SELECT private.has_any_role(ARRAY['admin', 'editor']::private.app_role[])));
CREATE POLICY "Editors and admins can delete listing regions" ON public.listing_regions
FOR DELETE TO authenticated
USING ((SELECT private.has_any_role(ARRAY['admin', 'editor']::private.app_role[])));

-- A listing's regions are part of its keyset, so changing them, including by
-- renaming a region, advances the keyset's updated_at. Updating a keyset also
-- gives it a new editor_version. Deleting a listing is left to its own triggers.
CREATE FUNCTION private.touch_listing_region_keysets()
RETURNS trigger
LANGUAGE plpgsql
SET search_path TO ''
AS $function$
DECLARE
  affected_ids text[];
BEGIN
  SELECT array_agg(keyset.id) INTO affected_ids
  FROM (
    SELECT id FROM public.keysets
    WHERE id IN (
      SELECT listing.keyset_id
      FROM public.listings AS listing
      JOIN changed_regions USING (listing_id)
    )
    ORDER BY id
    FOR UPDATE
  ) AS keyset;

  UPDATE public.keysets
  SET updated_at = GREATEST(updated_at, pg_catalog.clock_timestamp())
  WHERE id = ANY(affected_ids);
  RETURN NULL;
END;
$function$;

REVOKE ALL ON FUNCTION private.touch_listing_region_keysets() FROM PUBLIC;

CREATE TRIGGER listing_regions_touch_keyset_insert
AFTER INSERT ON public.listing_regions
REFERENCING NEW TABLE AS changed_regions
FOR EACH STATEMENT EXECUTE FUNCTION private.touch_listing_region_keysets();
CREATE TRIGGER listing_regions_touch_keyset_update
AFTER UPDATE ON public.listing_regions
REFERENCING NEW TABLE AS changed_regions
FOR EACH STATEMENT EXECUTE FUNCTION private.touch_listing_region_keysets();
CREATE TRIGGER listing_regions_touch_keyset_delete
AFTER DELETE ON public.listing_regions
REFERENCING OLD TABLE AS changed_regions
FOR EACH STATEMENT EXECUTE FUNCTION private.touch_listing_region_keysets();

-- These functions are unchanged apart from reading and writing listing_regions.

CREATE OR REPLACE FUNCTION public.keyset_results(p_group_by text DEFAULT 'none'::text, p_sort_by text DEFAULT 'name'::text, p_sort_dir text DEFAULT 'asc'::text, p_query text DEFAULT NULL::text, p_tab text DEFAULT 'archive'::text, p_category user_keyset_category DEFAULT NULL::user_keyset_category, p_profiles text[] DEFAULT NULL::text[], p_vendors text[] DEFAULT NULL::text[], p_regions text[] DEFAULT NULL::text[], p_shipped boolean DEFAULT NULL::boolean, p_cherry boolean DEFAULT NULL::boolean, p_saved_categories user_keyset_category[] DEFAULT NULL::user_keyset_category[], p_designers text[] DEFAULT NULL::text[], p_exclude_designers boolean DEFAULT false, p_exclude_regions boolean DEFAULT false, p_exclude_vendors boolean DEFAULT false, p_colours jsonb DEFAULT NULL::jsonb, p_colour_match text DEFAULT 'some'::text, p_materials text[] DEFAULT NULL::text[], p_exclude_profiles boolean DEFAULT false, p_exclude_materials boolean DEFAULT false)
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
    OR p_sort_by IS NULL OR p_sort_by NOT IN ('name', 'designer', 'vendor', 'gb_launch', 'gb_end', 'ic_date', 'relevance')
    OR p_sort_dir IS NULL OR p_sort_dir NOT IN ('asc', 'desc')
    OR p_tab IS NULL OR p_tab NOT IN ('calendar', 'live', 'ic', 'previous', 'timeline', 'archive')
    OR p_colour_match IS NULL OR p_colour_match NOT IN ('some', 'every', 'exclude')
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
    AND (p_cherry IS NULL OR p_cherry = EXISTS (
      SELECT 1 FROM public.profiles AS profile
      WHERE profile.name = entries.profile AND profile.cherry
    ))
    AND (p_shipped IS NULL OR coalesce(entries.shipped, false) = p_shipped)
    AND (p_saved_categories IS NULL OR entries.id = ANY(filtered_ids))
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
    entries.id;
END;
$function$;

CREATE OR REPLACE FUNCTION public.statistics_keysets(p_anchor text DEFAULT 'launch'::text, p_from date DEFAULT NULL::date, p_to date DEFAULT NULL::date, p_profiles text[] DEFAULT NULL::text[], p_exclude_profiles boolean DEFAULT false, p_cherry boolean DEFAULT NULL::boolean, p_materials text[] DEFAULT NULL::text[], p_exclude_materials boolean DEFAULT false, p_manufacturers text[] DEFAULT NULL::text[], p_vendors text[] DEFAULT NULL::text[], p_exclude_vendors boolean DEFAULT false, p_regions text[] DEFAULT NULL::text[], p_exclude_regions boolean DEFAULT false, p_designers text[] DEFAULT NULL::text[], p_exclude_designers boolean DEFAULT false, p_shipped boolean DEFAULT NULL::boolean)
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
    AND (p_manufacturers IS NULL OR keyset.manufacturer = ANY(p_manufacturers))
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

CREATE OR REPLACE FUNCTION public.statistics_group_values(p_group_by text, p_keyset keysets_with_status, p_vendors text[] DEFAULT NULL::text[], p_exclude_vendors boolean DEFAULT false, p_regions text[] DEFAULT NULL::text[], p_exclude_regions boolean DEFAULT false, p_designers text[] DEFAULT NULL::text[], p_exclude_designers boolean DEFAULT false)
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
      OR EXISTS (
        SELECT 1 FROM public.listing_regions AS listed
        WHERE listed.listing_id = listing.listing_id AND listed.region_name = ANY(p_regions)
      ) <> coalesce(p_exclude_regions, false)
    )
$function$;

CREATE OR REPLACE FUNCTION public.statistics_regions(p_from date DEFAULT NULL::date, p_to date DEFAULT NULL::date, p_profiles text[] DEFAULT NULL::text[], p_exclude_profiles boolean DEFAULT false, p_cherry boolean DEFAULT NULL::boolean, p_materials text[] DEFAULT NULL::text[], p_exclude_materials boolean DEFAULT false, p_manufacturers text[] DEFAULT NULL::text[], p_vendors text[] DEFAULT NULL::text[], p_exclude_vendors boolean DEFAULT false, p_regions text[] DEFAULT NULL::text[], p_exclude_regions boolean DEFAULT false, p_designers text[] DEFAULT NULL::text[], p_exclude_designers boolean DEFAULT false, p_shipped boolean DEFAULT NULL::boolean)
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

CREATE OR REPLACE FUNCTION public.statistics_vendors(p_from date DEFAULT NULL::date, p_to date DEFAULT NULL::date, p_profiles text[] DEFAULT NULL::text[], p_exclude_profiles boolean DEFAULT false, p_cherry boolean DEFAULT NULL::boolean, p_materials text[] DEFAULT NULL::text[], p_exclude_materials boolean DEFAULT false, p_manufacturers text[] DEFAULT NULL::text[], p_vendors text[] DEFAULT NULL::text[], p_exclude_vendors boolean DEFAULT false, p_regions text[] DEFAULT NULL::text[], p_exclude_regions boolean DEFAULT false, p_designers text[] DEFAULT NULL::text[], p_exclude_designers boolean DEFAULT false, p_shipped boolean DEFAULT NULL::boolean)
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

CREATE OR REPLACE FUNCTION private.save_keyset_form(p_form jsonb, p_id text DEFAULT NULL::text)
 RETURNS text
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
DECLARE
  saved_id text;
  fields public.keysets;
  listing record;
  saved_listing_id bigint;
  listing_ids jsonb := '{}'::jsonb;
  prices jsonb;
BEGIN
  IF NOT private.has_any_role(ARRAY['admin', 'editor']::private.app_role[]) THEN
    RAISE EXCEPTION 'Editor access required' USING ERRCODE = '42501';
  END IF;
  IF jsonb_typeof(p_form->'designers') IS DISTINCT FROM 'array'
    OR jsonb_typeof(p_form->'keyset_colors') IS DISTINCT FROM 'array'
    OR jsonb_typeof(p_form->'listings') IS DISTINCT FROM 'array'
    OR jsonb_typeof(p_form->'kit_prices') IS DISTINCT FROM 'array' THEN
    RAISE EXCEPTION 'Expected a complete keyset form' USING ERRCODE = '22023';
  END IF;

  fields := jsonb_populate_record(NULL::public.keysets, p_form);
  fields.gb_launch := date_trunc(fields.gb_launch_precision::text, fields.gb_launch)::date;
  fields.eta := date_trunc(coalesce(fields.eta_precision::text, 'day'), fields.eta)::date;
  fields.original_eta := date_trunc(coalesce(fields.original_eta_precision::text, 'day'), fields.original_eta)::date;
  fields.ship_date := date_trunc(coalesce(fields.ship_date_precision::text, 'day'), fields.ship_date)::date;

  IF p_id IS NULL THEN
    INSERT INTO public.keysets (
      profile, colorway, revision, manufacturer, material, sculpt, ic_date, details,
      thumbnail, seed_color, supplemental_images, sales_graph, sales_graph_third_party, status_override,
      gb_launch, gb_launch_precision, gb_end, eta, eta_precision, original_eta,
      original_eta_precision, shipped, ship_date, ship_date_precision, notes
    ) VALUES (
      fields.profile, fields.colorway, fields.revision, fields.manufacturer, fields.material,
      fields.sculpt, fields.ic_date, fields.details, fields.thumbnail, fields.seed_color, fields.supplemental_images,
      fields.sales_graph, fields.sales_graph_third_party, fields.status_override, fields.gb_launch,
      fields.gb_launch_precision, fields.gb_end, fields.eta, fields.eta_precision,
      fields.original_eta, fields.original_eta_precision, fields.shipped, fields.ship_date,
      fields.ship_date_precision, fields.notes
    )
    RETURNING id INTO saved_id;
  ELSE
    UPDATE public.keysets SET
      profile = fields.profile, colorway = fields.colorway, revision = fields.revision,
      manufacturer = fields.manufacturer, material = fields.material, sculpt = fields.sculpt,
      ic_date = fields.ic_date, details = fields.details,
      thumbnail = fields.thumbnail, seed_color = fields.seed_color,
      supplemental_images = fields.supplemental_images, sales_graph = fields.sales_graph,
      sales_graph_third_party = fields.sales_graph_third_party,
      status_override = fields.status_override, gb_launch = fields.gb_launch,
      gb_launch_precision = fields.gb_launch_precision, gb_end = fields.gb_end,
      eta = fields.eta, eta_precision = fields.eta_precision, original_eta = fields.original_eta,
      original_eta_precision = fields.original_eta_precision, shipped = fields.shipped,
      ship_date = fields.ship_date, ship_date_precision = fields.ship_date_precision,
      notes = fields.notes
    WHERE id = p_id
    RETURNING id INTO saved_id;

    IF NOT FOUND THEN
      RAISE EXCEPTION 'Keyset not found' USING ERRCODE = 'P0002';
    END IF;
  END IF;

  INSERT INTO public.designs (keyset_id, designer_name)
  SELECT saved_id, name FROM jsonb_array_elements_text(p_form->'designers') AS name
  ON CONFLICT DO NOTHING;

  DELETE FROM public.designs
  WHERE keyset_id = saved_id AND NOT (p_form->'designers' ? designer_name);

  DELETE FROM public.keyset_colors AS assignment
  WHERE keyset_id = saved_id AND NOT EXISTS (
    SELECT 1 FROM jsonb_populate_recordset(NULL::public.keyset_colors, p_form->'keyset_colors') AS colour
    WHERE (colour.system_name, colour.color_code) = (assignment.system_name, assignment.color_code)
  );

  -- Clear outgoing palette roles before assigning new ones; the role indexes are immediate.
  UPDATE public.keyset_colors AS assignment
  SET is_primary = assignment.is_primary AND colour.is_primary,
      is_accent = assignment.is_accent AND colour.is_accent
  FROM jsonb_populate_recordset(NULL::public.keyset_colors, p_form->'keyset_colors') AS colour
  WHERE assignment.keyset_id = saved_id
    AND (colour.system_name, colour.color_code) = (assignment.system_name, assignment.color_code)
    AND ((assignment.is_primary AND NOT colour.is_primary) OR (assignment.is_accent AND NOT colour.is_accent));

  UPDATE public.keyset_colors AS assignment
  SET is_primary = colour.is_primary, is_accent = colour.is_accent
  FROM jsonb_populate_recordset(NULL::public.keyset_colors, p_form->'keyset_colors') AS colour
  WHERE assignment.keyset_id = saved_id
    AND (colour.system_name, colour.color_code) = (assignment.system_name, assignment.color_code)
    AND (assignment.is_primary, assignment.is_accent) IS DISTINCT FROM (colour.is_primary, colour.is_accent);

  INSERT INTO public.keyset_colors (keyset_id, system_name, color_code, is_primary, is_accent)
  SELECT saved_id, colour.system_name, colour.color_code, colour.is_primary, colour.is_accent
  FROM jsonb_populate_recordset(NULL::public.keyset_colors, p_form->'keyset_colors') AS colour
  WHERE NOT EXISTS (
    SELECT 1 FROM public.keyset_colors AS assignment
    WHERE assignment.keyset_id = saved_id
      AND (colour.system_name, colour.color_code) = (assignment.system_name, assignment.color_code)
  );

  FOR listing IN
    SELECT * FROM jsonb_to_recordset(p_form->'listings') AS item(
      ref text, listing_id bigint, vendor_name text, regions text[], url text, gb_end date,
      eta date, eta_precision public.date_precision, ship_date date, ship_date_precision public.date_precision
    )
  LOOP
    IF listing.ref IS NULL OR listing_ids ? listing.ref THEN
      RAISE EXCEPTION 'Missing or duplicate listing reference' USING ERRCODE = '22023';
    END IF;

    IF listing.listing_id IS NULL THEN
      INSERT INTO public.listings (
        keyset_id, vendor_name, url, gb_end, eta, eta_precision, ship_date, ship_date_precision
      ) VALUES (
        saved_id, listing.vendor_name, listing.url, listing.gb_end,
        date_trunc(coalesce(listing.eta_precision::text, 'day'), listing.eta)::date, listing.eta_precision,
        date_trunc(coalesce(listing.ship_date_precision::text, 'day'), listing.ship_date)::date, listing.ship_date_precision
      )
      RETURNING listing_id INTO saved_listing_id;
    ELSE
      UPDATE public.listings SET
        vendor_name = listing.vendor_name, url = listing.url,
        gb_end = listing.gb_end,
        eta = date_trunc(coalesce(listing.eta_precision::text, 'day'), listing.eta)::date,
        eta_precision = listing.eta_precision,
        ship_date = date_trunc(coalesce(listing.ship_date_precision::text, 'day'), listing.ship_date)::date,
        ship_date_precision = listing.ship_date_precision
      WHERE keyset_id = saved_id AND listing_id = listing.listing_id
      RETURNING listing_id INTO saved_listing_id;

      IF NOT FOUND OR listing.ref <> 'saved:' || saved_listing_id THEN
        RAISE EXCEPTION 'Listing does not belong to this keyset' USING ERRCODE = '22023';
      END IF;
    END IF;

    DELETE FROM public.listing_regions
    WHERE listing_id = saved_listing_id
      AND region_name <> ALL(coalesce(listing.regions, '{}'));

    INSERT INTO public.listing_regions (listing_id, region_name)
    SELECT saved_listing_id, unnest(listing.regions)
    ON CONFLICT DO NOTHING;

    listing_ids := listing_ids || jsonb_build_object(listing.ref, saved_listing_id);
  END LOOP;

  IF EXISTS (
    SELECT 1 FROM jsonb_to_recordset(p_form->'kit_prices') AS price(listing_ref text)
    WHERE price.listing_ref IS NOT NULL AND NOT (listing_ids ? price.listing_ref)
  ) THEN
    RAISE EXCEPTION 'Kit price refers to an unknown listing' USING ERRCODE = '22023';
  END IF;

  SELECT coalesce(jsonb_agg(price || jsonb_build_object('listing_id', listing_ids->(price->>'listing_ref'))), '[]'::jsonb)
  INTO prices FROM jsonb_array_elements(p_form->'kit_prices') AS price;

  INSERT INTO public.kit_prices (keyset_id, listing_id, name, amount, currency)
  SELECT saved_id, price.listing_id, price.name, price.amount, price.currency
  FROM jsonb_populate_recordset(NULL::public.kit_prices, prices) AS price
  ON CONFLICT ON CONSTRAINT kit_prices_keyset_listing_name_currency_key
  DO UPDATE SET amount = EXCLUDED.amount
  WHERE kit_prices.amount IS DISTINCT FROM EXCLUDED.amount;

  DELETE FROM public.kit_prices AS saved_price
  WHERE keyset_id = saved_id AND NOT EXISTS (
    SELECT 1 FROM jsonb_populate_recordset(NULL::public.kit_prices, prices) AS price
    WHERE (price.listing_id, price.name, price.currency)
      IS NOT DISTINCT FROM (saved_price.listing_id, saved_price.name, saved_price.currency)
  );

  DELETE FROM public.listings
  WHERE keyset_id = saved_id AND NOT EXISTS (
    SELECT 1 FROM jsonb_each_text(listing_ids) AS saved_listing
    WHERE saved_listing.value::bigint = listing_id
  );

  RETURN saved_id;
END;
$function$;

DROP FUNCTION public.listing_regions();
ALTER TABLE public.listings DROP COLUMN regions;

COMMIT;
