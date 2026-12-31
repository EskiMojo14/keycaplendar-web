BEGIN;

SELECT plan(25);

INSERT INTO public.profiles (name) VALUES ('Legacy Saved Sets Test Profile');
INSERT INTO public.keysets (id, profile, colorway, ic_date, thumbnail, square_thumbnail, details)
VALUES
  ('legacy-saved-one', 'Legacy Saved Sets Test Profile', 'One', '2026-01-01', 'thumbnail', 'thumbnail', 'details'),
  ('legacy-saved-two', 'Legacy Saved Sets Test Profile', 'Two', '2026-01-01', 'thumbnail', 'thumbnail', 'details');

INSERT INTO auth.users (id, email)
VALUES ('11111111-1111-1111-1111-111111111111', 'Existing@Example.com');

-- Import
SELECT results_eq(
  $$INSERT INTO private.legacy_user_keysets (email, keyset_id, category)
    VALUES ('existing@example.com', 'legacy-saved-one', 'favorites')
    RETURNING claimed_at IS NOT NULL$$,
  ARRAY[true],
  'a saved set for an address with an account is kept as claimed'
);
SELECT results_eq(
  $$SELECT keyset_id, category::text FROM public.user_keysets
    WHERE user_id = '11111111-1111-1111-1111-111111111111'$$,
  $$VALUES ('legacy-saved-one', 'favorites')$$,
  'it is added to that account''s saved sets, ignoring case'
);
SELECT lives_ok(
  $$INSERT INTO private.legacy_user_keysets (email, keyset_id, category)
    VALUES ('existing@example.com', 'legacy-saved-one', 'favorites')
    ON CONFLICT DO NOTHING$$,
  'importing a claimed saved set again is idempotent'
);

DELETE FROM public.user_keysets
WHERE user_id = '11111111-1111-1111-1111-111111111111';
INSERT INTO private.legacy_user_keysets (email, keyset_id, category)
VALUES ('existing@example.com', 'legacy-saved-one', 'favorites')
ON CONFLICT DO NOTHING;
SELECT is_empty(
  $$SELECT * FROM public.user_keysets
    WHERE user_id = '11111111-1111-1111-1111-111111111111'$$,
  'importing a claimed saved set again does not restore one its owner removed'
);

INSERT INTO private.legacy_user_keysets (email, keyset_id, category)
VALUES
  ('new@example.com', 'legacy-saved-one', 'favorites'),
  ('new@example.com', 'legacy-saved-two', 'hidden'),
  ('changed@example.com', 'legacy-saved-two', 'bought');

SELECT results_eq(
  $$SELECT pg_catalog.count(*)::integer FROM private.legacy_user_keysets
    WHERE email IN ('new@example.com', 'changed@example.com') AND claimed_at IS NULL$$,
  ARRAY[3],
  'saved sets for addresses without an account are held'
);
SELECT throws_ok(
  $$INSERT INTO private.legacy_user_keysets (email, keyset_id, category)
    VALUES ('Mixed@Example.com', 'legacy-saved-one', 'favorites')$$,
  '23514', NULL, 'held addresses must be lower-case'
);
SELECT throws_ok(
  $$INSERT INTO private.legacy_user_keysets (email, keyset_id, category)
    VALUES (' padded@example.com', 'legacy-saved-one', 'favorites')$$,
  '23514', NULL, 'held addresses must be trimmed'
);
SELECT throws_ok(
  $$INSERT INTO private.legacy_user_keysets (email, keyset_id, category)
    VALUES ('new@example.com', 'legacy-saved-missing', 'favorites')$$,
  '23503', NULL, 'a held saved set must reference a catalogue set'
);

-- Access
SET LOCAL ROLE anon;
SELECT throws_ok(
  $$SELECT * FROM private.legacy_user_keysets$$,
  '42501', NULL, 'anonymous users cannot read held saved sets'
);

