BEGIN;

SELECT plan(54);

INSERT INTO auth.users (id, email)
VALUES
  ('11111111-1111-1111-1111-111111111111', 'collections-owner@example.com'),
  ('22222222-2222-2222-2222-222222222222', 'collections-other@example.com');

INSERT INTO public.profiles (name) VALUES ('Collections Test Profile');
INSERT INTO public.keysets (id, profile, colorway, ic_date, thumbnail, square_thumbnail, details)
VALUES
  ('collections-test-one', 'Collections Test Profile', 'One', '2026-01-01', 'thumbnail', 'thumbnail', 'details'),
  ('collections-test-two', 'Collections Test Profile', 'Two', '2026-01-01', 'thumbnail', 'thumbnail', 'details');

SET LOCAL ROLE anon;
SELECT throws_ok(
  $$SELECT * FROM public.collections$$,
  '42501', NULL, 'anonymous users cannot list collections'
);
SELECT throws_ok(
  $$SELECT * FROM public.collection_keysets$$,
  '42501', NULL, 'anonymous users cannot list collection items'
);
SELECT throws_ok(
  $$INSERT INTO public.collections (name) VALUES ('Anonymous')$$,
  '42501', NULL, 'anonymous users cannot create collections'
);
SELECT throws_ok(
  $$INSERT INTO public.collection_keysets (collection_id, keyset_id)
    VALUES ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'collections-test-one')$$,
  '42501', NULL, 'anonymous users cannot add collection items'
);
SELECT throws_ok(
  $$SELECT public.create_collection('Anonymous', 'keyboard')$$,
  '42501', NULL, 'anonymous users cannot create collections through the function'
);

SET LOCAL ROLE authenticated;
SET LOCAL request.jwt.claim.sub = '11111111-1111-1111-1111-111111111111';
SELECT results_eq(
  $$INSERT INTO public.collections (id, short_id, name)
    VALUES ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'collections-test', 'First') RETURNING user_id$$,
  ARRAY['11111111-1111-1111-1111-111111111111'::uuid],
  'a user can create their own collection'
);
SELECT results_eq(
  $$SELECT share_token IS NULL FROM public.collections WHERE name = 'First'$$,
  ARRAY[true],
  'a new collection is private by default'
);
INSERT INTO public.collections (id, name)
VALUES ('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', 'Empty');
SELECT lives_ok(
  $$INSERT INTO public.collection_keysets (collection_id, keyset_id) VALUES
    ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'collections-test-one'),
    ('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', 'collections-test-one'),
    ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'collections-test-two')$$,
  'a keyset can belong to multiple collections'
);
SELECT results_eq(
  $$SELECT count(*) FROM public.collection_keysets$$,
  ARRAY[3::bigint],
  'an owner can read their collection items'
);
SELECT throws_ok(
  $$INSERT INTO public.collection_keysets (collection_id, keyset_id)
    VALUES ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'collections-test-one')$$,
  '23505', NULL, 'a collection cannot contain the same keyset twice'
);
SELECT throws_ok(
  $$INSERT INTO public.collection_keysets (collection_id, keyset_id)
    VALUES ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'collections-test-missing')$$,
  '23503', NULL, 'collection items must reference a catalogue keyset'
);
SELECT throws_ok(
  $$UPDATE public.collections SET share_token = 'shared-test-token'$$,
  '23514', NULL, 'a collection cannot be shared before its owner chooses a display name'
);
SELECT throws_ok(
  $$INSERT INTO public.collections (name, share_token) VALUES ('Shared', 'shared-test-token')$$,
  '23514', NULL, 'a collection cannot be created shared without a display name'
);
UPDATE public.user_metadata SET display_name = 'Chosen Name'
WHERE user_id = '11111111-1111-1111-1111-111111111111';
SELECT results_eq(
  $$UPDATE public.collections SET name = 'Renamed', icon = 'keyboard',
      share_token = 'shared-test-token'
    WHERE id = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa'
    RETURNING name$$,
  ARRAY['Renamed']::text[],
  'an owner can update collection metadata'
);
SELECT throws_ok(
  $$UPDATE public.collections SET share_token = 'too-short'$$,
  '23514', NULL, 'a share token cannot be short enough to guess'
);
SELECT throws_ok(
  $$UPDATE public.collections SET user_id = '22222222-2222-2222-2222-222222222222'$$,
  '42501', NULL, 'an owner cannot transfer a collection to another user'
);
SELECT throws_ok(
  $$INSERT INTO public.collections (name) VALUES ('   ')$$,
  '23514', NULL, 'a collection cannot have a blank name'
);

