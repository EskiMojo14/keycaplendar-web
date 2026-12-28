-- Bought becomes an ordinary private collection, which people can rename,
-- share, split, or delete.

-- Held legacy saved sets still record what the legacy site called bought.
CREATE TYPE private.legacy_user_keyset_category AS ENUM (
  'favorites',
  'bought',
  'hidden'
);

ALTER TABLE private.legacy_user_keysets
  ALTER COLUMN category TYPE private.legacy_user_keyset_category
  USING category::text::private.legacy_user_keyset_category;

-- Adds keysets to an account's "Bought" collection. Names are not unique, so
-- the oldest is used. If it was renamed or deleted, another is created.
CREATE FUNCTION private.add_to_bought_collection(p_user_id uuid, p_keyset_ids text[])
  RETURNS void
  LANGUAGE plpgsql
  SET search_path TO ''
  AS $function$
DECLARE
  bought_id uuid;
BEGIN
  SELECT collection.id INTO bought_id
  FROM public.collections AS collection
  WHERE collection.user_id = p_user_id
    AND collection.name = 'Bought'
  ORDER BY collection.created_at, collection.id
  LIMIT 1;

  IF bought_id IS NULL THEN
    INSERT INTO public.collections (user_id, name, icon)
    VALUES (p_user_id, 'Bought', 'shopping_cart')
    RETURNING id INTO bought_id;
  END IF;

  INSERT INTO public.collection_keysets (collection_id, keyset_id)
  SELECT bought_id, keyset_id
  FROM pg_catalog.unnest(p_keyset_ids) AS keyset_id
  ON CONFLICT DO NOTHING;
END;
$function$;

REVOKE ALL ON FUNCTION private.add_to_bought_collection(uuid, text[]) FROM PUBLIC, anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION private.route_legacy_user_keyset()
  RETURNS TRIGGER
  LANGUAGE plpgsql
  SECURITY DEFINER
  SET search_path TO ''
  AS $function$
DECLARE
  owner_id uuid;
BEGIN
  IF EXISTS (
    SELECT 1 FROM private.legacy_user_keysets AS held
    WHERE held.email = NEW.email
      AND held.keyset_id = NEW.keyset_id
      AND held.category = NEW.category
  ) THEN
    RETURN NEW;
  END IF;

  SELECT u.id INTO owner_id
  FROM auth.users AS u
  WHERE pg_catalog.lower(u.email) = NEW.email
  ORDER BY u.created_at
  LIMIT 1;

  IF owner_id IS NULL THEN
    RETURN NEW;
  END IF;

  IF NEW.category = 'bought' THEN
    PERFORM private.add_to_bought_collection(owner_id, ARRAY[NEW.keyset_id]);
  ELSE
    INSERT INTO public.user_keysets (user_id, keyset_id, category)
    VALUES (owner_id, NEW.keyset_id, NEW.category::text::public.user_keyset_category)
    ON CONFLICT DO NOTHING;
  END IF;

  NEW.claimed_at := pg_catalog.now();
  RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION private.claim_legacy_user_keysets()
  RETURNS TRIGGER
  LANGUAGE plpgsql
  SECURITY DEFINER
  SET search_path TO ''
  AS $function$
DECLARE
  bought_ids text[];
BEGIN
  WITH claimed AS (
    UPDATE private.legacy_user_keysets
    SET claimed_at = pg_catalog.now()
    WHERE email = pg_catalog.lower(pg_catalog.btrim(NEW.email))
      AND claimed_at IS NULL
    RETURNING keyset_id, category
  ), saved AS (
    INSERT INTO public.user_keysets (user_id, keyset_id, category)
    SELECT NEW.id, claimed.keyset_id, claimed.category::text::public.user_keyset_category
    FROM claimed
    WHERE claimed.category <> 'bought'
    ON CONFLICT DO NOTHING
  )
  SELECT pg_catalog.array_agg(claimed.keyset_id)
  INTO bought_ids
  FROM claimed
  WHERE claimed.category = 'bought';

  IF bought_ids IS NOT NULL THEN
    PERFORM private.add_to_bought_collection(NEW.id, bought_ids);
  END IF;

  RETURN NULL;
END;
$function$;