SET LOCAL ROLE authenticated;
SET LOCAL request.jwt.claim.sub = '11111111-1111-1111-1111-111111111111';
SELECT throws_ok(
  $$SELECT * FROM private.legacy_user_keysets$$,
  '42501', NULL, 'signed-in users cannot read held saved sets'
);
SELECT throws_ok(
  $$INSERT INTO private.legacy_user_keysets (email, keyset_id, category)
    VALUES ('existing@example.com', 'legacy-saved-two', 'favorites')$$,
  '42501', NULL, 'signed-in users cannot add held saved sets'
);

RESET ROLE;

-- Claiming
INSERT INTO auth.users (id, email)
VALUES ('22222222-2222-2222-2222-222222222222', 'NEW@example.com');

SELECT results_eq(
  $$SELECT keyset_id, category::text FROM public.user_keysets
    WHERE user_id = '22222222-2222-2222-2222-222222222222'
    ORDER BY keyset_id$$,
  $$VALUES ('legacy-saved-one', 'favorites'), ('legacy-saved-two', 'hidden')$$,
  'a new account takes the saved sets held for its address, ignoring case'
);
SELECT results_eq(
  $$SELECT pg_catalog.bool_and(claimed_at IS NOT NULL)
    FROM private.legacy_user_keysets WHERE email = 'new@example.com'$$,
  ARRAY[true],
  'claimed saved sets are kept as claimed'
);

DELETE FROM public.user_keysets
WHERE user_id = '22222222-2222-2222-2222-222222222222' AND keyset_id = 'legacy-saved-one';
INSERT INTO private.legacy_user_keysets (email, keyset_id, category)
VALUES ('new@example.com', 'legacy-saved-one', 'favorites')
ON CONFLICT DO NOTHING;
SELECT results_eq(
  $$SELECT keyset_id FROM public.user_keysets
    WHERE user_id = '22222222-2222-2222-2222-222222222222'$$,
  ARRAY['legacy-saved-two'],
  'importing a claimed saved set again does not restore one removed after sign-up'
);

INSERT INTO auth.users (id, email)
VALUES ('33333333-3333-3333-3333-333333333333', 'before-change@example.com');
UPDATE auth.users SET email = 'changed@example.com'
WHERE id = '33333333-3333-3333-3333-333333333333';

SELECT results_eq(
  $$SELECT collection.name, collection.icon::text, collection.share_token IS NULL, item.keyset_id
    FROM public.collections AS collection
    JOIN public.collection_keysets AS item ON item.collection_id = collection.id
    WHERE collection.user_id = '33333333-3333-3333-3333-333333333333'$$,
  $$VALUES ('Bought', 'shopping_cart', true, 'legacy-saved-two')$$,
  'an account takes the bought sets held for an address it changes to, in a private collection'
);

INSERT INTO auth.users (id, email)
VALUES ('44444444-4444-4444-4444-444444444444', NULL);
SELECT is_empty(
  $$SELECT * FROM public.user_keysets
    WHERE user_id = '44444444-4444-4444-4444-444444444444'$$,
  'an account without an address takes nothing'
);

-- Bought collections
SELECT is_empty(
  $$SELECT * FROM public.user_keysets
    WHERE user_id = '33333333-3333-3333-3333-333333333333'$$,
  'a bought set is not also added to the built-in categories'
);
SELECT is_empty(
  $$SELECT * FROM public.collections
    WHERE user_id = '22222222-2222-2222-2222-222222222222'$$,
  'an account without bought sets gets no collection'
);

INSERT INTO private.legacy_user_keysets (email, keyset_id, category)
VALUES ('existing@example.com', 'legacy-saved-one', 'bought');
INSERT INTO private.legacy_user_keysets (email, keyset_id, category)
VALUES ('existing@example.com', 'legacy-saved-two', 'bought');
SELECT results_eq(
  $$SELECT collection.name, collection.icon::text, pg_catalog.array_agg(item.keyset_id ORDER BY item.keyset_id)
    FROM public.collections AS collection
    JOIN public.collection_keysets AS item ON item.collection_id = collection.id
    WHERE collection.user_id = '11111111-1111-1111-1111-111111111111'
    GROUP BY collection.id$$,
  $$VALUES ('Bought', 'shopping_cart', ARRAY['legacy-saved-one', 'legacy-saved-two'])$$,
  'importing bought sets for an account reuses its Bought collection'
);