SELECT lives_ok(
  $$SELECT public.create_collection('Made with a set', 'keyboard', 'made-test-token1', 'collections-test-one')$$,
  'an owner can create a collection with its first keyset'
);
SELECT results_eq(
  $$SELECT collection.user_id, collection.icon::text, collection.share_token, item.keyset_id
    FROM public.collections AS collection
    JOIN public.collection_keysets AS item ON item.collection_id = collection.id
    WHERE collection.name = 'Made with a set'$$,
  $$VALUES ('11111111-1111-1111-1111-111111111111'::uuid, 'keyboard', 'made-test-token1', 'collections-test-one')$$,
  'the new collection belongs to its creator and contains the keyset'
);
DELETE FROM public.collections WHERE name = 'Made with a set';
SELECT throws_ok(
  $$SELECT public.create_collection('Unfinished', 'keyboard', NULL, 'collections-test-missing')$$,
  '23503', NULL, 'a collection cannot be created with an unknown keyset'
);
SELECT is_empty(
  $$SELECT id FROM public.collections WHERE name = 'Unfinished'$$,
  'failing to add the keyset leaves no collection behind'
);

SET LOCAL ROLE anon;
SET LOCAL request.jwt.claim.sub = '';
SELECT throws_ok(
  $$SELECT * FROM public.collections WHERE share_token = 'shared-test-token'$$,
  '42501', NULL, 'a share token does not grant anonymous table access'
);
SELECT results_eq(
  $$SELECT name, icon::text, keyset_ids FROM public.shared_collection('shared-test-token')$$,
  $$VALUES ('Renamed', 'keyboard', ARRAY['collections-test-one', 'collections-test-two'])$$,
  'anonymous users can read a shared collection by its token'
);
RESET ROLE;
UPDATE auth.users
SET raw_user_meta_data = '{"full_name": "Provider Name", "avatar_url": "https://example.com/avatar.png"}'
WHERE id = '11111111-1111-1111-1111-111111111111';
SET LOCAL ROLE anon;
SELECT results_eq(
  $$SELECT creator_name, creator_avatar_url FROM public.shared_collection('shared-test-token')$$,
  $$VALUES ('Chosen Name', 'https://example.com/avatar.png')$$,
  'a shared collection shows its creator''s chosen name and picture'
);
RESET ROLE;
UPDATE public.user_metadata SET avatar_source = 'none'
WHERE user_id = '11111111-1111-1111-1111-111111111111';
SET LOCAL ROLE anon;
SELECT results_eq(
  $$SELECT creator_name, creator_avatar_url FROM public.shared_collection('shared-test-token')$$,
  $$VALUES ('Chosen Name', NULL::text)$$,
  'a shared collection respects a removed picture'
);
RESET ROLE;
UPDATE public.user_metadata SET display_name = NULL, avatar_source = 'provider'
WHERE user_id = '11111111-1111-1111-1111-111111111111';
SET LOCAL ROLE anon;
SELECT results_eq(
  $$SELECT name, creator_name, creator_avatar_url FROM public.shared_collection('shared-test-token')$$,
  $$VALUES ('Renamed', NULL::text, NULL::text)$$,
  'a shared collection hides a creator who removes their display name'
);
SELECT is_empty(
  $$SELECT * FROM public.shared_collection('collections-test')$$,
  'a short ID is not a share token'
);
SELECT is_empty(
  $$SELECT * FROM public.shared_collection(NULL)$$,
  'private collections do not match a missing token'
);
SELECT results_eq(
  $$SELECT id, group_count FROM public.keyset_results(p_share_token => 'shared-test-token')$$,
  $$VALUES ('collections-test-one', 2::bigint), ('collections-test-two', 2::bigint)$$,
  'anonymous users can load the sets in a shared collection'
);
SELECT throws_ok(
  $$SELECT * FROM public.keyset_results(p_collection => 'collections-test')$$,
  '42501', NULL, 'anonymous users cannot load a collection by its short ID'
);

