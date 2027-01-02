SET LOCAL lock_timeout = '5s';

-- A collection with a deletion time is hidden from its owner, who can restore it
-- until the job at the end of this migration removes it.
ALTER TABLE public.collections ADD COLUMN deleted_at timestamptz;
CREATE INDEX collections_deleted_at_idx ON public.collections USING btree (deleted_at)
  WHERE deleted_at IS NOT NULL;

-- The policies of collection_keysets look collections up as the caller, so these
-- hide and protect a deleted collection's items too.
ALTER POLICY collections_select_own ON public.collections
  USING (user_id = (SELECT auth.uid()) AND deleted_at IS NULL);
ALTER POLICY collections_insert_own ON public.collections
  WITH CHECK (user_id = (SELECT auth.uid()) AND deleted_at IS NULL);
-- Checking the deletion time leaves delete_collection and restore_collection as the
-- only ways to change it.
ALTER POLICY collections_update_own ON public.collections
  USING (user_id = (SELECT auth.uid()) AND deleted_at IS NULL)
  WITH CHECK (user_id = (SELECT auth.uid()) AND deleted_at IS NULL);
DROP POLICY collections_delete_own ON public.collections;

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
  WHERE collection.share_token = p_token AND collection.deleted_at IS NULL;
$function$;

-- Adds keysets to an account's "Bought" collection. Names are not unique, so
-- the oldest is used. If it was renamed or deleted, another is created.
CREATE OR REPLACE FUNCTION private.add_to_bought_collection(p_user_id uuid, p_keyset_ids text[])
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
    AND collection.deleted_at IS NULL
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

CREATE FUNCTION public.delete_collection(p_id uuid)
  RETURNS void
  LANGUAGE plpgsql
  SECURITY DEFINER
  SET search_path TO ''
  AS $function$
BEGIN
  UPDATE public.collections SET deleted_at = pg_catalog.now()
  WHERE id = p_id AND user_id = (SELECT auth.uid()) AND deleted_at IS NULL;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'The collection does not exist' USING ERRCODE = 'P0002';
  END IF;
END;
$function$;

-- Refuses after a day even if the job hasn't removed the collection yet.
CREATE FUNCTION public.restore_collection(p_id uuid)
  RETURNS void
  LANGUAGE plpgsql
  SECURITY DEFINER
  SET search_path TO ''
  AS $function$
BEGIN
  UPDATE public.collections SET deleted_at = NULL
  WHERE id = p_id AND user_id = (SELECT auth.uid())
    AND deleted_at > pg_catalog.now() - interval '1 day';
  IF NOT FOUND THEN
    RAISE EXCEPTION 'The deletion can no longer be undone' USING ERRCODE = 'P0002';
  END IF;
END;
$function$;

REVOKE ALL ON FUNCTION public.delete_collection(uuid) FROM PUBLIC, anon, authenticated, service_role;
REVOKE ALL ON FUNCTION public.restore_collection(uuid) FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.delete_collection(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.restore_collection(uuid) TO authenticated;

-- Foreign keys remove each collection's items.
SELECT cron.schedule(
  'remove-deleted-collections',
  '27 * * * *',
  $job$DELETE FROM public.collections WHERE deleted_at <= pg_catalog.now() - interval '1 day'$job$
);
