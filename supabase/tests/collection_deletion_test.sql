BEGIN;

SELECT plan(23);

INSERT INTO auth.users (id, email) VALUES
  ('11111111-1111-1111-1111-111111111111', 'collection-deletion-owner@example.com'),
  ('22222222-2222-2222-2222-222222222222', 'collection-deletion-other@example.com');
INSERT INTO public.user_metadata (user_id, display_name, avatar_color)
VALUES ('11111111-1111-1111-1111-111111111111', 'Collection Owner', 'red')
ON CONFLICT (user_id) DO UPDATE SET display_name = EXCLUDED.display_name;

INSERT INTO public.profiles (name) VALUES ('Collection Deletion Profile');
INSERT INTO public.keysets (id, profile, colorway, ic_date, thumbnail, square_thumbnail, details) VALUES
  ('collection-deletion-one', 'Collection Deletion Profile', 'One', '2026-01-01', 'thumbnail', 'thumbnail', 'details'),
  ('collection-deletion-two', 'Collection Deletion Profile', 'Two', '2026-01-01', 'thumbnail', 'thumbnail', 'details');
INSERT INTO public.collections (id, short_id, user_id, name, share_token) VALUES
  ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'collection-deletion', '11111111-1111-1111-1111-111111111111', 'Bought', 'collection-deletion-token');
INSERT INTO public.collection_keysets (collection_id, keyset_id)
VALUES ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'collection-deletion-one');

-- What the current user can see of the collection.
CREATE FUNCTION pg_temp.visible_rows() RETURNS SETOF jsonb LANGUAGE sql AS $$
  SELECT to_jsonb(t) FROM public.collections AS t WHERE id = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa'
  UNION ALL
  SELECT to_jsonb(t) FROM public.collection_keysets AS t WHERE collection_id = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa';
$$;
CREATE FUNCTION pg_temp.act_as(user_id text) RETURNS void LANGUAGE sql AS $$
  SELECT set_config('role', CASE WHEN user_id IS NULL THEN 'anon' ELSE 'authenticated' END, true),
    set_config('request.jwt.claim.sub', coalesce(user_id, ''), true);
$$;
CREATE TEMP TABLE before_deletion AS SELECT * FROM pg_temp.visible_rows() AS content;
GRANT SELECT ON TABLE before_deletion TO authenticated;

SELECT pg_temp.act_as(NULL);
SELECT throws_ok(
  $$SELECT public.delete_collection('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa')$$,
  '42501', NULL, 'anonymous users cannot delete collections'
);
SELECT pg_temp.act_as('22222222-2222-2222-2222-222222222222');
SELECT throws_ok(
  $$SELECT public.delete_collection('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa')$$,
  'P0002', NULL, 'another user cannot delete a collection'
);

SELECT pg_temp.act_as('11111111-1111-1111-1111-111111111111');
SELECT throws_ok(
  $$UPDATE public.collections SET deleted_at = now()$$,
  '42501', NULL, 'an owner cannot set the deletion time directly'
);
SELECT is_empty(
  $$DELETE FROM public.collections RETURNING id$$,
  'an owner cannot remove a collection for good'
);
SELECT lives_ok(
  $$SELECT public.delete_collection('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa')$$,
  'an owner can delete their collection'
);
SELECT throws_ok(
  $$SELECT public.delete_collection('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa')$$,
  'P0002', NULL, 'a deleted collection cannot be deleted again, which would extend its time'
);
SELECT is_empty(
  $$SELECT * FROM pg_temp.visible_rows()$$,
  'an owner cannot see a deleted collection or its items'
);
SELECT is_empty(
  $$SELECT id FROM public.keyset_results(p_collection => 'collection-deletion')$$,
  'a deleted collection has no results'
);
SELECT throws_ok(
  $$INSERT INTO public.collection_keysets (collection_id, keyset_id)
    VALUES ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'collection-deletion-two')$$,
  '42501', NULL, 'an owner cannot add to a deleted collection'
);
SELECT pg_temp.act_as(NULL);
SELECT is_empty(
  $$SELECT * FROM public.shared_collection('collection-deletion-token')$$,
  'a deleted collection''s share link stops working'
);
SELECT is_empty(
  $$SELECT id FROM public.keyset_results(p_share_token => 'collection-deletion-token')$$,
  'a deleted collection''s share link stops loading its sets'
);

