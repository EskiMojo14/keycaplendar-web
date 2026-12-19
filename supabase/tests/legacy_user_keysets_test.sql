BEGIN;

SELECT plan(18);

INSERT INTO public.profiles (name) VALUES ('Legacy Saved Sets Test Profile');
INSERT INTO public.keysets (id, profile, colorway, ic_date, thumbnail, details)
VALUES
  ('legacy-saved-one', 'Legacy Saved Sets Test Profile', 'One', '2026-01-01', 'thumbnail', 'details'),
  ('legacy-saved-two', 'Legacy Saved Sets Test Profile', 'Two', '2026-01-01', 'thumbnail', 'details');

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
  $$SELECT keyset_id, category::text FROM public.user_keysets
    WHERE user_id = '33333333-3333-3333-3333-333333333333'$$,
  $$VALUES ('legacy-saved-two', 'bought')$$,
  'an account takes the saved sets held for an address it changes to'
);

INSERT INTO auth.users (id, email)
VALUES ('44444444-4444-4444-4444-444444444444', NULL);
SELECT is_empty(
  $$SELECT * FROM public.user_keysets
    WHERE user_id = '44444444-4444-4444-4444-444444444444'$$,
  'an account without an address takes nothing'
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
