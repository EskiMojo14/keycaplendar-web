BEGIN;

SET LOCAL check_function_bodies = off;

DROP FUNCTION public.create_keyset(
  text, text, date, text, text, date, date, public.keyset_status, text,
  text, text, boolean, text, date, public.date_precision, date,
  public.date_precision, date, public.date_precision, text, public.date_precision, text, text[]
);
DROP FUNCTION public.keyset_results(
  text, text, text, text, text, public.user_keyset_category, text[], text[],
  text[], boolean, boolean, public.user_keyset_category[], text[], boolean,
  boolean, boolean, jsonb, boolean
);
DROP VIEW public.keyset_result_entries;
DROP FUNCTION public.search_keysets(text);
DROP FUNCTION public.sort_designer(public.keysets_with_status);
DROP VIEW public.keysets_with_status;

ALTER TABLE public.keysets DISABLE TRIGGER keysets_set_updated_at;

UPDATE public.keysets
SET
  gb_launch = CASE WHEN gb_launch_precision = 'week'
    THEN date_trunc('month', gb_launch)::date ELSE gb_launch END,
  gb_launch_precision = CASE WHEN gb_launch_precision = 'week'
    THEN 'month'::public.date_precision ELSE gb_launch_precision END,
  _eta = CASE WHEN _eta_precision = 'week'
    THEN date_trunc('month', eta)::date ELSE eta END,
  _eta_precision = CASE WHEN _eta_precision = 'week'
    THEN 'month'::public.date_precision ELSE _eta_precision END,
  _ship_date = CASE WHEN _ship_date_precision = 'week'
    THEN date_trunc('month', ship_date)::date ELSE ship_date END,
  _ship_date_precision = CASE WHEN _ship_date_precision = 'week'
    THEN 'month'::public.date_precision ELSE _ship_date_precision END,
  _original_eta = CASE WHEN _original_eta_precision = 'week'
    THEN date_trunc('month', original_eta)::date ELSE original_eta END,
  _original_eta_precision = CASE WHEN _original_eta_precision = 'week'
    THEN 'month'::public.date_precision ELSE _original_eta_precision END
WHERE gb_launch_precision = 'week'
  OR _eta_precision = 'week'
  OR _ship_date_precision = 'week'
  OR _original_eta_precision = 'week'
  OR _eta IS DISTINCT FROM eta
  OR _ship_date IS DISTINCT FROM ship_date
  OR _original_eta IS DISTINCT FROM original_eta;

ALTER TABLE public.keysets ENABLE TRIGGER keysets_set_updated_at;

ALTER TABLE public.keysets
  DROP COLUMN eta,
  DROP COLUMN ship_date,
  DROP COLUMN original_eta,
  DROP CONSTRAINT keysets_gb_launch_precision_check,
  ALTER COLUMN gb_launch_precision DROP DEFAULT;

ALTER TABLE public.keysets RENAME COLUMN _eta TO eta;
ALTER TABLE public.keysets RENAME COLUMN _eta_precision TO eta_precision;
ALTER TABLE public.keysets RENAME COLUMN _ship_date TO ship_date;
ALTER TABLE public.keysets RENAME COLUMN _ship_date_precision TO ship_date_precision;
ALTER TABLE public.keysets RENAME COLUMN _original_eta TO original_eta;
ALTER TABLE public.keysets RENAME COLUMN _original_eta_precision TO original_eta_precision;

DROP FUNCTION private.apply_precision(public.date_precision, date);
ALTER TYPE public.date_precision RENAME TO date_precision_old;
CREATE TYPE public.date_precision AS ENUM ('day', 'month', 'quarter', 'year');

ALTER TABLE public.keysets
  ALTER COLUMN gb_launch_precision TYPE public.date_precision
    USING gb_launch_precision::text::public.date_precision,
  ALTER COLUMN eta_precision TYPE public.date_precision
    USING eta_precision::text::public.date_precision,
  ALTER COLUMN ship_date_precision TYPE public.date_precision
    USING ship_date_precision::text::public.date_precision,
  ALTER COLUMN original_eta_precision TYPE public.date_precision
    USING original_eta_precision::text::public.date_precision;

