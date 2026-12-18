BEGIN;

SELECT plan(24);

INSERT INTO auth.users (id, email, raw_user_meta_data)
VALUES
  ('11111111-bbbb-bbbb-bbbb-bbbbbbbbbbbb', 'profile-owner@example.com',
    '{"full_name":"Provider Name","avatar_url":"https://example.com/provider.png"}'),
  ('22222222-bbbb-bbbb-bbbb-bbbbbbbbbbbb', 'profile-other@example.com', '{}'),
  ('33333333-bbbb-bbbb-bbbb-bbbbbbbbbbbb', 'profile-admin@example.com', '{}');

INSERT INTO private.user_roles (user_id, role)
VALUES ('33333333-bbbb-bbbb-bbbb-bbbbbbbbbbbb', 'admin');

SELECT results_eq(
  $$SELECT display_name, avatar_source::text, avatar_path FROM public.user_metadata
    WHERE user_id = '11111111-bbbb-bbbb-bbbb-bbbbbbbbbbbb'$$,
  $$VALUES (NULL::text, 'provider'::text, NULL::text)$$,
  'new accounts use their provider profile'
);

SET LOCAL ROLE authenticated;
SET LOCAL request.jwt.claim.sub = '11111111-bbbb-bbbb-bbbb-bbbbbbbbbbbb';

SELECT lives_ok(
  $$UPDATE public.user_metadata
    SET display_name = 'Custom Name', avatar_source = 'custom',
      avatar_path = '11111111-bbbb-bbbb-bbbb-bbbbbbbbbbbb/0b1c2d3e-4f50-4a6b-8c7d-9e0f1a2b3c4d.webp'$$,
  'users can update their own profile'
);
SELECT results_eq(
  $$SELECT display_name, avatar_source::text FROM public.user_metadata$$,
  $$VALUES ('Custom Name'::text, 'custom'::text)$$,
  'the update changes the profile'
);
SELECT throws_ok(
  $$UPDATE public.user_metadata SET display_name = ' Padded'$$,
  '23514', NULL, 'display names cannot start with whitespace'
);
SELECT throws_ok(
  $$UPDATE public.user_metadata SET display_name = ''$$,
  '23514', NULL, 'display names cannot be empty'
);
SELECT throws_ok(
  $$UPDATE public.user_metadata SET display_name = repeat('a', 51)$$,
  '23514', NULL, 'display names are at most 50 characters'
);
SELECT throws_ok(
  $$UPDATE public.user_metadata SET display_name = E'Tab\tName'$$,
  '23514', NULL, 'display names cannot contain control characters'
);
SELECT throws_ok(
  $$UPDATE public.user_metadata SET avatar_source = 'none'$$,
  '23514', NULL, 'only custom avatars have a path'
);
SELECT throws_ok(
  $$UPDATE public.user_metadata
    SET avatar_path = '22222222-bbbb-bbbb-bbbb-bbbbbbbbbbbb/0b1c2d3e-4f50-4a6b-8c7d-9e0f1a2b3c4d.webp'$$,
  '23514', NULL, 'custom avatars must be in the user''s own folder'
);
SELECT throws_ok(
  $$UPDATE public.user_metadata SET user_id = '22222222-bbbb-bbbb-bbbb-bbbbbbbbbbbb'$$,
  '42501', NULL, 'users cannot move their profile to another account'
);
SELECT throws_ok(
  $$UPDATE public.user_metadata SET avatar_color = 'red'$$,
  '42501', NULL, 'users still cannot change their assigned colour'
);

SET LOCAL request.jwt.claim.sub = '22222222-bbbb-bbbb-bbbb-bbbbbbbbbbbb';
UPDATE public.user_metadata SET display_name = 'Hijacked'
WHERE user_id = '11111111-bbbb-bbbb-bbbb-bbbbbbbbbbbb';

SET LOCAL request.jwt.claim.sub = '33333333-bbbb-bbbb-bbbb-bbbbbbbbbbbb';
UPDATE public.user_metadata SET display_name = 'Admin Edit'
WHERE user_id = '11111111-bbbb-bbbb-bbbb-bbbbbbbbbbbb';

RESET ROLE;
SELECT is(
  (SELECT display_name FROM public.user_metadata
   WHERE user_id = '11111111-bbbb-bbbb-bbbb-bbbbbbbbbbbb'),
  'Custom Name',
  'other users, including admins, cannot update someone else''s profile'
);

SET LOCAL ROLE anon;
SELECT throws_ok(
  $$UPDATE public.user_metadata SET display_name = 'Anonymous'$$,
  '42501', NULL, 'anonymous users cannot update profiles'
);

