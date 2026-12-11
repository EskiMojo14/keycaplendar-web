BEGIN;

ALTER TABLE public.keysets
  ADD COLUMN row_profile text[],
  ADD CONSTRAINT keysets_row_profile_check CHECK (
    row_profile IS NULL OR
    CASE WHEN array_ndims(row_profile) = 1
      THEN cardinality(row_profile) > 0
        AND array_position(row_profile, NULL) IS NULL
        AND array_position(row_profile, '') IS NULL
      ELSE false
    END
  );

COMMENT ON COLUMN public.keysets.row_profile IS
  'Keycap row labels from top to bottom; NULL means unknown or unspecified.';

CREATE OR REPLACE VIEW public.keysets_with_status
WITH (security_invoker = true)
AS
SELECT
  id,
  created_at,
  profile,
  colorway,
  ic_date,
  gb_launch,
  gb_end,
  status_override,
  thumbnail,
  manufacturer,
  details,
  sales_graph,
  notes,
  shipped,
  revision,
  _eta,
  _eta_precision,
  _ship_date,
  _ship_date_precision,
  eta,
  ship_date,
  _original_eta,
  _original_eta_precision,
  original_eta,
  COALESCE(
    status_override,
    CASE
      WHEN gb_end < CURRENT_DATE THEN 'closed'::public.keyset_status
      WHEN (
        (
          gb_launch
          + CASE gb_launch_precision
              WHEN 'day'::public.date_precision THEN '1 day'::interval
              WHEN 'week'::public.date_precision THEN '7 days'::interval
              WHEN 'month'::public.date_precision THEN '1 month'::interval
              WHEN 'quarter'::public.date_precision THEN '3 months'::interval
              WHEN 'year'::public.date_precision THEN '1 year'::interval
            END
          - '1 day'::interval
        )::date > CURRENT_DATE
      ) THEN 'future'::public.keyset_status
      WHEN gb_launch IS NOT NULL THEN 'ongoing'::public.keyset_status
      ELSE 'ic'::public.keyset_status
    END
  ) AS status,
  seed_color,
  supplemental_images,
  gb_launch_precision,
  updated_at,
  short_id,
  material,
  row_profile
FROM public.keysets;

CREATE OR REPLACE VIEW "public"."keyset_result_entries" WITH (security_invoker=true) AS  SELECT keysets.id,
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
    keysets._eta,
    keysets._eta_precision,
    keysets._ship_date,
    keysets._ship_date_precision,
    keysets.eta,
    keysets.ship_date,
    keysets._original_eta,
    keysets._original_eta_precision,
    keysets.original_eta,
    keysets.status,
    keysets.seed_color,
    keysets.supplemental_images,
    keysets.gb_launch_precision,
    keysets.updated_at,
    keysets.short_id,
    keysets.material,
    public.sort_designer(keysets.*) AS sort_designer,
    occurrence.group_by,
    occurrence.group_value,
    lower(occurrence.group_value) AS group_sort,
    vendors.names AS vendors,
    vendors.sort_vendor,
    NULL::bigint AS group_count,
    keysets.row_profile
   FROM ((public.keysets_with_status keysets
     CROSS JOIN LATERAL ( SELECT COALESCE(array_agg(DISTINCT listings.vendor_name ORDER BY listings.vendor_name), '{}'::text[]) AS names,
            min(lower(listings.vendor_name)) AS sort_vendor
           FROM public.listings
          WHERE (listings.keyset_id = keysets.id)) vendors)
     CROSS JOIN LATERAL ( VALUES ('none'::text,NULL::text), ('profile'::text,keysets.profile), ('gb_launch'::text,((((date_trunc(
                CASE
                    WHEN (keysets.gb_launch_precision = ANY (ARRAY['year'::public.date_precision, 'quarter'::public.date_precision])) THEN (keysets.gb_launch_precision)::text
                    ELSE 'month'::text
                END, (keysets.gb_launch)::timestamp without time zone))::date)::text || '/'::text) ||
                CASE
                    WHEN (keysets.gb_launch_precision = ANY (ARRAY['year'::public.date_precision, 'quarter'::public.date_precision])) THEN (keysets.gb_launch_precision)::text
                    ELSE 'month'::text
                END)), ('ic_date'::text,((date_trunc('month'::text, (keysets.ic_date)::timestamp without time zone))::date)::text)
        UNION ALL
         SELECT 'designer'::text,
            designs.designer_name
           FROM public.designs
          WHERE (designs.keyset_id = keysets.id)
        UNION ALL
         SELECT 'vendor'::text,
            vendor_name.vendor_name
           FROM unnest(vendors.names) vendor_name(vendor_name)
        UNION ALL
         SELECT 'vendor'::text,
            NULL::text AS text
          WHERE (cardinality(vendors.names) = 0)) occurrence(group_by, group_value));