RESET ROLE;
INSERT INTO private.legacy_user_keysets (email, keyset_id, category)
VALUES ('collection-deletion-owner@example.com', 'collection-deletion-two', 'bought');
SELECT results_eq(
  $$SELECT item.keyset_id FROM public.collections AS collection
    JOIN public.collection_keysets AS item ON item.collection_id = collection.id
    WHERE collection.user_id = '11111111-1111-1111-1111-111111111111'
      AND collection.name = 'Bought' AND collection.deleted_at IS NULL$$,
  ARRAY['collection-deletion-two'],
  'importing bought sets creates another collection when the last was deleted'
);

SELECT pg_temp.act_as('22222222-2222-2222-2222-222222222222');
SELECT throws_ok(
  $$SELECT public.restore_collection('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa')$$,
  'P0002', NULL, 'another user cannot undo a deletion'
);
SELECT pg_temp.act_as('11111111-1111-1111-1111-111111111111');
SELECT lives_ok(
  $$SELECT public.restore_collection('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa')$$,
  'an owner can undo a deletion'
);
SELECT throws_ok(
  $$SELECT public.restore_collection('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa')$$,
  'P0002', NULL, 'a collection that isn''t deleted cannot be restored'
);
SELECT bag_eq(
  $$SELECT * FROM pg_temp.visible_rows()$$,
  $$SELECT * FROM before_deletion$$,
  'undoing restores the collection as it was, including its items and share link'
);
SELECT pg_temp.act_as(NULL);
SELECT results_eq(
  $$SELECT keyset_ids FROM public.shared_collection('collection-deletion-token')$$,
  $$VALUES (ARRAY['collection-deletion-one'])$$,
  'the same share link works again'
);

-- Runs the scheduled command itself.
RESET ROLE;
CREATE FUNCTION pg_temp.remove_deleted() RETURNS void LANGUAGE plpgsql AS $$
BEGIN
  EXECUTE (SELECT command FROM cron.job WHERE jobname = 'remove-deleted-collections' AND active);
END;
$$;
INSERT INTO public.collections (id, user_id, name, deleted_at) VALUES
  ('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', '11111111-1111-1111-1111-111111111111', 'Recent', now() - interval '23 hours 59 minutes');
UPDATE public.collections SET deleted_at = now() - interval '1 day'
WHERE id = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa';
SELECT pg_temp.act_as('11111111-1111-1111-1111-111111111111');
SELECT throws_ok(
  $$SELECT public.restore_collection('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa')$$,
  'P0002', NULL, 'a deletion cannot be undone after a day, even before the job runs'
);
RESET ROLE;
SELECT lives_ok($$SELECT pg_temp.remove_deleted()$$, 'the scheduled job runs');
SELECT is_empty(
  $$SELECT * FROM pg_temp.visible_rows()$$,
  'the job removes a collection deleted a day ago, with its items'
);
SELECT results_eq(
  $$SELECT name FROM public.collections
    WHERE user_id = '11111111-1111-1111-1111-111111111111' ORDER BY name$$,
  ARRAY['Bought', 'Recent'],
  'the job keeps collections that aren''t deleted or can still be restored'
);

SELECT lives_ok(
  $$DELETE FROM auth.users WHERE id = '11111111-1111-1111-1111-111111111111'$$,
  'an account with a deleted collection can be deleted'
);
SELECT is_empty(
  $$SELECT id FROM public.collections WHERE id = 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb'$$,
  'deleting an account removes its deleted collections immediately'
);

SELECT * FROM finish();
ROLLBACK;
