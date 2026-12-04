BEGIN;

SELECT plan(13);

SELECT is_empty(
  $$SELECT u.id FROM auth.users u
    LEFT JOIN public.user_metadata m ON m.user_id = u.id
    WHERE m.user_id IS NULL$$,
  'existing accounts have an assigned avatar color'
);

INSERT INTO auth.users (id, email)
VALUES
  ('11111111-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'metadata-owner@example.com'),
  ('22222222-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'metadata-other@example.com'),
  ('33333333-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'metadata-editor@example.com'),
  ('44444444-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'metadata-admin@example.com');

INSERT INTO private.user_roles (user_id, role)
VALUES
  ('33333333-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'editor'),
  ('44444444-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'admin');

SELECT is(
  (SELECT count(*) FROM public.user_metadata
   WHERE user_id IN (
     '11111111-aaaa-aaaa-aaaa-aaaaaaaaaaaa',
     '22222222-aaaa-aaaa-aaaa-aaaaaaaaaaaa',
     '33333333-aaaa-aaaa-aaaa-aaaaaaaaaaaa',
     '44444444-aaaa-aaaa-aaaa-aaaaaaaaaaaa'
   )),
  4::bigint,
  'creating accounts assigns each one a color'
);

-- This seed selects the last colour in the current enum on PostgreSQL 17.
DO $$ BEGIN PERFORM pg_catalog.setseed(0.5); END $$;
INSERT INTO auth.users (id, email)
VALUES ('55555555-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'metadata-beige@example.com');
SELECT is(
  (SELECT avatar_color::text FROM public.user_metadata
   WHERE user_id = '55555555-aaaa-aaaa-aaaa-aaaaaaaaaaaa'),
  'beige',
  'new accounts can be assigned beige'
);

CREATE TEMP TABLE saved_avatar_color AS
SELECT avatar_color FROM public.user_metadata
WHERE user_id = '11111111-aaaa-aaaa-aaaa-aaaaaaaaaaaa';

UPDATE auth.users SET raw_user_meta_data = '{"full_name":"Updated"}'
WHERE id = '11111111-aaaa-aaaa-aaaa-aaaaaaaaaaaa';

SELECT results_eq(
  $$SELECT avatar_color FROM public.user_metadata
    WHERE user_id = '11111111-aaaa-aaaa-aaaa-aaaaaaaaaaaa'$$,
  $$SELECT avatar_color FROM saved_avatar_color$$,
  'updating Auth metadata does not change the assigned color'
);

SET LOCAL ROLE anon;
SELECT throws_ok(
  $$SELECT * FROM public.user_metadata$$,
  '42501', NULL, 'anonymous users cannot read user metadata'
);

SET LOCAL ROLE authenticated;
SET LOCAL request.jwt.claim.sub = '11111111-aaaa-aaaa-aaaa-aaaaaaaaaaaa';
SELECT results_eq(
  $$SELECT user_id FROM public.user_metadata$$,
  ARRAY['11111111-aaaa-aaaa-aaaa-aaaaaaaaaaaa'::uuid],
  'a user can read only their own metadata'
);
SELECT throws_ok(
  $$UPDATE public.user_metadata SET avatar_color = 'red'$$,
  '42501', NULL, 'users cannot overwrite assigned colors'
);
SELECT throws_ok(
  $$INSERT INTO public.user_metadata (user_id, avatar_color)
    VALUES ('11111111-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'red')$$,
  '42501', NULL, 'users cannot create metadata rows'
);
SELECT throws_ok(
  $$DELETE FROM public.user_metadata$$,
  '42501', NULL, 'users cannot delete metadata rows'
);
SELECT throws_ok(
  $$SELECT private.assign_avatar_color()$$,
  '42501', NULL, 'users cannot invoke the assignment trigger'
);

SET LOCAL request.jwt.claim.sub = '33333333-aaaa-aaaa-aaaa-aaaaaaaaaaaa';
SELECT is_empty(
  $$SELECT user_id FROM public.user_metadata
    WHERE user_id = '11111111-aaaa-aaaa-aaaa-aaaaaaaaaaaa'$$,
  'editors cannot read another user metadata'
);

SET LOCAL request.jwt.claim.sub = '44444444-aaaa-aaaa-aaaa-aaaaaaaaaaaa';
SELECT results_eq(
  $$SELECT user_id FROM public.user_metadata
    WHERE user_id = '11111111-aaaa-aaaa-aaaa-aaaaaaaaaaaa'$$,
  ARRAY['11111111-aaaa-aaaa-aaaa-aaaaaaaaaaaa'::uuid],
  'admins can read another user metadata'
);

RESET ROLE;
DELETE FROM auth.users WHERE id = '11111111-aaaa-aaaa-aaaa-aaaaaaaaaaaa';
SELECT is_empty(
  $$SELECT user_id FROM public.user_metadata
    WHERE user_id = '11111111-aaaa-aaaa-aaaa-aaaaaaaaaaaa'$$,
  'deleting an account deletes its metadata'
);

SELECT * FROM finish();
ROLLBACK;
