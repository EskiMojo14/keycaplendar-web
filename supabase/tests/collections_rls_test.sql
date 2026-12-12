BEGIN;

SELECT plan(36);

INSERT INTO auth.users (id, email)
VALUES
  ('11111111-1111-1111-1111-111111111111', 'collections-owner@example.com'),
  ('22222222-2222-2222-2222-222222222222', 'collections-other@example.com');

INSERT INTO public.profiles (name) VALUES ('Collections Test Profile');
INSERT INTO public.keysets (id, profile, colorway, ic_date, thumbnail, details)
VALUES
  ('collections-test-one', 'Collections Test Profile', 'One', '2026-01-01', 'thumbnail', 'details'),
  ('collections-test-two', 'Collections Test Profile', 'Two', '2026-01-01', 'thumbnail', 'details');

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

SET LOCAL ROLE authenticated;
SET LOCAL request.jwt.claim.sub = '11111111-1111-1111-1111-111111111111';
SELECT results_eq(
  $$INSERT INTO public.collections (id, name)
    VALUES ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'First') RETURNING user_id$$,
  ARRAY['11111111-1111-1111-1111-111111111111'::uuid],
  'a user can create their own collection'
);
SELECT results_eq(
  $$SELECT share_token IS NULL FROM public.collections WHERE name = 'First'$$,
  ARRAY[true],
  'a new collection is private by default'
);
SELECT lives_ok(
  $$INSERT INTO public.collections (id, name)
    VALUES ('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', 'Empty')$$,
  'a user can create an empty collection'
);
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
SELECT results_eq(
  $$UPDATE public.collections SET name = 'Renamed',
      share_token = 'cccccccc-cccc-cccc-cccc-cccccccccccc'
    WHERE id = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa'
    RETURNING name$$,
  ARRAY['Renamed']::text[],
  'an owner can update collection metadata'
);
SELECT throws_ok(
  $$UPDATE public.collections SET user_id = '22222222-2222-2222-2222-222222222222'$$,
  '42501', NULL, 'an owner cannot transfer a collection to another user'
);
SELECT throws_ok(
  $$INSERT INTO public.collections (name) VALUES ('   ')$$,
  '23514', NULL, 'a collection cannot have a blank name'
);

SET LOCAL ROLE anon;
SELECT throws_ok(
  $$SELECT * FROM public.collections WHERE share_token = 'cccccccc-cccc-cccc-cccc-cccccccccccc'$$,
  '42501', NULL, 'a share token does not grant anonymous table access'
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
SELECT lives_ok(
  $$INSERT INTO public.collection_keysets (collection_id, keyset_id)
    VALUES ('eeeeeeee-eeee-eeee-eeee-eeeeeeeeeeee', 'collections-test-one')$$,
  'an owner can add an item to a new collection'
);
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
  $$UPDATE public.collections SET share_token = NULL
    WHERE id = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa'
    RETURNING share_token IS NULL$$,
  ARRAY[true],
  'an owner can clear a share token'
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
SELECT results_eq(
  $$SELECT name FROM public.collections WHERE id = 'dddddddd-dddd-dddd-dddd-dddddddddddd'$$,
  ARRAY['Other']::text[],
  'deleting an account preserves another user collection'
);
SELECT results_eq(
  $$SELECT id FROM public.keysets WHERE id = 'collections-test-renamed'$$,
  ARRAY['collections-test-renamed']::text[],
  'deleting an account preserves catalogue keysets'
);

SELECT * FROM finish();
ROLLBACK;
