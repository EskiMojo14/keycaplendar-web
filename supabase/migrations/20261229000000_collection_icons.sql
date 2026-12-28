-- Lets people tell their collections apart. The values are Material Symbols
-- names, limited to the ones the app offers and includes in its font.
CREATE TYPE public.collection_icon AS ENUM (
  'collections_bookmark',
  'shopping_cart',
  'redeem',
  'local_shipping',
  'inventory_2',
  'keyboard',
  'savings',
  'palette'
);

ALTER TABLE public.collections
  ADD COLUMN icon public.collection_icon NOT NULL DEFAULT 'collections_bookmark';

DROP FUNCTION public.shared_collection(text);

CREATE FUNCTION public.shared_collection(p_token text)
 RETURNS TABLE(name text, icon public.collection_icon, keyset_ids text[], creator_name text, creator_avatar_url text, creator_avatar_path text, creator_avatar_color public.avatar_color)
 LANGUAGE sql
 STABLE
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
  SELECT
    collection.name,
    collection.icon,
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

REVOKE ALL ON FUNCTION public.shared_collection(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.shared_collection(text) TO anon, authenticated, service_role;
