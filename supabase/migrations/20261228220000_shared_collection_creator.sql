-- Shared collections now say who made them. Owners are shown a preview before
-- sharing. The name and picture follow the same precedence as the app: the
-- owner's own choices, then their sign-in provider's. The email address is
-- never returned, so an owner without a name has a null creator_name.
DROP FUNCTION public.shared_collection(text);

CREATE FUNCTION public.shared_collection(p_token text)
 RETURNS TABLE(name text, keyset_ids text[], creator_name text, creator_avatar_url text, creator_avatar_path text, creator_avatar_color public.avatar_color)
 LANGUAGE sql
 STABLE
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
  SELECT
    collection.name,
    ARRAY(
      SELECT item.keyset_id
      FROM public.collection_keysets AS item
      WHERE item.collection_id = collection.id
      ORDER BY item.keyset_id
    ),
    coalesce(
      metadata.display_name,
      nullif(btrim(owner.raw_user_meta_data->>'full_name'), ''),
      nullif(btrim(owner.raw_user_meta_data->>'name'), ''),
      nullif(btrim(owner.raw_user_meta_data->>'user_name'), '')
    ),
    CASE WHEN coalesce(metadata.avatar_source, 'provider') = 'provider'
      THEN nullif(btrim(owner.raw_user_meta_data->>'avatar_url'), '')
    END,
    metadata.avatar_path,
    metadata.avatar_color
  FROM public.collections AS collection
  JOIN auth.users AS owner ON owner.id = collection.user_id
  LEFT JOIN public.user_metadata AS metadata ON metadata.user_id = collection.user_id
  WHERE collection.share_token = p_token;
$function$;

REVOKE ALL ON FUNCTION public.shared_collection(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.shared_collection(text) TO anon, authenticated, service_role;
