BEGIN;

SELECT plan(22);

INSERT INTO auth.users (id, email) VALUES
  ('11111111-1111-1111-1111-111111111111', 'deletion-editor@example.com'),
  ('22222222-2222-2222-2222-222222222222', 'deletion-other-editor@example.com'),
  ('33333333-3333-3333-3333-333333333333', 'deletion-designer@example.com'),
  ('44444444-4444-4444-4444-444444444444', 'deletion-fan@example.com');
INSERT INTO private.user_roles (user_id, role) VALUES
  ('11111111-1111-1111-1111-111111111111', 'editor'),
  ('22222222-2222-2222-2222-222222222222', 'editor');

INSERT INTO public.profiles (name) VALUES ('Deletion Test Profile');
INSERT INTO public.designers (username) VALUES ('deletion-designer');
INSERT INTO private.designer_users (designer_username, auth_user_id)
VALUES ('deletion-designer', '33333333-3333-3333-3333-333333333333');
INSERT INTO public.vendors (name) VALUES ('Deletion Test Vendor');
INSERT INTO public.regions (name) VALUES ('Deletion Test Region');
INSERT INTO public.color_systems (name) VALUES ('Deletion Test System');
INSERT INTO public.colors (system_name, code, hex) VALUES ('Deletion Test System', 'DT1', '#ff0000');

-- One row in every table that a deletion cascades to.
INSERT INTO public.keysets (id, profile, colorway, ic_date, thumbnail, square_thumbnail, details, supplemental_images)
VALUES ('deletion-test', 'Deletion Test Profile', 'One', '2026-01-01', 'thumbnail', 'thumbnail', 'details', '{one,two}');
INSERT INTO public.designs (keyset_id, designer_name) VALUES ('deletion-test', 'deletion-designer');
INSERT INTO public.keyset_colors (keyset_id, system_name, color_code, is_primary)
VALUES ('deletion-test', 'Deletion Test System', 'DT1', true);
INSERT INTO public.listings (keyset_id, vendor_name) VALUES ('deletion-test', 'Deletion Test Vendor');
INSERT INTO public.listing_regions (listing_id, region_name)
SELECT listing_id, 'Deletion Test Region' FROM public.listings WHERE keyset_id = 'deletion-test';
INSERT INTO public.kit_prices (keyset_id, listing_id, name, amount, currency)
SELECT keyset_id, listing_id, 'Base', 99.95, 'USD' FROM public.listings WHERE keyset_id = 'deletion-test';
INSERT INTO public.sales_images (keyset_id, position, url)
VALUES ('deletion-test', 0, 'https://example.test/sales.png');
INSERT INTO public.catalog_review_issues (keyset_id, reason) VALUES ('deletion-test', 'deletion_test');
INSERT INTO public.catalog_review_issues (listing_id, reason)
SELECT listing_id, 'deletion_test' FROM public.listings WHERE keyset_id = 'deletion-test';
INSERT INTO public.user_keysets (user_id, keyset_id, category) VALUES
  ('44444444-4444-4444-4444-444444444444', 'deletion-test', 'favorites');
