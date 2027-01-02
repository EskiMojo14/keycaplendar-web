SET LOCAL lock_timeout = '5s';

-- A keyset with a deletion time is hidden from everyone, and can be restored
-- until the job at the end of this migration removes it.
ALTER TABLE public.keysets ADD COLUMN deleted_at timestamptz;
CREATE INDEX keysets_deleted_at_idx ON public.keysets USING btree (deleted_at)
  WHERE deleted_at IS NOT NULL;

ALTER POLICY "Public read access" ON public.keysets
  USING (deleted_at IS NULL);

-- Designers can edit their own keysets, but checking the deletion time here leaves
-- delete_keyset and restore_keyset as the only ways to change it.
ALTER POLICY "Editors and designers can update keysets" ON public.keysets
  USING (
    deleted_at IS NULL AND (
      (SELECT private.has_any_role(ARRAY['admin', 'editor']::private.app_role[]))
      OR (SELECT private.is_keyset_designer(id))
    )
  )
  WITH CHECK (
    deleted_at IS NULL AND (
      (SELECT private.has_any_role(ARRAY['admin', 'editor']::private.app_role[]))
      OR (SELECT private.is_keyset_designer(id))
    )
  );
DROP POLICY "Editors and designers can delete keysets" ON public.keysets;

-- These run as their owner because policies hide the deleted keysets themselves.
-- Policies call them in a subquery, so each runs once per query, not once per row.
CREATE FUNCTION private.deleted_keyset_ids()
  RETURNS text[]
  LANGUAGE sql
  STABLE SECURITY DEFINER
  SET search_path TO ''
  AS $function$
  SELECT ARRAY(SELECT id FROM public.keysets WHERE deleted_at IS NOT NULL);
$function$;

CREATE FUNCTION private.deleted_listing_ids()
  RETURNS bigint[]
  LANGUAGE sql
  STABLE SECURITY DEFINER
  SET search_path TO ''
  AS $function$
  SELECT ARRAY(
    SELECT listing.listing_id
    FROM public.listings AS listing
    JOIN public.keysets AS keyset ON keyset.id = listing.keyset_id
    WHERE keyset.deleted_at IS NOT NULL
  );
$function$;

REVOKE ALL ON FUNCTION private.deleted_keyset_ids() FROM PUBLIC, anon, authenticated, service_role;
REVOKE ALL ON FUNCTION private.deleted_listing_ids() FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION private.deleted_keyset_ids() TO anon, authenticated;
GRANT EXECUTE ON FUNCTION private.deleted_listing_ids() TO anon, authenticated;

-- Hides everything attached to a deleted keyset, so that counts leave it out too.
ALTER POLICY "Public read access" ON public.designs
  USING (keyset_id <> ALL ((SELECT private.deleted_keyset_ids())::text[]));
ALTER POLICY "Public read access" ON public.keyset_colors
  USING (keyset_id <> ALL ((SELECT private.deleted_keyset_ids())::text[]));
ALTER POLICY "Public read access" ON public.listings
  USING (keyset_id <> ALL ((SELECT private.deleted_keyset_ids())::text[]));
ALTER POLICY "Public read access" ON public.kit_prices
  USING (keyset_id <> ALL ((SELECT private.deleted_keyset_ids())::text[]));
ALTER POLICY "Public read access" ON public.sales_images
  USING (keyset_id <> ALL ((SELECT private.deleted_keyset_ids())::text[]));
ALTER POLICY "Public read access" ON public.listing_regions
  USING (listing_id <> ALL ((SELECT private.deleted_listing_ids())::bigint[]));
ALTER POLICY user_keysets_select_own ON public.user_keysets
  USING (
    user_id = (SELECT auth.uid())
    AND keyset_id <> ALL ((SELECT private.deleted_keyset_ids())::text[])
  );
ALTER POLICY collection_keysets_select_own ON public.collection_keysets
  USING (
    collection_id IN (SELECT id FROM public.collections WHERE user_id = (SELECT auth.uid()))
    AND keyset_id <> ALL ((SELECT private.deleted_keyset_ids())::text[])
  );
-- An issue can be about a vendor or designer instead, which leaves both IDs null.
ALTER POLICY "Editors and admins can read catalog review issues" ON public.catalog_review_issues
  USING (
    (SELECT private.has_any_role(ARRAY['admin', 'editor']::private.app_role[]))
    AND (keyset_id = ANY ((SELECT private.deleted_keyset_ids())::text[])) IS NOT TRUE
    AND (listing_id = ANY ((SELECT private.deleted_listing_ids())::bigint[])) IS NOT TRUE
  );