CREATE OR REPLACE FUNCTION public.keyset_results (
  p_group_by text DEFAULT 'none'::text,
  p_sort_by text DEFAULT 'name'::text,
  p_sort_dir text DEFAULT 'asc'::text,
  p_query text DEFAULT NULL::text,
  p_tab text DEFAULT 'archive'::text,
  p_category public.user_keyset_category DEFAULT NULL::public.user_keyset_category,
  p_profiles text[] DEFAULT NULL::text[],
  p_vendors text[] DEFAULT NULL::text[],
  p_regions text[] DEFAULT NULL::text[],
  p_shipped boolean DEFAULT NULL::boolean,
  p_cherry boolean DEFAULT false,
  p_saved_categories public.user_keyset_category[] DEFAULT NULL
)
  RETURNS SETOF public.keyset_result_entries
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
  THEN
    RAISE EXCEPTION 'Invalid keyset result selection' USING ERRCODE = '22023';
  END IF;
  IF (p_category IS NOT NULL OR p_saved_categories IS NOT NULL) AND (SELECT auth.uid()) IS NULL THEN
    RAISE EXCEPTION 'Authentication is required to load saved sets' USING ERRCODE = '42501';
  END IF;
  -- Anonymous catalogue reads must not require access to the private membership table.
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
    entries._eta,
    entries._eta_precision,
    entries._ship_date,
    entries._ship_date_precision,
    entries.eta,
    entries.ship_date,
    entries._original_eta,
    entries._original_eta_precision,
    entries.original_eta,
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
    entries.row_profile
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
    -- Both listing filters and the vendor occurrence must match the same listing.
    AND (
      (p_vendors IS NULL AND p_regions IS NULL)
      OR EXISTS (
        SELECT 1
        FROM public.listings AS listing
        WHERE listing.keyset_id = entries.id
          AND (p_vendors IS NULL OR listing.vendor_name = ANY(p_vendors))
          AND (p_regions IS NULL OR listing.regions && p_regions)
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
CREATE OR REPLACE FUNCTION private.set_keyset_updated_at()
  RETURNS TRIGGER
  LANGUAGE plpgsql
  SET search_path TO ''
  AS $function$
BEGIN
  IF pg_catalog.pg_trigger_depth() > 1 THEN
    RETURN NEW;
  END IF;

  -- Generated dates are derived from these stored inputs.
  IF ROW(NEW.id, NEW.created_at, NEW.profile, NEW.colorway, NEW.ic_date,
    NEW.gb_launch, NEW.gb_end, NEW.status_override, NEW.thumbnail, NEW.manufacturer,
    NEW.details, NEW.sales_graph, NEW.notes, NEW.shipped, NEW.revision,
    NEW._eta, NEW._eta_precision, NEW._ship_date, NEW._ship_date_precision,
    NEW._original_eta, NEW._original_eta_precision, NEW.seed_color,
    NEW.supplemental_images, NEW.gb_launch_precision, NEW.short_id, NEW.row_profile)
    IS DISTINCT FROM
    ROW(OLD.id, OLD.created_at, OLD.profile, OLD.colorway, OLD.ic_date,
    OLD.gb_launch, OLD.gb_end, OLD.status_override, OLD.thumbnail, OLD.manufacturer,
    OLD.details, OLD.sales_graph, OLD.notes, OLD.shipped, OLD.revision,
    OLD._eta, OLD._eta_precision, OLD._ship_date, OLD._ship_date_precision,
    OLD._original_eta, OLD._original_eta_precision, OLD.seed_color,
    OLD.supplemental_images, OLD.gb_launch_precision, OLD.short_id, OLD.row_profile) THEN
    NEW.updated_at := GREATEST(OLD.updated_at, pg_catalog.clock_timestamp());
  ELSE
    NEW.updated_at := OLD.updated_at;
  END IF;
  RETURN NEW;
END;
$function$;
DROP FUNCTION public.create_keyset(
  text, text, date, text, text, date, date, public.keyset_status, text,
  text, text, boolean, smallint, date, public.date_precision, date,
  public.date_precision, date, public.date_precision, text, public.date_precision, text
);

CREATE FUNCTION public.create_keyset (
  p_profile                text,
  p_colorway               text,
  p_ic_date                date,
  p_thumbnail              text,
  p_details                text,
  p_gb_launch              date                  DEFAULT NULL::date,
  p_gb_end                 date                  DEFAULT NULL::date,
  p_status_override        public.keyset_status  DEFAULT NULL::public.keyset_status,
  p_manufacturer           text                  DEFAULT NULL::text,
  p_sales_graph            text                  DEFAULT NULL::text,
  p_notes                  text                  DEFAULT NULL::text,
  p_shipped                boolean               DEFAULT NULL::boolean,
  p_revision               smallint              DEFAULT NULL::smallint,
  p_eta                    date                  DEFAULT NULL::date,
  p_eta_precision          public.date_precision DEFAULT NULL::public.date_precision,
  p_ship_date              date                  DEFAULT NULL::date,
  p_ship_date_precision    public.date_precision DEFAULT NULL::public.date_precision,
  p_original_eta           date                  DEFAULT NULL::date,
  p_original_eta_precision public.date_precision DEFAULT NULL::public.date_precision,
  p_seed_color             text                  DEFAULT NULL::text,
  p_gb_launch_precision    public.date_precision DEFAULT 'day'::public.date_precision,
  p_id                     text                  DEFAULT NULL::text,
  p_row_profile            text[]                DEFAULT NULL::text[]
)
  RETURNS SETOF public.keysets_with_status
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
    thumbnail, manufacturer, details, sales_graph, notes, shipped, revision,
    _eta, _eta_precision, _ship_date, _ship_date_precision, _original_eta,
    _original_eta_precision, seed_color, gb_launch_precision, row_profile
  )
  VALUES (
    COALESCE(p_id, private.generate_keyset_id()), p_profile, p_colorway, p_ic_date,
    p_gb_launch, p_gb_end, p_status_override, p_thumbnail, p_manufacturer,
    p_details, p_sales_graph, p_notes, p_shipped, p_revision, p_eta,
    p_eta_precision, p_ship_date, p_ship_date_precision, p_original_eta,
    p_original_eta_precision, p_seed_color, p_gb_launch_precision, p_row_profile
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

REVOKE ALL ON FUNCTION public.create_keyset(
  text, text, date, text, text, date, date, public.keyset_status, text,
  text, text, boolean, smallint, date, public.date_precision, date,
  public.date_precision, date, public.date_precision, text, public.date_precision, text, text[]
) FROM PUBLIC, anon, service_role;

GRANT EXECUTE ON FUNCTION public.create_keyset(
  text, text, date, text, text, date, date, public.keyset_status, text,
  text, text, boolean, smallint, date, public.date_precision, date,
  public.date_precision, date, public.date_precision, text, public.date_precision, text, text[]
) TO authenticated;

COMMIT;
