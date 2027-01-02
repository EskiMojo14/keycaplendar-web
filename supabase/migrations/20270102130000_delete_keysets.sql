-- Designers can still edit their own keysets, but only editors can delete one.
DROP POLICY "Editors and designers can delete keysets" ON public.keysets;
CREATE POLICY "Editors and admins can delete keysets"
  ON public.keysets FOR DELETE TO authenticated
  USING (
    (SELECT private.has_any_role(ARRAY['admin', 'editor']::private.app_role[]))
  );

-- Everything a deletion removed, kept for a day so that it can be undone. This
-- includes other people's saved sets, so only the functions below can read it.
CREATE TABLE private.deleted_keysets (
  id         uuid        NOT NULL DEFAULT pg_catalog.gen_random_uuid(),
  deleted_by uuid        NOT NULL,
  deleted_at timestamptz NOT NULL DEFAULT pg_catalog.now(),
  snapshot   jsonb       NOT NULL,
  CONSTRAINT deleted_keysets_pkey PRIMARY KEY (id),
  CONSTRAINT deleted_keysets_deleted_by_fkey FOREIGN KEY (deleted_by) REFERENCES auth.users(id) ON DELETE CASCADE
);

CREATE INDEX deleted_keysets_deleted_by_idx ON private.deleted_keysets USING btree (deleted_by);
CREATE INDEX deleted_keysets_deleted_at_idx ON private.deleted_keysets USING btree (deleted_at);

ALTER TABLE private.deleted_keysets
  ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE private.deleted_keysets FROM PUBLIC, anon, authenticated, service_role;

-- Deletes a keyset, returning an ID that restore_keyset accepts. Runs as its
-- owner to read other people's saved sets, so it checks the caller's role itself.
-- A new table that references keysets must be added here and to restore_keyset.
CREATE FUNCTION public.delete_keyset(p_id text)
  RETURNS uuid
  LANGUAGE plpgsql
  SECURITY DEFINER
  SET search_path TO ''
  AS $function$
DECLARE
  deletion_id uuid;
BEGIN
  IF NOT private.has_any_role(ARRAY['admin', 'editor']::private.app_role[]) THEN
    RAISE EXCEPTION 'Only editors can delete keysets' USING ERRCODE = '42501';
  END IF;

  -- Blocks new references to the keyset, so the snapshot can't miss one.
  PERFORM 1 FROM public.keysets WHERE id = p_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'The keyset does not exist' USING ERRCODE = 'P0002';
  END IF;

  DELETE FROM private.deleted_keysets
  WHERE deleted_at <= pg_catalog.now() - interval '1 day';

  -- Leaves out tables without rows, whose JSON null restore_keyset couldn't read.
  INSERT INTO private.deleted_keysets (deleted_by, snapshot)
  SELECT (SELECT auth.uid()), pg_catalog.jsonb_strip_nulls(pg_catalog.jsonb_build_object(
    'keysets', (SELECT pg_catalog.jsonb_agg(t) FROM public.keysets AS t WHERE t.id = p_id),
    'designs', (SELECT pg_catalog.jsonb_agg(t) FROM public.designs AS t WHERE t.keyset_id = p_id),
    'keyset_colors', (SELECT pg_catalog.jsonb_agg(t) FROM public.keyset_colors AS t WHERE t.keyset_id = p_id),
    'listings', (SELECT pg_catalog.jsonb_agg(t) FROM public.listings AS t WHERE t.keyset_id = p_id),
    'listing_regions', (
      SELECT pg_catalog.jsonb_agg(t) FROM public.listing_regions AS t
      JOIN public.listings AS listing USING (listing_id)
      WHERE listing.keyset_id = p_id
    ),
    'kit_prices', (SELECT pg_catalog.jsonb_agg(t) FROM public.kit_prices AS t WHERE t.keyset_id = p_id),
    'sales_images', (SELECT pg_catalog.jsonb_agg(t) FROM public.sales_images AS t WHERE t.keyset_id = p_id),
    'catalog_review_issues', (
      SELECT pg_catalog.jsonb_agg(t) FROM public.catalog_review_issues AS t
      WHERE t.keyset_id = p_id
        OR t.listing_id IN (SELECT listing_id FROM public.listings WHERE keyset_id = p_id)
    ),
    'user_keysets', (SELECT pg_catalog.jsonb_agg(t) FROM public.user_keysets AS t WHERE t.keyset_id = p_id),
    'collection_keysets', (SELECT pg_catalog.jsonb_agg(t) FROM public.collection_keysets AS t WHERE t.keyset_id = p_id),
    'keyset_create_requests', (SELECT pg_catalog.jsonb_agg(t) FROM private.keyset_create_requests AS t WHERE t.keyset_id = p_id),
    'legacy_keysets', (SELECT pg_catalog.jsonb_agg(t) FROM private.legacy_keysets AS t WHERE t.keyset_id = p_id),
    'legacy_user_keysets', (SELECT pg_catalog.jsonb_agg(t) FROM private.legacy_user_keysets AS t WHERE t.keyset_id = p_id)
  ))
  RETURNING id INTO deletion_id;

  DELETE FROM public.keysets WHERE id = p_id;
  RETURN deletion_id;
