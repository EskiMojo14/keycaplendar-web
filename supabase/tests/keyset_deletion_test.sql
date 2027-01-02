BEGIN;

SELECT plan(13);

INSERT INTO auth.users (id, email) VALUES
  ('11111111-1111-1111-1111-111111111111', 'deletion-editor@example.com'),
  ('22222222-2222-2222-2222-222222222222', 'deletion-other-editor@example.com'),
  ('33333333-3333-3333-3333-333333333333', 'deletion-designer@example.com'),
  ('44444444-4444-4444-4444-444444444444', 'deletion-fan@example.com'),
  ('55555555-5555-5555-5555-555555555555', 'deletion-leaver@example.com');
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
  ('44444444-4444-4444-4444-444444444444', 'deletion-test', 'favorites'),
  ('55555555-5555-5555-5555-555555555555', 'deletion-test', 'hidden');
INSERT INTO public.collections (id, user_id, name)
VALUES ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', '44444444-4444-4444-4444-444444444444', 'Wish list');
INSERT INTO public.collection_keysets (collection_id, keyset_id)
VALUES ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'deletion-test');
INSERT INTO private.keyset_create_requests (user_id, request_id, fingerprint, keyset_id)
VALUES ('11111111-1111-1111-1111-111111111111', 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', repeat('a', 64), 'deletion-test');
INSERT INTO private.legacy_keysets (keyset_id, sales_image_id)
SELECT keyset_id, id FROM public.sales_images WHERE keyset_id = 'deletion-test';
-- Delivered to an account whose owner then removed the favourite.
INSERT INTO private.legacy_user_keysets (email, keyset_id, category)
VALUES ('deletion-other-editor@example.com', 'deletion-test', 'favorites');
DELETE FROM public.user_keysets WHERE user_id = '22222222-2222-2222-2222-222222222222';
SET CONSTRAINTS ALL IMMEDIATE;
SET CONSTRAINTS ALL DEFERRED;
SET LOCAL app.restoring_keyset = 'on';
UPDATE public.keysets SET updated_at = '2026-02-03 04:05:06.789+00' WHERE id = 'deletion-test';
SET LOCAL app.restoring_keyset = 'off';

-- Each table's rows, apart from the editor version, which always changes.
CREATE FUNCTION pg_temp.keyset_rows()
  RETURNS TABLE (source text, content jsonb)
  LANGUAGE plpgsql
  AS $$
DECLARE
  source_table regclass;
BEGIN
  RETURN QUERY SELECT 'keysets', to_jsonb(t) - 'editor_version' FROM public.keysets AS t WHERE id = 'deletion-test';
  RETURN QUERY SELECT 'listing_regions', to_jsonb(t) FROM public.listing_regions AS t WHERE region_name = 'Deletion Test Region';
  RETURN QUERY SELECT 'listing issues', to_jsonb(t) FROM public.catalog_review_issues AS t
    WHERE listing_id IS NOT NULL AND reason = 'deletion_test';
  -- Read from the catalogue, so a new table that references keysets is included.
  FOR source_table IN
    SELECT conrelid::regclass FROM pg_constraint
    WHERE contype = 'f' AND confrelid = 'public.keysets'::regclass
  LOOP
    RETURN QUERY EXECUTE format(
      'SELECT %L::text, to_jsonb(t) FROM %s AS t WHERE keyset_id = ''deletion-test''', source_table, source_table
    );
  END LOOP;
END;
$$;
CREATE TEMP TABLE before_deletion AS SELECT * FROM pg_temp.keyset_rows();
CREATE TEMP TABLE deletion (id uuid);
GRANT ALL ON TABLE deletion TO authenticated;

SELECT is_empty(
  $$SELECT conrelid::regclass::text FROM pg_constraint
    WHERE contype = 'f' AND confrelid = 'public.keysets'::regclass
    EXCEPT SELECT source FROM before_deletion$$,
  'this test covers every table that references keysets; add new ones to delete_keyset, restore_keyset, and here'
);

SET LOCAL ROLE anon;
SELECT throws_ok(
  $$SELECT public.delete_keyset('deletion-test')$$,
  '42501', NULL, 'anonymous users cannot delete keysets'
);
SET LOCAL ROLE authenticated;
SET LOCAL request.jwt.claim.sub = '33333333-3333-3333-3333-333333333333';
SELECT throws_ok(
  $$SELECT public.delete_keyset('deletion-test')$$,
  '42501', 'Only editors can delete keysets', 'a designer cannot delete a keyset they designed'
);

SET LOCAL request.jwt.claim.sub = '11111111-1111-1111-1111-111111111111';
SELECT throws_ok(
  $$SELECT public.delete_keyset('deletion-test-missing')$$,
  'P0002', NULL, 'deleting a missing keyset is reported'
);
INSERT INTO deletion SELECT public.delete_keyset('deletion-test');
RESET ROLE;
SELECT is_empty(
  $$SELECT * FROM pg_temp.keyset_rows()$$,
  'an editor can delete a keyset with everything attached to it'
);

SET LOCAL ROLE authenticated;
SET LOCAL request.jwt.claim.sub = '22222222-2222-2222-2222-222222222222';
SELECT throws_ok(
  $$SELECT public.restore_keyset(id) FROM deletion$$,
  'P0002', NULL, 'an editor cannot undo someone else''s deletion'
);
SET LOCAL request.jwt.claim.sub = '33333333-3333-3333-3333-333333333333';
SELECT throws_ok(
  $$SELECT public.restore_keyset(id) FROM deletion$$,
  '42501', 'Only editors can restore keysets', 'a designer cannot undo a deletion'
);
RESET ROLE;
DELETE FROM auth.users WHERE id = '55555555-5555-5555-5555-555555555555';
DELETE FROM before_deletion
WHERE content->>'user_id' = '55555555-5555-5555-5555-555555555555';

SET LOCAL ROLE authenticated;
SET LOCAL request.jwt.claim.sub = '11111111-1111-1111-1111-111111111111';
SELECT lives_ok(
  $$SELECT public.restore_keyset(id) FROM deletion$$,
  'an editor can undo their deletion after someone who saved the set leaves'
);
RESET ROLE;
SET CONSTRAINTS ALL IMMEDIATE;
SET CONSTRAINTS ALL DEFERRED;
SELECT bag_eq(
  $$SELECT * FROM pg_temp.keyset_rows()$$,
  $$SELECT * FROM before_deletion$$,
  'undoing restores every row, including IDs, times, and other people''s saved sets'
);
SET LOCAL ROLE authenticated;
SELECT throws_ok(
  $$SELECT public.restore_keyset(id) FROM deletion$$,
  'P0002', NULL, 'a deletion can only be undone once'
);

UPDATE deletion SET id = public.delete_keyset('deletion-test');
RESET ROLE;
UPDATE private.deleted_keysets SET deleted_at = now() - interval '1 day'
WHERE id = (SELECT id FROM deletion);
SET LOCAL ROLE authenticated;
SELECT throws_ok(
  $$SELECT public.restore_keyset(id) FROM deletion$$,
  'P0002', NULL, 'a deletion cannot be undone after a day'
);
RESET ROLE;
INSERT INTO public.keysets (id, profile, colorway, ic_date, thumbnail, square_thumbnail, details)
VALUES ('deletion-test-two', 'Deletion Test Profile', 'Two', '2026-01-01', 'thumbnail', 'thumbnail', 'details');
INSERT INTO public.designs (keyset_id, designer_name) VALUES ('deletion-test-two', 'deletion-designer');
SET LOCAL ROLE authenticated;
SELECT lives_ok(
  $$SELECT public.restore_keyset(public.delete_keyset('deletion-test-two'))$$,
  'deleting a keyset with only a designer can be undone'
);
SELECT public.delete_keyset('deletion-test-two');
RESET ROLE;
SELECT is_empty(
  $$SELECT 1 FROM private.deleted_keysets WHERE id = (SELECT id FROM deletion)$$,
  'deleting another keyset clears deletions that can no longer be undone'
);

SELECT * FROM finish();
ROLLBACK;
