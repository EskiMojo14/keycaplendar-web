DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM public.keysets AS keyset
    WHERE NOT EXISTS (
      SELECT 1 FROM public.designs WHERE keyset_id = keyset.id
    )
  ) THEN
    RAISE EXCEPTION 'Assign at least one designer to every existing keyset before migrating'
      USING ERRCODE = '23514';
  END IF;
END;
$$;

CREATE FUNCTION private.require_keyset_designer()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  old_id text;
  new_id text;
  affected_id text;
BEGIN
  IF TG_TABLE_NAME = 'keysets' THEN
    IF TG_OP = 'UPDATE' THEN old_id := OLD.id; END IF;
    new_id := NEW.id;
  ELSE
    IF TG_OP <> 'INSERT' THEN old_id := OLD.keyset_id; END IF;
    IF TG_OP <> 'DELETE' THEN new_id := NEW.keyset_id; END IF;
  END IF;

  -- Deferred constraints must still see rows if the writer loses their role before commit.
  FOR affected_id IN
    SELECT id FROM public.keysets
    WHERE id = old_id OR id = new_id
    ORDER BY id
    FOR NO KEY UPDATE
  LOOP
    -- A row write also prevents concurrent removals under repeatable read.
    -- The timestamp trigger preserves updated_at for this no-op.
    UPDATE public.keysets SET updated_at = updated_at WHERE id = affected_id;
    IF NOT EXISTS (SELECT 1 FROM public.designs WHERE keyset_id = affected_id) THEN
      RAISE EXCEPTION 'A keyset must have at least one designer'
        USING ERRCODE = '23514', CONSTRAINT = 'keysets_require_designer';
    END IF;
  END LOOP;
  RETURN NULL;
END;
$$;

REVOKE ALL ON FUNCTION private.require_keyset_designer() FROM PUBLIC;

CREATE CONSTRAINT TRIGGER keysets_require_designer
AFTER INSERT OR UPDATE OF id ON public.keysets
DEFERRABLE INITIALLY DEFERRED
FOR EACH ROW EXECUTE FUNCTION private.require_keyset_designer();

CREATE CONSTRAINT TRIGGER designs_require_keyset_designer
AFTER INSERT OR UPDATE OR DELETE ON public.designs
DEFERRABLE INITIALLY DEFERRED
FOR EACH ROW EXECUTE FUNCTION private.require_keyset_designer();

REVOKE TRUNCATE ON public.designs FROM service_role;