DROP TYPE public.date_precision_old;

ALTER TABLE public.keysets
  ALTER COLUMN gb_launch_precision SET DEFAULT 'day'::public.date_precision,
  ADD CONSTRAINT keysets_gb_launch_precision_check
    CHECK (gb_launch IS NULL OR gb_launch = date_trunc(gb_launch_precision::text, gb_launch)::date),
  ADD CONSTRAINT keysets_eta_normalised_check
    CHECK (eta IS NULL OR eta = date_trunc(eta_precision::text, eta)::date),
  ADD CONSTRAINT keysets_ship_date_normalised_check
    CHECK (ship_date IS NULL OR ship_date = date_trunc(ship_date_precision::text, ship_date)::date),
  ADD CONSTRAINT keysets_original_eta_normalised_check
    CHECK (original_eta IS NULL OR original_eta = date_trunc(original_eta_precision::text, original_eta)::date);

CREATE VIEW "public"."keysets_with_status" WITH (security_invoker=true) AS  SELECT id,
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
    eta,
    eta_precision,
    ship_date,
    ship_date_precision,
    original_eta,
    original_eta_precision,
    COALESCE(status_override,
        CASE
            WHEN (gb_end < CURRENT_DATE) THEN 'closed'::public.keyset_status
            WHEN ((((gb_launch +
            CASE gb_launch_precision
                WHEN 'day'::public.date_precision THEN '1 day'::interval
                WHEN 'month'::public.date_precision THEN '1 mon'::interval
                WHEN 'quarter'::public.date_precision THEN '3 mons'::interval
                WHEN 'year'::public.date_precision THEN '1 year'::interval
                ELSE NULL::interval
            END) - '1 day'::interval))::date > CURRENT_DATE) THEN 'future'::public.keyset_status
            WHEN (gb_launch IS NOT NULL) THEN 'ongoing'::public.keyset_status
            ELSE 'ic'::public.keyset_status
        END) AS status,
    seed_color,
    supplemental_images,
    gb_launch_precision,
    updated_at,
    short_id,
    material,
    sculpt
   FROM public.keysets;