-- Move existing bought sets, keeping when each was saved. As in
-- add_to_bought_collection, use the oldest "Bought" collection if there is one.
WITH owners AS (
  SELECT DISTINCT saved.user_id
  FROM public.user_keysets AS saved
  WHERE saved.category = 'bought'
), existing AS (
  SELECT DISTINCT ON (collection.user_id) collection.id, collection.user_id
  FROM public.collections AS collection
  JOIN owners ON owners.user_id = collection.user_id
  WHERE collection.name = 'Bought'
  ORDER BY collection.user_id, collection.created_at, collection.id
), created AS (
  INSERT INTO public.collections (user_id, name, icon)
  SELECT owners.user_id, 'Bought', 'shopping_cart'::public.collection_icon
  FROM owners
  WHERE NOT EXISTS (
    SELECT 1 FROM existing WHERE existing.user_id = owners.user_id
  )
  RETURNING id, user_id
), targets AS (
  SELECT id, user_id FROM existing
  UNION ALL
  SELECT id, user_id FROM created
)
INSERT INTO public.collection_keysets (collection_id, keyset_id, created_at)
SELECT targets.id, saved.keyset_id, saved.created_at
FROM targets
JOIN public.user_keysets AS saved ON saved.user_id = targets.user_id
WHERE saved.category = 'bought'
ON CONFLICT DO NOTHING;

DELETE FROM public.user_keysets WHERE category = 'bought';

-- An enum value cannot be dropped, so replace the type. The function that takes
-- it is otherwise unchanged.
DROP FUNCTION public.keyset_results(text, text, text, text, text, public.user_keyset_category, text[], text[], text[], boolean, boolean, text[], boolean, boolean, boolean, jsonb, text, text[], boolean, boolean, text, text);

ALTER TYPE public.user_keyset_category RENAME TO user_keyset_category_with_bought;

CREATE TYPE public.user_keyset_category AS ENUM (
  'favorites',
  'hidden'
);

ALTER TABLE public.user_keysets
  ALTER COLUMN category TYPE public.user_keyset_category
  USING category::text::public.user_keyset_category;

DROP TYPE public.user_keyset_category_with_bought;

GRANT USAGE ON TYPE public.user_keyset_category TO authenticated, service_role;

CREATE FUNCTION public.keyset_results(p_group_by text DEFAULT 'none'::text, p_sort_by text DEFAULT 'name'::text, p_sort_dir text DEFAULT 'asc'::text, p_query text DEFAULT NULL::text, p_tab text DEFAULT 'archive'::text, p_category user_keyset_category DEFAULT NULL::user_keyset_category, p_profiles text[] DEFAULT NULL::text[], p_vendors text[] DEFAULT NULL::text[], p_regions text[] DEFAULT NULL::text[], p_shipped boolean DEFAULT NULL::boolean, p_cherry boolean DEFAULT NULL::boolean, p_designers text[] DEFAULT NULL::text[], p_exclude_designers boolean DEFAULT false, p_exclude_regions boolean DEFAULT false, p_exclude_vendors boolean DEFAULT false, p_colours jsonb DEFAULT NULL::jsonb, p_colour_match text DEFAULT 'some'::text, p_materials text[] DEFAULT NULL::text[], p_exclude_profiles boolean DEFAULT false, p_exclude_materials boolean DEFAULT false, p_collection text DEFAULT NULL::text, p_share_token text DEFAULT NULL::text)
 RETURNS SETOF keyset_result_entries
 LANGUAGE plpgsql
 STABLE
 SET search_path TO ''
AS $function$
DECLARE
  membership_ids text[] := '{}';
  collection_ids text[] := '{}';
BEGIN
  IF p_group_by IS NULL OR p_group_by NOT IN ('none', 'profile', 'designer', 'vendor', 'gb_launch', 'ic_date')
    OR p_sort_by IS NULL OR p_sort_by NOT IN ('name', 'designer', 'vendor', 'gb_launch', 'gb_end', 'ic_date', 'relevance')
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
    entries.id;
END;
$function$;

REVOKE ALL ON FUNCTION public.keyset_results(text, text, text, text, text, public.user_keyset_category, text[], text[], text[], boolean, boolean, text[], boolean, boolean, boolean, jsonb, text, text[], boolean, boolean, text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.keyset_results(text, text, text, text, text, public.user_keyset_category, text[], text[], text[], boolean, boolean, text[], boolean, boolean, boolean, jsonb, text, text[], boolean, boolean, text, text) TO anon, authenticated, postgres, service_role;
