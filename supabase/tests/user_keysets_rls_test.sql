BEGIN;

SELECT plan(20);

INSERT INTO auth.users (id, email)
VALUES
  ('11111111-1111-1111-1111-111111111111', 'keysets-owner@example.com'),
  ('22222222-2222-2222-2222-222222222222', 'keysets-other@example.com');

INSERT INTO public.profiles (name) VALUES ('User Keysets Test Profile');
INSERT INTO public.keysets (id, profile, colorway, ic_date, thumbnail, details)
VALUES
  ('user-keysets-test-one', 'User Keysets Test Profile', 'One', '2026-01-01', 'thumbnail', 'details'),
  ('user-keysets-test-two', 'User Keysets Test Profile', 'Two', '2026-01-01', 'thumbnail', 'details');

SET LOCAL ROLE anon;
SELECT throws_ok(
  $$SELECT * FROM public.user_keysets$$,
  '42501', NULL, 'anonymous users cannot read memberships'
);
SELECT throws_ok(
  $$INSERT INTO public.user_keysets (keyset_id, category) VALUES ('user-keysets-test-one', 'favorites')$$,
  '42501', NULL, 'anonymous users cannot add memberships'
);
SELECT throws_ok(
  $$DELETE FROM public.user_keysets$$,
  '42501', NULL, 'anonymous users cannot remove memberships'
);

SET LOCAL ROLE authenticated;
SET LOCAL request.jwt.claim.sub = '11111111-1111-1111-1111-111111111111';
SELECT results_eq(
  $$INSERT INTO public.user_keysets (keyset_id, category)
    VALUES ('user-keysets-test-one', 'favorites') RETURNING user_id$$,
  ARRAY['11111111-1111-1111-1111-111111111111'::uuid],
  'a user can add a membership for themselves'
);
SELECT lives_ok(
  $$INSERT INTO public.user_keysets (keyset_id, category)
    VALUES ('user-keysets-test-one', 'favorites') ON CONFLICT DO NOTHING$$,
  'adding the same membership twice is idempotent'
);
SELECT lives_ok(
  $$INSERT INTO public.user_keysets (keyset_id, category)
    VALUES ('user-keysets-test-one', 'bought'), ('user-keysets-test-one', 'hidden')$$,
  'a set can belong to all categories simultaneously'
);
SELECT results_eq(
  $$SELECT category::text FROM public.user_keysets ORDER BY category::text$$,
  ARRAY['bought', 'favorites', 'hidden']::text[],
  'a user can read their memberships'
);
SELECT throws_ok(
  $$INSERT INTO public.user_keysets (keyset_id, category)
    VALUES ('user-keysets-test-one', 'invalid')$$,
  '22P02', NULL, 'unknown categories are rejected'
);
SELECT throws_ok(
  $$INSERT INTO public.user_keysets (keyset_id, category)
    VALUES ('user-keysets-test-missing', 'favorites')$$,
  '23503', NULL, 'a membership must reference a catalog set'
);
SELECT throws_ok(
  $$UPDATE public.user_keysets SET category = 'bought'$$,
  '42501', NULL, 'users cannot update memberships'
);
SELECT throws_ok(
  $$INSERT INTO public.user_keysets (user_id, keyset_id, category)
    VALUES ('22222222-2222-2222-2222-222222222222', 'user-keysets-test-two', 'favorites')$$,
  '42501', NULL, 'a user cannot add another user membership'
);

SET LOCAL request.jwt.claim.sub = '22222222-2222-2222-2222-222222222222';
SELECT is_empty(
  $$SELECT * FROM public.user_keysets$$,
  'another user cannot read the owner memberships'
);
SELECT is_empty(
  $$DELETE FROM public.user_keysets RETURNING keyset_id$$,
  'another user cannot delete the owner memberships'
);
SELECT lives_ok(
  $$INSERT INTO public.user_keysets (keyset_id, category)
    VALUES ('user-keysets-test-one', 'favorites'), ('user-keysets-test-two', 'bought')$$,
  'another user can save the same set and their own sets'
);
SELECT results_eq(
  $$DELETE FROM public.user_keysets WHERE keyset_id = 'user-keysets-test-one' RETURNING category::text$$,
  ARRAY['favorites']::text[],
  'a user can remove their own membership'
);
SELECT is_empty(
  $$DELETE FROM public.user_keysets WHERE keyset_id = 'user-keysets-test-one' RETURNING category$$,
  'removing an absent membership is idempotent'
);

RESET ROLE;
DELETE FROM public.keysets WHERE id = 'user-keysets-test-one';
SELECT is_empty(
  $$SELECT * FROM public.user_keysets WHERE keyset_id = 'user-keysets-test-one'$$,
  'deleting a keyset removes memberships for all users'
);
UPDATE public.keysets SET id = 'user-keysets-test-renamed' WHERE id = 'user-keysets-test-two';
SELECT results_eq(
  $$SELECT keyset_id FROM public.user_keysets WHERE user_id = '22222222-2222-2222-2222-222222222222'$$,
  ARRAY['user-keysets-test-renamed']::text[],
  'renaming a keyset preserves its memberships'
);
DELETE FROM auth.users WHERE id = '22222222-2222-2222-2222-222222222222';
SELECT is_empty(
  $$SELECT * FROM public.user_keysets WHERE user_id = '22222222-2222-2222-2222-222222222222'$$,
  'deleting an account removes its memberships'
);
SELECT results_eq(
  $$SELECT id FROM public.keysets WHERE id = 'user-keysets-test-renamed'$$,
  ARRAY['user-keysets-test-renamed']::text[],
  'deleting an account preserves catalog sets'
);

SELECT * FROM finish();
ROLLBACK;
