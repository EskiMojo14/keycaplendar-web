-- Give every keyset a square thumbnail for 1:1 layouts, framed separately from
-- its 16:9 one. Existing keysets start with their 16:9 thumbnail, which those
-- layouts crop, until the legacy import copies their square one.
ALTER TABLE public.keysets ADD COLUMN square_thumbnail text;
UPDATE public.keysets SET square_thumbnail = thumbnail;
ALTER TABLE public.keysets ALTER COLUMN square_thumbnail SET NOT NULL;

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
  END AS non_default_material,
  k.square_thumbnail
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
    keysets.non_default_material,
    keysets.square_thumbnail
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
                END)), ('ic_date'::text,((date_trunc('month'::text, (keysets.ic_date)::timestamp without time zone))::date)::text),
            ('created_at'::text, date_trunc('month', keysets.created_at AT TIME ZONE 'UTC')::date::text),
            ('updated_at'::text, date_trunc('month', keysets.updated_at AT TIME ZONE 'UTC')::date::text)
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

CREATE OR REPLACE FUNCTION public.keyset_results(p_group_by text DEFAULT 'none'::text, p_sort_by text DEFAULT 'name'::text, p_sort_dir text DEFAULT 'asc'::text, p_query text DEFAULT NULL::text, p_tab text DEFAULT 'archive'::text, p_category user_keyset_category DEFAULT NULL::user_keyset_category, p_profiles text[] DEFAULT NULL::text[], p_vendors text[] DEFAULT NULL::text[], p_regions text[] DEFAULT NULL::text[], p_shipped boolean DEFAULT NULL::boolean, p_cherry boolean DEFAULT NULL::boolean, p_designers text[] DEFAULT NULL::text[], p_exclude_designers boolean DEFAULT false, p_exclude_regions boolean DEFAULT false, p_exclude_vendors boolean DEFAULT false, p_colours jsonb DEFAULT NULL::jsonb, p_colour_match text DEFAULT 'some'::text, p_materials text[] DEFAULT NULL::text[], p_exclude_profiles boolean DEFAULT false, p_exclude_materials boolean DEFAULT false, p_collection text DEFAULT NULL::text, p_share_token text DEFAULT NULL::text)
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
      WHEN 'ic' THEN entries.gb_launch IS NULL AND entries.status <> 'canceled'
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

CREATE OR REPLACE FUNCTION private.set_keyset_updated_at()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
BEGIN
  IF pg_catalog.pg_trigger_depth() > 1 THEN
    RETURN NEW;
  END IF;

  IF ROW(NEW.id, NEW.created_at, NEW.profile, NEW.colorway, NEW.ic_date,
    NEW.gb_launch, NEW.gb_end, NEW.status_override, NEW.thumbnail, NEW.square_thumbnail, NEW.manufacturer,
    NEW.material, NEW.details, NEW.sales_graph, NEW.sales_graph_third_party, NEW.notes,
    NEW.shipped, NEW.revision, NEW.eta, NEW.eta_precision, NEW.ship_date,
    NEW.ship_date_precision, NEW.original_eta, NEW.original_eta_precision, NEW.seed_color,
    NEW.supplemental_images, NEW.gb_launch_precision, NEW.short_id, NEW.sculpt)
    IS DISTINCT FROM
    ROW(OLD.id, OLD.created_at, OLD.profile, OLD.colorway, OLD.ic_date,
    OLD.gb_launch, OLD.gb_end, OLD.status_override, OLD.thumbnail, OLD.square_thumbnail, OLD.manufacturer,
    OLD.material, OLD.details, OLD.sales_graph, OLD.sales_graph_third_party, OLD.notes,
    OLD.shipped, OLD.revision, OLD.eta, OLD.eta_precision, OLD.ship_date,
    OLD.ship_date_precision, OLD.original_eta, OLD.original_eta_precision, OLD.seed_color,
    OLD.supplemental_images, OLD.gb_launch_precision, OLD.short_id, OLD.sculpt) THEN
    NEW.updated_at := GREATEST(OLD.updated_at, pg_catalog.clock_timestamp());
  ELSE
    NEW.updated_at := OLD.updated_at;
  END IF;
  RETURN NEW;