CREATE OR REPLACE FUNCTION public.create_keyset (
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
  p_revision               text                  DEFAULT NULL::text,
  p_eta                    date                  DEFAULT NULL::date,
  p_eta_precision          public.date_precision DEFAULT NULL::public.date_precision,
  p_ship_date              date                  DEFAULT NULL::date,
  p_ship_date_precision    public.date_precision DEFAULT NULL::public.date_precision,
  p_original_eta           date                  DEFAULT NULL::date,
  p_original_eta_precision public.date_precision DEFAULT NULL::public.date_precision,
  p_seed_color             text                  DEFAULT NULL::text,
  p_gb_launch_precision    public.date_precision DEFAULT 'day'::public.date_precision,
  p_id                     text                  DEFAULT NULL::text,
  p_sculpt                 text[]                DEFAULT NULL::text[]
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
    eta, eta_precision, ship_date, ship_date_precision, original_eta,
    original_eta_precision, seed_color, gb_launch_precision, sculpt
  )
  VALUES (
    COALESCE(p_id, private.generate_keyset_id()), p_profile, p_colorway, p_ic_date,
    p_gb_launch, p_gb_end, p_status_override, p_thumbnail, p_manufacturer,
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

REVOKE ALL
  ON FUNCTION
    "public"."create_keyset"(text, text, date, text, text, date, date, public.keyset_status, text, text, text, boolean, text, date, public.date_precision, date,
    public.date_precision, date, public.date_precision, text, public.date_precision, text, text[])
  FROM PUBLIC, "anon", "service_role";

GRANT EXECUTE ON FUNCTION public.create_keyset(
  text, text, date, text, text, date, date, public.keyset_status, text,
  text, text, boolean, text, date, public.date_precision, date,
  public.date_precision, date, public.date_precision, text, public.date_precision, text, text[]
) TO authenticated;

CREATE OR REPLACE FUNCTION public.search_keysets (
  p_query text
)
  RETURNS SETOF public.keysets_with_status
  LANGUAGE sql
  STABLE
  SET search_path TO ''
  AS $function$
  WITH search AS (
    SELECT regexp_replace(lower(p_query), '^\s+|\s+$', '', 'g') AS term
  ),
  matches AS (
    SELECT
      keysets,
      search.term,
      lower(keysets.profile) AS profile,
      lower(keysets.colorway) AS colorway,
      lower(keysets.profile || ' ' || keysets.colorway) AS full_name,
      CASE WHEN length(search.term) >= 4
        AND search.term ~ '^[[:alnum:][:space:]-]+$'
        AND search.term !~ '[[:xdigit:]]{8}-[[:xdigit:]]{4}-[[:xdigit:]]{4}-[[:xdigit:]]{4}-[[:xdigit:]]{12}'
      THEN greatest(
        CASE WHEN search.term !~ '\s' THEN
          extensions.similarity(search.term, lower(keysets.profile))
        ELSE 0 END,
        extensions.similarity(search.term, lower(keysets.colorway)),
        (
          SELECT max(extensions.similarity(
            regexp_replace(substring(search.term FROM positions.position), '^\s+', ''),
            lower(keysets.colorway)
          ))
          FROM generate_series(1, length(search.term)) AS positions(position)
          WHERE substring(search.term FROM positions.position FOR 1) ~ '\s'
            AND substring(search.term FROM positions.position - 1 FOR 1) !~ '\s'
            AND (
              strpos(lower(keysets.profile), left(search.term, positions.position - 1)) > 0
              OR (
                length(left(search.term, positions.position - 1)) >= 4
                AND extensions.similarity(
                  left(search.term, positions.position - 1), lower(keysets.profile)
                ) >= 0.5
              )
            )
            AND length(regexp_replace(substring(search.term FROM positions.position), '^\s+', '')) >= 4
        )
      ) ELSE 0 END AS name_similarity,
      EXISTS (
        SELECT 1
        FROM generate_series(1, length(search.term)) AS positions(position)
        WHERE substring(search.term FROM positions.position FOR 1) ~ '\s'
          AND substring(search.term FROM positions.position - 1 FOR 1) !~ '\s'
          AND strpos(lower(keysets.profile), left(search.term, positions.position - 1)) > 0
          AND strpos(
            lower(keysets.colorway),
            regexp_replace(substring(search.term FROM positions.position), '^\s+', '')
          ) > 0
      ) AS split_name_match
    FROM public.keysets_with_status AS keysets
    CROSS JOIN search
    WHERE search.term <> ''
  ),
  ranked AS (
    SELECT matches.*,
      CASE
        WHEN matches.term IN (matches.full_name, matches.profile, matches.colorway) THEN 0
        WHEN strpos(matches.full_name, matches.term) = 1
          OR strpos(matches.colorway, matches.term) = 1 THEN 1
        WHEN strpos(matches.profile, matches.term) > 0
          OR strpos(matches.colorway, matches.term) > 0
          OR matches.split_name_match THEN 2
        WHEN strpos(lower((matches.keysets).id), matches.term) > 0
          OR strpos(lower((matches.keysets).short_id), matches.term) > 0
          OR strpos(lower((matches.keysets).manufacturer), matches.term) > 0
          OR EXISTS (
            SELECT 1 FROM public.designs
            WHERE designs.keyset_id = (matches.keysets).id
              AND strpos(lower(designs.designer_name), matches.term) > 0
          )
          OR EXISTS (
            SELECT 1 FROM public.keyset_colors
            WHERE keyset_colors.keyset_id = (matches.keysets).id
              AND strpos(lower(keyset_colors.color_code), matches.term) > 0
          ) THEN 3
        WHEN CASE
          WHEN length(matches.term) <= 255
            AND matches.term ~ '^[[:alnum:][:space:]-]+$'
            AND matches.term !~ '[[:xdigit:]]{8}-[[:xdigit:]]{4}-[[:xdigit:]]{4}-[[:xdigit:]]{4}-[[:xdigit:]]{12}'
          THEN
            (CASE WHEN length(matches.profile) <= 255
              AND abs(length(matches.term) - length(matches.profile)) <= 1
              THEN extensions.levenshtein_less_equal(matches.term, matches.profile, 1) <= 1
              ELSE false END)
            OR (CASE WHEN length(matches.colorway) <= 255
              AND abs(length(matches.term) - length(matches.colorway)) <= 1
              THEN extensions.levenshtein_less_equal(matches.term, matches.colorway, 1) <= 1
              ELSE false END)
            OR (CASE WHEN length(matches.full_name) <= 255
              AND abs(length(matches.term) - length(matches.full_name)) <= 1
              THEN extensions.levenshtein_less_equal(matches.term, matches.full_name, 1) <= 1
              ELSE false END)
          ELSE false
        END THEN 4
        WHEN matches.name_similarity >= 0.4 THEN 5
        ELSE NULL
      END AS match_rank
    FROM matches
  )
  SELECT (ranked.keysets).*
  FROM ranked
  WHERE ranked.match_rank IS NOT NULL
  ORDER BY ranked.match_rank,
    CASE WHEN ranked.match_rank = 5 THEN ranked.name_similarity END DESC,
    ranked.full_name,
    (ranked.keysets).id;
$function$;

CREATE OR REPLACE FUNCTION public.sort_designer (
  public .keysets_with_status
)
  RETURNS text
  LANGUAGE sql
  STABLE
  SET search_path TO ''
  AS $function$
  SELECT min(lower(designs.designer_name))
  FROM public.designs
  WHERE designs.keyset_id = $1.id;
$function$;
CREATE VIEW "public"."keyset_result_entries" WITH (security_invoker=true) AS  SELECT keysets.id,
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
    public.sort_designer(keysets.*) AS sort_designer,
    occurrence.group_by,
    occurrence.group_value,
    lower(occurrence.group_value) AS group_sort,
    vendors.names AS vendors,
    vendors.sort_vendor,
    NULL::bigint AS group_count,
    keysets.sculpt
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
         SELECT 'designer'::text AS text,
            designs.designer_name
           FROM public.designs
          WHERE (designs.keyset_id = keysets.id)
        UNION ALL
         SELECT 'vendor'::text AS text,
            vendor_name.vendor_name
           FROM unnest(vendors.names) vendor_name(vendor_name)
        UNION ALL
         SELECT 'vendor'::text AS text,
            NULL::text AS text
          WHERE (cardinality(vendors.names) = 0)) occurrence(group_by, group_value));

