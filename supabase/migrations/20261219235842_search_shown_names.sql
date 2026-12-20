-- Search matches the names keysets show: headings name a material that differs
-- from the profile's default, and both headings and names give the revision.
CREATE OR REPLACE FUNCTION public.search_keysets(p_query text)
 RETURNS SETOF keysets_with_status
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
      -- Every form of the name a keyset shows: with or without its material,
      -- as headings name it, and with or without its revision.
      ARRAY(
        SELECT DISTINCT lower(concat_ws(' ', keysets.profile, material, keysets.colorway, revision))
        FROM unnest(ARRAY[NULL, keysets.non_default_material]) AS material,
          unnest(ARRAY[NULL, keysets.revision]) AS revision
      ) AS names,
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
          -- The rest may also give the material and revision, as headings do.
          AND strpos(
            lower(concat_ws(' ', keysets.non_default_material, keysets.colorway, keysets.revision)),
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
        WHEN matches.term IN (matches.profile, matches.colorway)
          OR matches.term = ANY (matches.names) THEN 0
        WHEN strpos(matches.colorway, matches.term) = 1
          OR EXISTS (SELECT 1 FROM unnest(matches.names) AS name WHERE strpos(name, matches.term) = 1)
          THEN 1
        WHEN strpos(matches.profile, matches.term) > 0
          OR EXISTS (SELECT 1 FROM unnest(matches.names) AS name WHERE strpos(name, matches.term) > 0)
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
            OR EXISTS (
              SELECT 1 FROM unnest(matches.names) AS name
              WHERE CASE WHEN length(name) <= 255
                AND abs(length(matches.term) - length(name)) <= 1
                THEN extensions.levenshtein_less_equal(matches.term, name, 1) <= 1
                ELSE false END
            )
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