DELETE FROM public.collection_keysets
WHERE keyset_id = 'legacy-saved-one'
  AND collection_id IN (
    SELECT id FROM public.collections WHERE user_id = '11111111-1111-1111-1111-111111111111'
  );
INSERT INTO private.legacy_user_keysets (email, keyset_id, category)
VALUES ('existing@example.com', 'legacy-saved-one', 'bought')
ON CONFLICT DO NOTHING;
SELECT results_eq(
  $$SELECT item.keyset_id
    FROM public.collections AS collection
    JOIN public.collection_keysets AS item ON item.collection_id = collection.id
    WHERE collection.user_id = '11111111-1111-1111-1111-111111111111'$$,
  ARRAY['legacy-saved-two'],
  'importing a claimed bought set again does not restore one its owner removed'
);

UPDATE public.collections SET name = 'My keycaps'
WHERE user_id = '11111111-1111-1111-1111-111111111111';
INSERT INTO public.keysets (id, profile, colorway, ic_date, thumbnail, square_thumbnail, details)
VALUES ('legacy-saved-three', 'Legacy Saved Sets Test Profile', 'Three', '2026-01-01', 'thumbnail', 'thumbnail', 'details');
INSERT INTO private.legacy_user_keysets (email, keyset_id, category)
VALUES ('existing@example.com', 'legacy-saved-three', 'bought');
SELECT results_eq(
  $$SELECT collection.name, item.keyset_id
    FROM public.collections AS collection
    JOIN public.collection_keysets AS item ON item.collection_id = collection.id
    WHERE collection.user_id = '11111111-1111-1111-1111-111111111111'
    ORDER BY collection.name$$,
  $$VALUES ('Bought', 'legacy-saved-three'), ('My keycaps', 'legacy-saved-two')$$,
  'a renamed collection is left alone, and another takes the bought sets'
);

INSERT INTO private.legacy_user_keysets (email, keyset_id, category)
VALUES
  ('buyer@example.com', 'legacy-saved-one', 'bought'),
  ('buyer@example.com', 'legacy-saved-two', 'bought'),
  ('buyer@example.com', 'legacy-saved-two', 'favorites');
INSERT INTO auth.users (id, email)
VALUES ('55555555-5555-5555-5555-555555555555', 'buyer@example.com');
SELECT results_eq(
  $$SELECT collection.name, pg_catalog.array_agg(item.keyset_id ORDER BY item.keyset_id)
    FROM public.collections AS collection
    JOIN public.collection_keysets AS item ON item.collection_id = collection.id
    WHERE collection.user_id = '55555555-5555-5555-5555-555555555555'
    GROUP BY collection.id$$,
  $$VALUES ('Bought', ARRAY['legacy-saved-one', 'legacy-saved-two'])$$,
  'a new account takes its held bought sets in one collection'
);
SELECT results_eq(
  $$SELECT keyset_id, category::text FROM public.user_keysets
    WHERE user_id = '55555555-5555-5555-5555-555555555555'$$,
  $$VALUES ('legacy-saved-two', 'favorites')$$,
  'its other held sets keep their category'
);

-- Catalogue changes
INSERT INTO private.legacy_user_keysets (email, keyset_id, category)
VALUES ('later@example.com', 'legacy-saved-one', 'bought');
UPDATE public.keysets SET id = 'legacy-saved-renamed' WHERE id = 'legacy-saved-one';

SELECT results_eq(
  $$SELECT keyset_id FROM private.legacy_user_keysets WHERE email = 'later@example.com'$$,
  ARRAY['legacy-saved-renamed'],
  'renaming a keyset keeps its held saved sets'
);

DELETE FROM public.keysets WHERE id = 'legacy-saved-renamed';
SELECT is_empty(
  $$SELECT * FROM private.legacy_user_keysets WHERE email = 'later@example.com'$$,
  'deleting a keyset removes its held saved sets'
);

SELECT * FROM finish();
ROLLBACK;
