CREATE TABLE private.keyset_create_requests (
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  request_id uuid NOT NULL,
  fingerprint text NOT NULL,
  keyset_id text NOT NULL REFERENCES public.keysets(id) ON DELETE CASCADE,
  PRIMARY KEY (user_id, request_id)
);

ALTER TABLE private.keyset_create_requests ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Editors can read their keyset create requests"
  ON private.keyset_create_requests FOR SELECT TO authenticated
  USING (
    user_id = (SELECT auth.uid())
    AND (SELECT private.has_any_role(ARRAY['admin', 'editor']::private.app_role[]))
  );
CREATE POLICY "Editors can record their keyset create requests"
  ON private.keyset_create_requests FOR INSERT TO authenticated
  WITH CHECK (
    user_id = (SELECT auth.uid())
    AND (SELECT private.has_any_role(ARRAY['admin', 'editor']::private.app_role[]))
  );
GRANT SELECT, INSERT ON private.keyset_create_requests TO authenticated;

CREATE FUNCTION public.create_keyset_form_idempotent(
  p_form jsonb,
  p_request_id uuid,
  p_fingerprint text
)
RETURNS TABLE (keyset_id text, created boolean)
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $function$
DECLARE
  caller uuid := auth.uid();
  previous private.keyset_create_requests;
  saved_id text;
BEGIN
  IF caller IS NULL OR NOT private.has_any_role(ARRAY['admin', 'editor']::private.app_role[]) THEN
    RAISE EXCEPTION 'Editor access required' USING ERRCODE = '42501';
  END IF;
  IF p_request_id IS NULL OR p_fingerprint IS NULL OR p_fingerprint !~ '^[0-9a-f]{64}$' THEN
    RAISE EXCEPTION 'A valid create request is required' USING ERRCODE = '22023';
  END IF;

  PERFORM pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended('keyset-create:' || caller::text || ':' || p_request_id::text, 0)
  );
  SELECT request.* INTO previous
  FROM private.keyset_create_requests AS request
  WHERE request.user_id = caller AND request.request_id = p_request_id;
  IF FOUND THEN
    IF previous.fingerprint <> p_fingerprint THEN
      RAISE EXCEPTION 'The original create request may already have saved'
        USING ERRCODE = 'P0001';
    END IF;
    RETURN QUERY SELECT previous.keyset_id, false;
    RETURN;
  END IF;

  saved_id := private.save_keyset_form(p_form, NULL);
  INSERT INTO private.keyset_create_requests (user_id, request_id, fingerprint, keyset_id)
  VALUES (caller, p_request_id, p_fingerprint, saved_id);
  RETURN QUERY SELECT saved_id, true;
END;
$function$;

REVOKE ALL ON FUNCTION public.create_keyset_form_idempotent(jsonb, uuid, text)
  FROM PUBLIC, anon, service_role;
GRANT EXECUTE ON FUNCTION public.create_keyset_form_idempotent(jsonb, uuid, text)
  TO authenticated;