SET LOCAL ROLE authenticated;
SET LOCAL request.jwt.claim.sub = '33333333-bbbb-bbbb-bbbb-bbbbbbbbbbbb';
SELECT results_eq(
  $$SELECT name, avatar_url, avatar_path FROM public.admin_users(p_query := 'profile-owner')$$,
  $$VALUES ('Custom Name'::text, NULL::text,
    '11111111-bbbb-bbbb-bbbb-bbbbbbbbbbbb/0b1c2d3e-4f50-4a6b-8c7d-9e0f1a2b3c4d.webp'::text)$$,
  'the admin user list prefers the custom profile'
);

RESET ROLE;
UPDATE public.user_metadata SET display_name = NULL, avatar_source = 'provider', avatar_path = NULL
WHERE user_id = '11111111-bbbb-bbbb-bbbb-bbbbbbbbbbbb';
SET LOCAL ROLE authenticated;
SELECT results_eq(
  $$SELECT name, avatar_url, avatar_path FROM public.admin_users(p_query := 'profile-owner')$$,
  $$VALUES ('Provider Name'::text, 'https://example.com/provider.png'::text, NULL::text)$$,
  'the admin user list falls back to the provider profile'
);

RESET ROLE;
UPDATE public.user_metadata SET avatar_source = 'none'
WHERE user_id = '11111111-bbbb-bbbb-bbbb-bbbbbbbbbbbb';
SET LOCAL ROLE authenticated;
SELECT is(
  (SELECT avatar_url FROM public.admin_users(p_query := 'profile-owner')),
  NULL,
  'the admin user list hides a removed provider avatar'
);

RESET ROLE;
UPDATE public.user_metadata
SET display_name = 'Custom Name', avatar_source = 'custom',
  avatar_path = '11111111-bbbb-bbbb-bbbb-bbbbbbbbbbbb/0b1c2d3e-4f50-4a6b-8c7d-9e0f1a2b3c4d.webp'
WHERE user_id = '11111111-bbbb-bbbb-bbbb-bbbbbbbbbbbb';
SET LOCAL ROLE authenticated;

SELECT is(
  (SELECT has_custom_profile FROM public.admin_users(p_query := 'profile-owner')),
  true,
  'the admin user list flags custom profiles'
);

SET LOCAL request.jwt.claim.sub = '22222222-bbbb-bbbb-bbbb-bbbbbbbbbbbb';
SELECT throws_ok(
  $$SELECT public.admin_reset_user_profile('11111111-bbbb-bbbb-bbbb-bbbbbbbbbbbb')$$,
  '42501', NULL, 'non-admins cannot reset profiles'
);

SET LOCAL request.jwt.claim.sub = '33333333-bbbb-bbbb-bbbb-bbbbbbbbbbbb';
SELECT lives_ok(
  $$SELECT public.admin_reset_user_profile('11111111-bbbb-bbbb-bbbb-bbbbbbbbbbbb')$$,
  'admins can reset a profile'
);

RESET ROLE;
SELECT results_eq(
  $$SELECT display_name, avatar_source::text, avatar_path FROM public.user_metadata
    WHERE user_id = '11111111-bbbb-bbbb-bbbb-bbbbbbbbbbbb'$$,
  $$VALUES (NULL::text, 'provider'::text, NULL::text)$$,
  'resetting restores the provider profile'
);
SELECT isnt(
  (SELECT profile_reset_at FROM public.user_metadata
   WHERE user_id = '11111111-bbbb-bbbb-bbbb-bbbbbbbbbbbb'),
  NULL,
  'resetting records when the profile was reset'
);

SET LOCAL ROLE authenticated;
SET LOCAL request.jwt.claim.sub = '11111111-bbbb-bbbb-bbbb-bbbbbbbbbbbb';
UPDATE public.user_metadata SET profile_reset_at = NULL;
RESET ROLE;
SELECT is(
  (SELECT profile_reset_at FROM public.user_metadata
   WHERE user_id = '11111111-bbbb-bbbb-bbbb-bbbbbbbbbbbb'),
  NULL,
  'users can clear the reset notice'
);

SET LOCAL ROLE authenticated;
SET LOCAL request.jwt.claim.sub = '22222222-bbbb-bbbb-bbbb-bbbbbbbbbbbb';
UPDATE public.user_metadata SET profile_reset_at = pg_catalog.now()
WHERE user_id = '11111111-bbbb-bbbb-bbbb-bbbbbbbbbbbb';
RESET ROLE;
SELECT is(
  (SELECT profile_reset_at FROM public.user_metadata
   WHERE user_id = '11111111-bbbb-bbbb-bbbb-bbbbbbbbbbbb'),
  NULL,
  'other users cannot set someone else''s reset notice'
);

SET LOCAL ROLE anon;
SELECT throws_ok(
  $$SELECT public.admin_reset_user_profile('11111111-bbbb-bbbb-bbbb-bbbbbbbbbbbb')$$,
  '42501', NULL, 'anonymous users cannot reset profiles'
);

SELECT * FROM finish();
ROLLBACK;