END;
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
      thumbnail, square_thumbnail, seed_color, supplemental_images, sales_graph, sales_graph_third_party, status_override,
      gb_launch, gb_launch_precision, gb_end, eta, eta_precision, original_eta,
      original_eta_precision, shipped, ship_date, ship_date_precision, notes
    ) VALUES (
      fields.profile, fields.colorway, fields.revision, fields.manufacturer, fields.material,
      fields.sculpt, fields.ic_date, fields.details, fields.thumbnail, fields.square_thumbnail, fields.seed_color, fields.supplemental_images,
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
      thumbnail = fields.thumbnail, square_thumbnail = fields.square_thumbnail, seed_color = fields.seed_color,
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

DROP FUNCTION public.create_keyset(text, text, date, text, text, date, date, keyset_status, text, text, text, boolean, text, date, date_precision, date, date_precision, date, date_precision, text, date_precision, text, text);

CREATE FUNCTION public.create_keyset(p_profile text, p_colorway text, p_ic_date date, p_thumbnail text, p_square_thumbnail text, p_details text, p_gb_launch date DEFAULT NULL::date, p_gb_end date DEFAULT NULL::date, p_status_override keyset_status DEFAULT NULL::keyset_status, p_manufacturer text DEFAULT NULL::text, p_sales_graph text DEFAULT NULL::text, p_notes text DEFAULT NULL::text, p_shipped boolean DEFAULT NULL::boolean, p_revision text DEFAULT NULL::text, p_eta date DEFAULT NULL::date, p_eta_precision date_precision DEFAULT NULL::date_precision, p_ship_date date DEFAULT NULL::date, p_ship_date_precision date_precision DEFAULT NULL::date_precision, p_original_eta date DEFAULT NULL::date, p_original_eta_precision date_precision DEFAULT NULL::date_precision, p_seed_color text DEFAULT NULL::text, p_gb_launch_precision date_precision DEFAULT 'day'::date_precision, p_id text DEFAULT NULL::text, p_sculpt text DEFAULT NULL::text)
 RETURNS SETOF keysets_with_status
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
  designer_username text;
  keyset_id text;
BEGIN
  IF (SELECT auth.uid()) IS NULL THEN
    RAISE EXCEPTION 'Authentication is required to create a keyset'
      USING ERRCODE = '42501';
  END IF;

  SELECT designers.username
  INTO designer_username
  FROM public.designers
  JOIN private.designer_users
    ON designer_users.designer_username = designers.username
  WHERE designer_users.auth_user_id = (SELECT auth.uid());

  IF designer_username IS NULL THEN
    RAISE EXCEPTION 'A linked designer profile is required to create a keyset'
      USING ERRCODE = '42501';
  END IF;

  INSERT INTO public.keysets (
    id, profile, colorway, ic_date, gb_launch, gb_end, status_override,
    thumbnail, square_thumbnail, manufacturer, details, sales_graph, notes, shipped, revision,
    eta, eta_precision, ship_date, ship_date_precision, original_eta,
    original_eta_precision, seed_color, gb_launch_precision, sculpt
  )
  VALUES (
    COALESCE(p_id, private.generate_keyset_id()), p_profile, p_colorway, p_ic_date,
    p_gb_launch, p_gb_end, p_status_override, p_thumbnail, p_square_thumbnail, p_manufacturer,
    p_details, p_sales_graph, p_notes, p_shipped, p_revision, p_eta,
    p_eta_precision, p_ship_date, p_ship_date_precision, p_original_eta,
    p_original_eta_precision, p_seed_color, p_gb_launch_precision, p_sculpt
  )
  RETURNING id INTO keyset_id;

  INSERT INTO public.designs (designer_name, keyset_id)
  VALUES (designer_username, keyset_id);

  RETURN QUERY
  SELECT keysets_with_status.*
  FROM public.keysets_with_status
  WHERE keysets_with_status.id = keyset_id;
END;
$function$;

REVOKE ALL ON FUNCTION public.create_keyset(text, text, date, text, text, text, date, date, keyset_status, text, text, text, boolean, text, date, date_precision, date, date_precision, date, date_precision, text, date_precision, text, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.create_keyset(text, text, date, text, text, text, date, date, keyset_status, text, text, text, boolean, text, date, date_precision, date, date_precision, date, date_precision, text, date_precision, text, text) TO authenticated;
