ALTER TABLE private.keyset_create_requests
  DROP CONSTRAINT keyset_create_requests_keyset_id_fkey,
  ADD CONSTRAINT keyset_create_requests_keyset_id_fkey
    FOREIGN KEY (keyset_id) REFERENCES public.keysets(id)
    ON UPDATE CASCADE ON DELETE CASCADE;

CREATE INDEX keyset_create_requests_keyset_id_idx
  ON private.keyset_create_requests (keyset_id);

CREATE FUNCTION public.keyset_create_result(p_request_id uuid, p_fingerprint text)
RETURNS TABLE (keyset_id text)
LANGUAGE plpgsql
STABLE
SECURITY INVOKER
SET search_path = ''
AS $function$
DECLARE
  caller uuid := auth.uid();
  previous private.keyset_create_requests;
BEGIN
  IF caller IS NULL OR NOT private.has_any_role(ARRAY['admin', 'editor']::private.app_role[]) THEN
    RAISE EXCEPTION 'Editor access required' USING ERRCODE = '42501';
  END IF;
  IF p_request_id IS NULL OR p_fingerprint IS NULL OR p_fingerprint !~ '^[0-9a-f]{64}$' THEN
    RAISE EXCEPTION 'A valid create request is required' USING ERRCODE = '22023';
  END IF;

  SELECT request.* INTO previous
  FROM private.keyset_create_requests AS request
  WHERE request.user_id = caller AND request.request_id = p_request_id;
  IF NOT FOUND THEN
    RETURN;
  END IF;
  IF previous.fingerprint <> p_fingerprint THEN
    RAISE EXCEPTION 'The original create request may already have saved'
      USING ERRCODE = 'P0001';
  END IF;
  RETURN QUERY SELECT previous.keyset_id;
END;
$function$;

REVOKE ALL ON FUNCTION public.keyset_create_result(uuid, text)
  FROM PUBLIC, anon, service_role;
GRANT EXECUTE ON FUNCTION public.keyset_create_result(uuid, text)
  TO authenticated;