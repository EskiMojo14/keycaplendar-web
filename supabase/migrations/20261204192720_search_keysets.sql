SET local check_function_bodies = off;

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
  )
  SELECT (matches.keysets).*
  FROM matches
  WHERE strpos(matches.profile, matches.term) > 0
    OR strpos(matches.colorway, matches.term) > 0
    OR matches.split_name_match
    OR strpos(lower((matches.keysets).id), matches.term) > 0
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
    )
  ORDER BY
    CASE
      WHEN matches.term IN (matches.full_name, matches.profile, matches.colorway) THEN 0
      WHEN strpos(matches.full_name, matches.term) = 1
        OR strpos(matches.colorway, matches.term) = 1 THEN 1
      WHEN strpos(matches.profile, matches.term) > 0
        OR strpos(matches.colorway, matches.term) > 0
        OR matches.split_name_match THEN 2
      ELSE 3
    END,
    matches.full_name,
    (matches.keysets).id;
$function$;

REVOKE ALL ON FUNCTION "public"."search_keysets"(text) FROM PUBLIC;

GRANT EXECUTE ON FUNCTION "public"."search_keysets"(text) TO "anon", "authenticated";

REVOKE ALL ON FUNCTION "public"."search_keysets"(text) FROM "postgres";

GRANT EXECUTE ON FUNCTION "public"."search_keysets"(text) TO "postgres";

GRANT EXECUTE ON FUNCTION "public"."search_keysets"(text) TO "service_role";