CREATE FUNCTION public.keyset_results (
  p_group_by          text                          DEFAULT 'none'::text,
  p_sort_by           text                          DEFAULT 'name'::text,
  p_sort_dir          text                          DEFAULT 'asc'::text,
  p_query             text                          DEFAULT NULL::text,
  p_tab               text                          DEFAULT 'archive'::text,
  p_category          public.user_keyset_category   DEFAULT NULL::public.user_keyset_category,
  p_profiles          text[]                        DEFAULT NULL::text[],
  p_vendors           text[]                        DEFAULT NULL::text[],
  p_regions           text[]                        DEFAULT NULL::text[],
  p_shipped           boolean                       DEFAULT NULL::boolean,
  p_cherry            boolean                       DEFAULT false,
  p_saved_categories  public.user_keyset_category[] DEFAULT NULL::public.user_keyset_category[],
  p_designers         text[]                        DEFAULT NULL::text[],
  p_exclude_designers boolean                       DEFAULT false,
  p_exclude_regions   boolean                       DEFAULT false,
  p_exclude_vendors   boolean                       DEFAULT false,
  p_colours           jsonb                         DEFAULT NULL,
  p_every_colour      boolean                       DEFAULT false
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
    entries.sculpt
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

REVOKE ALL ON FUNCTION public.keyset_results(text, text, text, text, text, public.user_keyset_category, text[], text[], text[], boolean, boolean, public.user_keyset_category[], text[], boolean, boolean, boolean, jsonb, boolean) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.keyset_results(text, text, text, text, text, public.user_keyset_category, text[], text[], text[], boolean, boolean, public.user_keyset_category[], text[], boolean, boolean, boolean, jsonb, boolean) TO anon, authenticated, postgres, service_role;
CREATE OR REPLACE FUNCTION private.set_keyset_updated_at()
  RETURNS TRIGGER
  LANGUAGE plpgsql
  SET search_path TO ''
  AS $function$
BEGIN
  IF pg_catalog.pg_trigger_depth() > 1 THEN
    RETURN NEW;
  END IF;

  IF ROW(NEW.id, NEW.created_at, NEW.profile, NEW.colorway, NEW.ic_date,
    NEW.gb_launch, NEW.gb_end, NEW.status_override, NEW.thumbnail, NEW.manufacturer,
    NEW.details, NEW.sales_graph, NEW.notes, NEW.shipped, NEW.revision,
    NEW.eta, NEW.eta_precision, NEW.ship_date, NEW.ship_date_precision,
    NEW.original_eta, NEW.original_eta_precision, NEW.seed_color,
    NEW.supplemental_images, NEW.gb_launch_precision, NEW.short_id, NEW.sculpt)
    IS DISTINCT FROM
    ROW(OLD.id, OLD.created_at, OLD.profile, OLD.colorway, OLD.ic_date,
    OLD.gb_launch, OLD.gb_end, OLD.status_override, OLD.thumbnail, OLD.manufacturer,
    OLD.details, OLD.sales_graph, OLD.notes, OLD.shipped, OLD.revision,
    OLD.eta, OLD.eta_precision, OLD.ship_date, OLD.ship_date_precision,
    OLD.original_eta, OLD.original_eta_precision, OLD.seed_color,
    OLD.supplemental_images, OLD.gb_launch_precision, OLD.short_id, OLD.sculpt) THEN
    NEW.updated_at := GREATEST(OLD.updated_at, pg_catalog.clock_timestamp());
  ELSE
    NEW.updated_at := OLD.updated_at;
  END IF;
  RETURN NEW;
END;
$function$;
REVOKE ALL ON FUNCTION "public"."search_keysets"(text) FROM PUBLIC;

GRANT EXECUTE ON FUNCTION "public"."search_keysets"(text) TO "anon", "authenticated";

REVOKE ALL ON FUNCTION "public"."search_keysets"(text) FROM "postgres";

GRANT EXECUTE ON FUNCTION "public"."search_keysets"(text) TO "postgres";

GRANT EXECUTE ON FUNCTION "public"."search_keysets"(text) TO "service_role";

GRANT EXECUTE ON FUNCTION "public"."sort_designer"(public.keysets_with_status) TO PUBLIC, "anon", "authenticated";

REVOKE ALL ON FUNCTION "public"."sort_designer"(public.keysets_with_status) FROM "postgres";

GRANT EXECUTE ON FUNCTION "public"."sort_designer"(public.keysets_with_status) TO "postgres";

GRANT EXECUTE ON FUNCTION "public"."sort_designer"(public.keysets_with_status) TO "service_role";

REVOKE ALL ON TABLE "public"."keyset_result_entries" FROM "anon";

GRANT SELECT ON TABLE "public"."keyset_result_entries" TO "anon";

REVOKE ALL ON TABLE "public"."keyset_result_entries" FROM "authenticated";

GRANT SELECT ON TABLE "public"."keyset_result_entries" TO "authenticated";

REVOKE ALL ON TABLE "public"."keyset_result_entries" FROM "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."keyset_result_entries" TO "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."keyset_result_entries" TO "service_role";

REVOKE ALL ON TABLE "public"."keysets_with_status" FROM "anon";

GRANT SELECT ON TABLE "public"."keysets_with_status" TO "anon";

REVOKE ALL ON TABLE "public"."keysets_with_status" FROM "authenticated";

GRANT SELECT ON TABLE "public"."keysets_with_status" TO "authenticated";

REVOKE ALL ON TABLE "public"."keysets_with_status" FROM "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."keysets_with_status" TO "postgres";

REVOKE ALL ON TABLE "public"."keysets_with_status" FROM "service_role";

GRANT SELECT ON TABLE "public"."keysets_with_status" TO "service_role";

COMMIT;
