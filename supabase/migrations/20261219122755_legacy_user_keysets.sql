-- Saved sets from the legacy site, held by email address until an account
-- with that address exists. Saved sets are not sensitive, so matching on the
-- address alone is enough; no confirmation is required.
CREATE TABLE private.legacy_user_keysets (
  email     text                        NOT NULL,
  keyset_id text                        NOT NULL,
  category  public.user_keyset_category NOT NULL,
  CONSTRAINT legacy_user_keysets_pkey PRIMARY KEY (email, keyset_id, category),
  CONSTRAINT legacy_user_keysets_email_normalised CHECK (email = pg_catalog.lower(pg_catalog.btrim(email)) AND email <> ''),
  CONSTRAINT legacy_user_keysets_keyset_id_fkey FOREIGN KEY (keyset_id) REFERENCES public.keysets(id) ON UPDATE CASCADE ON DELETE CASCADE
);

CREATE INDEX legacy_user_keysets_keyset_idx ON private.legacy_user_keysets USING btree (keyset_id);

ALTER TABLE private.legacy_user_keysets
  ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE private.legacy_user_keysets FROM PUBLIC, anon, authenticated, service_role;

-- Rows for an address that already has an account go straight to that
-- account's saved sets, so the import is a single insert into this table.
CREATE FUNCTION private.route_legacy_user_keyset()
  RETURNS TRIGGER
  LANGUAGE plpgsql
  SECURITY DEFINER
  SET search_path TO ''
  AS $function$
DECLARE
  owner_id uuid;
BEGIN
  SELECT u.id INTO owner_id
  FROM auth.users AS u
  WHERE pg_catalog.lower(u.email) = NEW.email
  ORDER BY u.created_at
  LIMIT 1;

  IF owner_id IS NULL THEN
    RETURN NEW;
  END IF;

  INSERT INTO public.user_keysets (user_id, keyset_id, category)
  VALUES (owner_id, NEW.keyset_id, NEW.category)
  ON CONFLICT DO NOTHING;

  RETURN NULL;
END;
$function$;

REVOKE ALL ON FUNCTION private.route_legacy_user_keyset() FROM PUBLIC, anon, authenticated, service_role;

CREATE TRIGGER route_legacy_user_keyset
  BEFORE INSERT ON private.legacy_user_keysets
  FOR EACH ROW EXECUTE FUNCTION private.route_legacy_user_keyset();

-- When an account gains an address, it takes the saved sets held for it.
CREATE FUNCTION private.claim_legacy_user_keysets()
  RETURNS TRIGGER
  LANGUAGE plpgsql
  SECURITY DEFINER
  SET search_path TO ''
  AS $function$
BEGIN
  WITH claimed AS (
    DELETE FROM private.legacy_user_keysets
    WHERE email = pg_catalog.lower(pg_catalog.btrim(NEW.email))
    RETURNING keyset_id, category
  )
  INSERT INTO public.user_keysets (user_id, keyset_id, category)
  SELECT NEW.id, claimed.keyset_id, claimed.category
  FROM claimed
  ON CONFLICT DO NOTHING;

  RETURN NULL;
END;
$function$;

REVOKE ALL ON FUNCTION private.claim_legacy_user_keysets() FROM PUBLIC, anon, authenticated, service_role;

CREATE TRIGGER claim_legacy_user_keysets_on_insert
  AFTER INSERT ON auth.users
  FOR EACH ROW
  WHEN (NEW.email IS NOT NULL)
  EXECUTE FUNCTION private.claim_legacy_user_keysets();

CREATE TRIGGER claim_legacy_user_keysets_on_email_change
  AFTER UPDATE OF email ON auth.users
  FOR EACH ROW
  WHEN (NEW.email IS NOT NULL AND NEW.email IS DISTINCT FROM OLD.email)
  EXECUTE FUNCTION private.claim_legacy_user_keysets();