END;
$function$;

REVOKE ALL ON FUNCTION public.delete_keyset(text) FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.delete_keyset(text) TO authenticated;

-- Restoring a keyset puts back its update time, which this trigger would otherwise keep.
CREATE OR REPLACE TRIGGER keysets_set_updated_at
  BEFORE UPDATE ON public.keysets
  FOR EACH ROW
  WHEN (pg_catalog.current_setting('app.restoring_keyset', true) IS DISTINCT FROM 'on')
  EXECUTE FUNCTION private.set_keyset_updated_at();

-- A claimed row was already delivered, so restoring one must not add back a saved
-- set that its owner has since removed.
CREATE OR REPLACE TRIGGER route_legacy_user_keyset
  BEFORE INSERT ON private.legacy_user_keysets
  FOR EACH ROW
  WHEN (NEW.claimed_at IS NULL)
  EXECUTE FUNCTION private.route_legacy_user_keyset();

-- Undoes the caller's own deletion within a day, unless something the keyset
-- needs, such as its profile or a vendor, has been renamed or deleted since.
CREATE FUNCTION public.restore_keyset(p_deletion_id uuid)
  RETURNS void
  LANGUAGE plpgsql
  SECURITY DEFINER
  SET search_path TO ''
  AS $function$
DECLARE
  saved jsonb;
  restored public.keysets;
BEGIN
  IF NOT private.has_any_role(ARRAY['admin', 'editor']::private.app_role[]) THEN
    RAISE EXCEPTION 'Only editors can restore keysets' USING ERRCODE = '42501';
  END IF;

  DELETE FROM private.deleted_keysets
  WHERE id = p_deletion_id
    AND deleted_by = (SELECT auth.uid())
    AND deleted_at > pg_catalog.now() - interval '1 day'
  RETURNING snapshot INTO saved;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'The deletion can no longer be undone' USING ERRCODE = 'P0002';
  END IF;

  restored := pg_catalog.jsonb_populate_record(NULL::public.keysets, saved->'keysets'->0);
  INSERT INTO public.keysets SELECT restored.*;
  INSERT INTO public.designs
  SELECT * FROM pg_catalog.jsonb_populate_recordset(NULL::public.designs, saved->'designs');
  INSERT INTO public.keyset_colors
  SELECT * FROM pg_catalog.jsonb_populate_recordset(NULL::public.keyset_colors, saved->'keyset_colors');
  INSERT INTO public.listings OVERRIDING SYSTEM VALUE
  SELECT * FROM pg_catalog.jsonb_populate_recordset(NULL::public.listings, saved->'listings');
  INSERT INTO public.listing_regions
  SELECT * FROM pg_catalog.jsonb_populate_recordset(NULL::public.listing_regions, saved->'listing_regions');
  INSERT INTO public.kit_prices OVERRIDING SYSTEM VALUE
  SELECT * FROM pg_catalog.jsonb_populate_recordset(NULL::public.kit_prices, saved->'kit_prices');
  INSERT INTO public.sales_images OVERRIDING SYSTEM VALUE
  SELECT * FROM pg_catalog.jsonb_populate_recordset(NULL::public.sales_images, saved->'sales_images');
  INSERT INTO public.catalog_review_issues OVERRIDING SYSTEM VALUE
  SELECT * FROM pg_catalog.jsonb_populate_recordset(NULL::public.catalog_review_issues, saved->'catalog_review_issues');
  -- People may have deleted their account or collection since.
  INSERT INTO public.user_keysets
  SELECT * FROM pg_catalog.jsonb_populate_recordset(NULL::public.user_keysets, saved->'user_keysets') AS t
  WHERE EXISTS (SELECT 1 FROM auth.users WHERE id = t.user_id);
  INSERT INTO public.collection_keysets
  SELECT * FROM pg_catalog.jsonb_populate_recordset(NULL::public.collection_keysets, saved->'collection_keysets') AS t
  WHERE EXISTS (SELECT 1 FROM public.collections WHERE id = t.collection_id);
  INSERT INTO private.keyset_create_requests
  SELECT * FROM pg_catalog.jsonb_populate_recordset(NULL::private.keyset_create_requests, saved->'keyset_create_requests') AS t
  WHERE EXISTS (SELECT 1 FROM auth.users WHERE id = t.user_id);
  INSERT INTO private.legacy_keysets
  SELECT * FROM pg_catalog.jsonb_populate_recordset(NULL::private.legacy_keysets, saved->'legacy_keysets');
  INSERT INTO private.legacy_user_keysets
  SELECT * FROM pg_catalog.jsonb_populate_recordset(NULL::private.legacy_user_keysets, saved->'legacy_user_keysets');

  -- The inserts above marked the keyset as just updated.
  PERFORM pg_catalog.set_config('app.restoring_keyset', 'on', true);
  UPDATE public.keysets SET updated_at = restored.updated_at WHERE id = restored.id;
  PERFORM pg_catalog.set_config('app.restoring_keyset', 'off', true);
END;
$function$;

REVOKE ALL ON FUNCTION public.restore_keyset(uuid) FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.restore_keyset(uuid) TO authenticated;