-- The next two functions run as their owner, so policies don't filter their rows.
CREATE OR REPLACE FUNCTION public.shared_collection(p_token text)
 RETURNS TABLE(name text, icon collection_icon, keyset_ids text[], creator_name text, creator_avatar_url text, creator_avatar_path text, creator_avatar_color avatar_color)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  SELECT
    collection.name,
    collection.icon,
    ARRAY(
      SELECT item.keyset_id
      FROM public.collection_keysets AS item
      JOIN public.keysets AS keyset ON keyset.id = item.keyset_id
      WHERE item.collection_id = collection.id AND keyset.deleted_at IS NULL
      ORDER BY item.keyset_id
    ),
    metadata.display_name,
    CASE WHEN metadata.display_name IS NOT NULL AND metadata.avatar_source = 'provider'
      THEN nullif(btrim(owner.raw_user_meta_data->>'avatar_url'), '')
    END,
    CASE WHEN metadata.display_name IS NOT NULL THEN metadata.avatar_path END,
    metadata.avatar_color
  FROM public.collections AS collection
  JOIN auth.users AS owner ON owner.id = collection.user_id
  LEFT JOIN public.user_metadata AS metadata ON metadata.user_id = collection.user_id
  WHERE collection.share_token = p_token;
$function$;

-- can_delete still counts deleted keysets, because restoring one needs its designer.
CREATE OR REPLACE FUNCTION private.designer_management_list_private()
 RETURNS TABLE(username text, created_at timestamp with time zone, keyset_count bigint, can_delete boolean)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
BEGIN
  IF (SELECT auth.uid()) IS NULL
     OR NOT private.has_any_role(ARRAY['admin', 'editor']::private.app_role[]) THEN
    RAISE EXCEPTION 'Only editors and admins can manage designers' USING ERRCODE = '42501';
  END IF;

  RETURN QUERY
  SELECT d.username, d.created_at, count(keyset.id),
    NOT EXISTS (
      SELECT 1 FROM private.designer_users AS link
      WHERE link.designer_username = d.username
    ) AND NOT EXISTS (
      SELECT 1 FROM public.designs AS own
      WHERE own.designer_name = d.username
        AND NOT EXISTS (
          SELECT 1 FROM public.designs AS other
          WHERE other.keyset_id = own.keyset_id AND other.designer_name <> d.username
        )
    )
  FROM public.designers AS d
  LEFT JOIN public.designs AS assignment ON assignment.designer_name = d.username
  LEFT JOIN public.keysets AS keyset
    ON keyset.id = assignment.keyset_id AND keyset.deleted_at IS NULL
  GROUP BY d.username, d.created_at;
END;
$function$;

CREATE FUNCTION public.delete_keyset(p_id text)
  RETURNS void
  LANGUAGE plpgsql
  SECURITY DEFINER
  SET search_path TO ''
  AS $function$
BEGIN
  IF NOT private.has_any_role(ARRAY['admin', 'editor']::private.app_role[]) THEN
    RAISE EXCEPTION 'Only editors can delete keysets' USING ERRCODE = '42501';
  END IF;

  UPDATE public.keysets SET deleted_at = pg_catalog.now()
  WHERE id = p_id AND deleted_at IS NULL;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'The keyset does not exist' USING ERRCODE = 'P0002';
  END IF;
END;
$function$;

-- Refuses after a day even if the job hasn't removed the keyset yet.
CREATE FUNCTION public.restore_keyset(p_id text)
  RETURNS void
  LANGUAGE plpgsql
  SECURITY DEFINER
  SET search_path TO ''
  AS $function$
BEGIN
  IF NOT private.has_any_role(ARRAY['admin', 'editor']::private.app_role[]) THEN
    RAISE EXCEPTION 'Only editors can restore keysets' USING ERRCODE = '42501';
  END IF;

  UPDATE public.keysets SET deleted_at = NULL
  WHERE id = p_id AND deleted_at > pg_catalog.now() - interval '1 day';
  IF NOT FOUND THEN
    RAISE EXCEPTION 'The deletion can no longer be undone' USING ERRCODE = 'P0002';
  END IF;
END;
$function$;

REVOKE ALL ON FUNCTION public.delete_keyset(text) FROM PUBLIC, anon, authenticated, service_role;
REVOKE ALL ON FUNCTION public.restore_keyset(text) FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.delete_keyset(text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.restore_keyset(text) TO authenticated;

-- Foreign keys remove everything attached to each keyset.
CREATE EXTENSION IF NOT EXISTS pg_cron WITH SCHEMA pg_catalog;
SELECT cron.schedule(
  'remove-deleted-keysets',
  '17 * * * *',
  $job$DELETE FROM public.keysets WHERE deleted_at <= pg_catalog.now() - interval '1 day'$job$
);
