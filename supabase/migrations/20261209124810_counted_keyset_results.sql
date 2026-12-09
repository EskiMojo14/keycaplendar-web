SET local check_function_bodies = off;

DROP FUNCTION "public"."keyset_results"(text, text, text, text, text, public.user_keyset_category);

DROP VIEW "public"."keyset_result_entries";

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
    NULL::bigint AS group_count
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
  p_group_by text                        DEFAULT 'none'::text,
  p_sort_by  text                        DEFAULT 'name'::text,
  p_sort_dir text                        DEFAULT 'asc'::text,
  p_query    text                        DEFAULT NULL::text,
  p_tab      text                        DEFAULT 'archive'::text,
  p_category public.user_keyset_category DEFAULT NULL::public.user_keyset_category
)
  RETURNS SETOF public.keyset_result_entries
  LANGUAGE plpgsql
  STABLE
  SET search_path TO ''
  AS $function$
DECLARE
  membership_ids text[] := '{}';
BEGIN
  IF p_group_by IS NULL OR p_group_by NOT IN ('none', 'profile', 'designer', 'vendor', 'gb_launch', 'ic_date')
    OR p_sort_by IS NULL OR p_sort_by NOT IN ('name', 'designer', 'vendor', 'gb_launch', 'ic_date', 'relevance')
    OR p_sort_dir IS NULL OR p_sort_dir NOT IN ('asc', 'desc')
    OR p_tab IS NULL OR p_tab NOT IN ('calendar', 'live', 'ic', 'previous', 'timeline', 'archive')
    OR (p_sort_by = 'relevance' AND p_query IS NULL)
  THEN
    RAISE EXCEPTION 'Invalid keyset result selection' USING ERRCODE = '22023';
  END IF;
  IF p_category IS NOT NULL AND (SELECT auth.uid()) IS NULL THEN
    RAISE EXCEPTION 'Authentication is required to load saved sets' USING ERRCODE = '42501';
  END IF;
  -- Anonymous catalogue reads must not require access to the private membership table.
  IF (SELECT auth.uid()) IS NOT NULL THEN
    SELECT coalesce(array_agg(saved.keyset_id), '{}'::text[])
    INTO membership_ids
    FROM public.user_keysets AS saved
    WHERE saved.user_id = (SELECT auth.uid())
      AND saved.category = coalesce(p_category, 'hidden'::public.user_keyset_category);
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
    count(*) OVER (PARTITION BY entries.group_value) AS group_count
  FROM public.keyset_result_entries AS entries
  LEFT JOIN matches ON matches.id = entries.id
  WHERE entries.group_by = p_group_by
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

REVOKE ALL ON FUNCTION "public"."keyset_results"(text, text, text, text, text, public.user_keyset_category) FROM PUBLIC;

GRANT EXECUTE ON FUNCTION "public"."keyset_results"(text, text, text, text, text, public.user_keyset_category) TO "anon", "authenticated";

REVOKE ALL ON FUNCTION "public"."keyset_results"(text, text, text, text, text, public.user_keyset_category) FROM "postgres";

GRANT EXECUTE ON FUNCTION "public"."keyset_results"(text, text, text, text, text, public.user_keyset_category) TO "postgres";

GRANT EXECUTE ON FUNCTION "public"."keyset_results"(text, text, text, text, text, public.user_keyset_category) TO "service_role";

REVOKE ALL ON TABLE "public"."keyset_result_entries" FROM "anon";

GRANT SELECT ON TABLE "public"."keyset_result_entries" TO "anon";

REVOKE ALL ON TABLE "public"."keyset_result_entries" FROM "authenticated";

GRANT SELECT ON TABLE "public"."keyset_result_entries" TO "authenticated";

REVOKE ALL ON TABLE "public"."keyset_result_entries" FROM "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."keyset_result_entries" TO "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."keyset_result_entries" TO "service_role";