INSERT INTO public.user_metadata (user_id, display_name, avatar_color)
VALUES ('44444444-4444-4444-4444-444444444444', 'Deletion Fan', 'red')
ON CONFLICT (user_id) DO UPDATE SET display_name = EXCLUDED.display_name;
INSERT INTO public.collections (id, user_id, name, share_token)
VALUES ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', '44444444-4444-4444-4444-444444444444', 'Wish list', 'deletion-test-token');
INSERT INTO public.collection_keysets (collection_id, keyset_id)
VALUES ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'deletion-test');
INSERT INTO private.keyset_create_requests (user_id, request_id, fingerprint, keyset_id)
VALUES ('11111111-1111-1111-1111-111111111111', 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', repeat('a', 64), 'deletion-test');
INSERT INTO public.catalog_review_issues (vendor_name, reason) VALUES ('Deletion Test Vendor', 'deletion_test');
SET CONSTRAINTS ALL IMMEDIATE;
SET CONSTRAINTS ALL DEFERRED;

-- What the current user can see of the keyset, by table.
CREATE FUNCTION pg_temp.visible_rows()
  RETURNS TABLE (source text, content jsonb)
  LANGUAGE plpgsql
  AS $$
DECLARE
  source_table regclass;
BEGIN
  -- The editor version changes with every write.
  RETURN QUERY SELECT 'keysets', to_jsonb(t) - 'editor_version' FROM public.keysets AS t WHERE id = 'deletion-test';
  RETURN QUERY SELECT 'listing_regions', to_jsonb(t) FROM public.listing_regions AS t WHERE region_name = 'Deletion Test Region';
  -- Read from the catalogue, so a new table that references keysets is included.
  FOR source_table IN
    SELECT conrelid::regclass FROM pg_constraint
    WHERE contype = 'f' AND confrelid = 'public.keysets'::regclass
      AND connamespace = 'public'::regnamespace
      AND has_table_privilege(conrelid, 'SELECT')
  LOOP
    RETURN QUERY EXECUTE format(
      'SELECT %L::text, to_jsonb(t) FROM %s AS t WHERE keyset_id = ''deletion-test''', source_table, source_table
    );
  END LOOP;
END;
$$;
CREATE FUNCTION pg_temp.act_as(user_id text) RETURNS void LANGUAGE sql AS $$
  SELECT set_config('role', CASE WHEN user_id IS NULL THEN 'anon' ELSE 'authenticated' END, true),
    set_config('request.jwt.claim.sub', coalesce(user_id, ''), true);
$$;
CREATE TEMP TABLE before_deletion AS SELECT * FROM pg_temp.visible_rows();
GRANT SELECT ON TABLE before_deletion TO anon, authenticated;

SELECT is_empty(
  $$SELECT conrelid::regclass::text FROM pg_constraint
    WHERE contype = 'f' AND confrelid = 'public.keysets'::regclass
      AND connamespace = 'public'::regnamespace
    EXCEPT SELECT source FROM before_deletion$$,
  'this test covers every public table that references keysets; hide a new one''s rows in its read policy and add it here'
);

SELECT pg_temp.act_as(NULL);
SELECT throws_ok(
  $$SELECT public.delete_keyset('deletion-test')$$,
  '42501', NULL, 'anonymous users cannot delete keysets'
);
SELECT pg_temp.act_as('33333333-3333-3333-3333-333333333333');
SELECT throws_ok(
  $$SELECT public.delete_keyset('deletion-test')$$,
  '42501', 'Only editors can delete keysets', 'a designer cannot delete a keyset they designed'
);
SELECT throws_ok(
  $$UPDATE public.keysets SET deleted_at = now() WHERE id = 'deletion-test'$$,
  '42501', NULL, 'a designer cannot delete a keyset by setting its deletion time'
);

SELECT pg_temp.act_as('11111111-1111-1111-1111-111111111111');
SELECT throws_ok(
  $$SELECT public.delete_keyset('deletion-test-missing')$$,
  'P0002', NULL, 'deleting a missing keyset is reported'
);
SELECT lives_ok(
  $$SELECT public.delete_keyset('deletion-test')$$,
  'an editor can delete a keyset'
);
SELECT throws_ok(
  $$SELECT public.delete_keyset('deletion-test')$$,
  'P0002', NULL, 'a deleted keyset cannot be deleted again, which would extend its time'
);
SELECT is_empty(
  $$SELECT * FROM pg_temp.visible_rows()$$,
  'editors cannot see a deleted keyset or anything attached to it'
);
SELECT results_eq(
  $$SELECT vendor_name FROM public.catalog_review_issues WHERE reason = 'deletion_test'$$,
  ARRAY['Deletion Test Vendor'],
  'issues with a deleted keyset or its listings are hidden, but not a vendor''s'
);
SELECT results_eq(
  $$SELECT keyset_count, can_delete FROM private.designer_management_list_private()
    WHERE username = 'deletion-designer'$$,
  $$VALUES (0::bigint, false)$$,
  'a deleted keyset isn''t counted for its designer, who is still needed to restore it'
);
SELECT pg_temp.act_as(NULL);
SELECT is_empty(
  $$SELECT * FROM pg_temp.visible_rows()$$,
  'visitors cannot see a deleted keyset or anything attached to it'
);
SELECT results_eq(
  $$SELECT keyset_ids FROM public.shared_collection('deletion-test-token')$$,
  $$VALUES (ARRAY[]::text[])$$,
  'a shared collection leaves out deleted keysets'
);
SELECT pg_temp.act_as('44444444-4444-4444-4444-444444444444');
SELECT is_empty(
  $$SELECT * FROM pg_temp.visible_rows()$$,
  'a deleted keyset leaves people''s saved sets and collections'
);

SELECT pg_temp.act_as('33333333-3333-3333-3333-333333333333');
SELECT throws_ok(
  $$SELECT public.restore_keyset('deletion-test')$$,
  '42501', 'Only editors can restore keysets', 'a designer cannot undo a deletion'
);
UPDATE public.keysets SET deleted_at = NULL WHERE id = 'deletion-test';
SELECT is_empty(
  $$SELECT * FROM pg_temp.visible_rows()$$,
  'a designer cannot undo a deletion by clearing its time'
);

SELECT pg_temp.act_as('22222222-2222-2222-2222-222222222222');
SELECT lives_ok(
  $$SELECT public.restore_keyset('deletion-test')$$,
  'another editor can undo a deletion'
);
SELECT throws_ok(
  $$SELECT public.restore_keyset('deletion-test')$$,
  'P0002', NULL, 'a keyset that isn''t deleted cannot be restored'
);
RESET ROLE;
SELECT bag_eq(
  $$SELECT * FROM pg_temp.visible_rows()$$,
  $$SELECT * FROM before_deletion$$,
  'undoing restores everything as it was, including update times and other people''s saved sets'
);

-- Runs the scheduled command itself.
CREATE FUNCTION pg_temp.remove_deleted() RETURNS void LANGUAGE plpgsql AS $$
BEGIN
  EXECUTE (SELECT command FROM cron.job WHERE jobname = 'remove-deleted-keysets' AND active);
END;
$$;
INSERT INTO public.keysets (id, profile, colorway, ic_date, thumbnail, square_thumbnail, details, deleted_at)
VALUES ('deletion-test-recent', 'Deletion Test Profile', 'Two', '2026-01-01', 'thumbnail', 'thumbnail', 'details',
  now() - interval '23 hours 59 minutes');
INSERT INTO public.designs (keyset_id, designer_name) VALUES ('deletion-test-recent', 'deletion-designer');
UPDATE public.keysets SET deleted_at = now() - interval '1 day' WHERE id = 'deletion-test';
SELECT pg_temp.act_as('11111111-1111-1111-1111-111111111111');
SELECT throws_ok(
  $$SELECT public.restore_keyset('deletion-test')$$,
  'P0002', NULL, 'a deletion cannot be undone after a day, even before the job runs'
);
RESET ROLE;
SELECT lives_ok(
  $$SELECT pg_temp.remove_deleted()$$,
  'the scheduled job runs'
);
SET CONSTRAINTS ALL IMMEDIATE;
SELECT is_empty(
  $$SELECT * FROM pg_temp.visible_rows()$$,
  'the job removes a keyset deleted a day ago, with everything attached to it'
);
SELECT results_eq(
  $$SELECT id FROM public.keysets WHERE id LIKE 'deletion-test%'$$,
  ARRAY['deletion-test-recent'],
  'the job keeps a keyset that can still be restored'
);

SELECT * FROM finish();
ROLLBACK;