SET LOCAL ROLE authenticated;
SET LOCAL request.jwt.claim.sub = '22222222-2222-2222-2222-222222222222';
SELECT is_empty(
  $$SELECT * FROM public.collections$$,
  'another user cannot read collections, including those with a share token'
);
SELECT is_empty(
  $$SELECT * FROM public.collection_keysets$$,
  'another user cannot read collection items'
);
SELECT is_empty(
  $$SELECT id FROM public.keyset_results(p_collection => 'collections-test')$$,
  'another user cannot load the sets in a collection by its short ID'
);
INSERT INTO public.user_keysets (user_id, keyset_id, category)
VALUES ('22222222-2222-2222-2222-222222222222', 'collections-test-one', 'hidden');
SELECT results_eq(
  $$SELECT id FROM public.keyset_results(p_share_token => 'shared-test-token')$$,
  ARRAY['collections-test-one', 'collections-test-two']::text[],
  'a shared collection includes sets its viewer has hidden'
);
SELECT throws_ok(
  $$INSERT INTO public.collection_keysets (collection_id, keyset_id)
    VALUES ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'collections-test-two')$$,
  '42501', NULL, 'another user cannot add items to a collection'
);
SELECT is_empty(
  $$DELETE FROM public.collection_keysets RETURNING keyset_id$$,
  'another user cannot delete collection items'
);
SELECT is_empty(
  $$UPDATE public.collections SET name = 'Changed' RETURNING id$$,
  'another user cannot update a collection'
);
SELECT is_empty(
  $$DELETE FROM public.collections RETURNING id$$,
  'another user cannot delete a collection'
);
SELECT throws_ok(
  $$INSERT INTO public.collections (user_id, name)
    VALUES ('11111111-1111-1111-1111-111111111111', 'Impersonation')$$,
  '42501', NULL, 'a user cannot create a collection for another owner'
);
SELECT throws_ok(
  $$UPDATE public.collection_keysets SET keyset_id = 'collections-test-two'$$,
  '42501', NULL, 'collection items cannot be updated'
);
SELECT lives_ok(
  $$INSERT INTO public.collections (id, name)
    VALUES ('dddddddd-dddd-dddd-dddd-dddddddddddd', 'Other')$$,
  'another user can create their own collection'
);
SELECT lives_ok(
  $$INSERT INTO public.collection_keysets (collection_id, keyset_id)
    VALUES ('dddddddd-dddd-dddd-dddd-dddddddddddd', 'collections-test-one')$$,
  'another user can add the same keyset to their own collection'
);
SELECT results_eq(
  $$DELETE FROM public.collection_keysets RETURNING keyset_id$$,
  ARRAY['collections-test-one']::text[],
  'a user can remove an item from their own collection'
);

SET LOCAL request.jwt.claim.sub = '11111111-1111-1111-1111-111111111111';
INSERT INTO public.collections (id, name)
VALUES ('eeeeeeee-eeee-eeee-eeee-eeeeeeeeeeee', 'Temporary');
INSERT INTO public.collection_keysets (collection_id, keyset_id)
VALUES ('eeeeeeee-eeee-eeee-eeee-eeeeeeeeeeee', 'collections-test-one');
SELECT results_eq(
  $$DELETE FROM public.collections WHERE id = 'eeeeeeee-eeee-eeee-eeee-eeeeeeeeeeee' RETURNING name$$,
  ARRAY['Temporary']::text[],
  'an owner can delete a collection'
);
SELECT is_empty(
  $$SELECT * FROM public.collection_keysets
    WHERE collection_id = 'eeeeeeee-eeee-eeee-eeee-eeeeeeeeeeee'$$,
  'deleting a collection removes its items'
);
SELECT results_eq(
  $$SELECT id FROM public.keyset_results(p_collection => 'collections-test')$$,
  ARRAY['collections-test-one', 'collections-test-two']::text[],
  'an owner can load the sets in their collection'
);
SELECT throws_ok(
  $$SELECT * FROM public.keyset_results(
    p_collection => 'collections-test',
    p_share_token => 'shared-test-token')$$,
  '22023', NULL, 'a collection cannot be selected by both short ID and token'
);
SELECT results_eq(
  $$UPDATE public.collections SET share_token = NULL
    WHERE id = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa'
    RETURNING share_token IS NULL$$,
  ARRAY[true],
  'an owner can clear a share token'
);
SET LOCAL ROLE anon;
SET LOCAL request.jwt.claim.sub = '';
SELECT is_empty(
  $$SELECT * FROM public.shared_collection('shared-test-token')$$,
  'clearing a share token stops its link from working'
);
SELECT is_empty(
  $$SELECT id FROM public.keyset_results(p_share_token => 'shared-test-token')$$,
  'clearing a share token stops it from loading the sets'
);

RESET ROLE;
UPDATE public.keysets SET id = 'collections-test-renamed' WHERE id = 'collections-test-one';
SELECT results_eq(
  $$SELECT count(*) FROM public.collection_keysets WHERE keyset_id = 'collections-test-renamed'$$,
  ARRAY[2::bigint],
  'renaming a keyset preserves collection items'
);
DELETE FROM public.keysets WHERE id = 'collections-test-two';
SELECT is_empty(
  $$SELECT * FROM public.collection_keysets WHERE keyset_id = 'collections-test-two'$$,
  'deleting a keyset removes its collection items'
);
DELETE FROM auth.users WHERE id = '11111111-1111-1111-1111-111111111111';
SELECT is_empty(
  $$SELECT * FROM public.collections WHERE user_id = '11111111-1111-1111-1111-111111111111'$$,
  'deleting an account removes its collections'
);
SELECT is_empty(
  $$SELECT * FROM public.collection_keysets WHERE collection_id IN
    ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb')$$,
  'deleting an account removes its collection items'
);

SELECT * FROM finish();
ROLLBACK;
