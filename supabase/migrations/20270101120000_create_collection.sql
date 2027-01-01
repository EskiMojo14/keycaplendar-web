-- Creates a collection together with its first keyset, so a failure cannot leave
-- an empty collection behind. Runs as the caller, whose row-level security applies.
CREATE FUNCTION public.create_collection(
  p_name text,
  p_icon public.collection_icon,
  p_share_token text DEFAULT NULL,
  p_keyset_id text DEFAULT NULL
)
  RETURNS uuid
  LANGUAGE plpgsql
  SET search_path TO ''
  AS $function$
DECLARE
  created_id uuid;
BEGIN
  INSERT INTO public.collections (name, icon, share_token)
  VALUES (p_name, p_icon, p_share_token)
  RETURNING id INTO created_id;

  IF p_keyset_id IS NOT NULL THEN
    INSERT INTO public.collection_keysets (collection_id, keyset_id)
    VALUES (created_id, p_keyset_id);
  END IF;

  RETURN created_id;
END;
$function$;

REVOKE ALL ON FUNCTION public.create_collection(text, public.collection_icon, text, text) FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.create_collection(text, public.collection_icon, text, text) TO authenticated;
