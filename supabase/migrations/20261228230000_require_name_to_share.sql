-- Shared collections only show a name their owner chose, never their sign-in
-- provider's. The creator is anonymous, without a picture, if that name is
-- later removed, such as when an admin resets the profile.
CREATE OR REPLACE FUNCTION public.shared_collection(p_token text)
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

-- Checked only when a collection gets a token, so removing a name later doesn't
-- stop its owner from renaming or deleting collections they already share.
CREATE FUNCTION private.require_name_to_share_collection()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM public.user_metadata AS metadata
    WHERE metadata.user_id = NEW.user_id AND metadata.display_name IS NOT NULL
  ) THEN
    RAISE EXCEPTION 'A display name is required to share a collection' USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END;
$function$;

REVOKE ALL ON FUNCTION private.require_name_to_share_collection() FROM PUBLIC;

CREATE TRIGGER require_name_to_share_collection
  BEFORE INSERT OR UPDATE OF share_token ON public.collections
  FOR EACH ROW
  WHEN (NEW.share_token IS NOT NULL)
  EXECUTE FUNCTION private.require_name_to_share_collection();
