BEGIN;

SELECT plan(16);

-- Start without admins from the local database. TRUNCATE skips row triggers
-- and is rolled back with the test.
TRUNCATE private.user_roles;

INSERT INTO auth.users (id, email)
VALUES
  ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'admin@example.com'),
  ('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', 'second-admin@example.com'),
  ('cccccccc-cccc-cccc-cccc-cccccccccccc', 'designer@example.com');

INSERT INTO private.user_roles (user_id, role)
VALUES ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'admin');

INSERT INTO public.designers (username)
VALUES ('deleted-designer');

INSERT INTO private.designer_users (designer_username, auth_user_id, linked_by)
VALUES (
  'deleted-designer',
  'cccccccc-cccc-cccc-cccc-cccccccccccc',
  'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa'
);

INSERT INTO public.user_settings (user_id, theme)
VALUES ('cccccccc-cccc-cccc-cccc-cccccccccccc', 'dark');

SET LOCAL ROLE anon;
SELECT throws_ok(
  $$SELECT public.is_last_admin()$$,
  '42501',
  NULL,
  'anonymous users cannot execute the last admin RPC'
);

SET LOCAL ROLE authenticated;
SET LOCAL request.jwt.claim.sub = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa';
SELECT ok(public.is_last_admin(), 'the only admin is the last admin');

SET LOCAL request.jwt.claim.sub = 'cccccccc-cccc-cccc-cccc-cccccccccccc';
SELECT ok(NOT public.is_last_admin(), 'a non-admin is not the last admin');

RESET ROLE;
SELECT throws_ok(
  $$DELETE FROM auth.users WHERE id = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa'$$,
  '23001',
  'The last admin cannot be removed',
  'the last admin account cannot be deleted'
);
SELECT throws_ok(
  $$UPDATE private.user_roles SET role = 'editor'
    WHERE user_id = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa'$$,
  '23001',
  'The last admin cannot be removed',
  'the last admin cannot be demoted'
);

INSERT INTO private.user_roles (user_id, role, assigned_by)
VALUES (
  'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb',
  'admin',
  'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa'
);

SET LOCAL ROLE authenticated;
SET LOCAL request.jwt.claim.sub = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa';
SELECT ok(NOT public.is_last_admin(), 'an admin is not the last admin while another exists');

RESET ROLE;
SELECT lives_ok(
  $$DELETE FROM auth.users WHERE id = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa'$$,
  'an admin account can be deleted while another admin exists'
);
SELECT is_empty(
  $$SELECT role FROM private.user_roles
    WHERE user_id = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa'$$,
  'deleting an account removes its roles'
);
SELECT results_eq(
  $$SELECT assigned_by FROM private.user_roles
    WHERE user_id = 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb'$$,
  ARRAY[NULL::uuid],
  'deleting an account clears roles it assigned'
);
SELECT results_eq(
  $$SELECT linked_by FROM private.designer_users
    WHERE designer_username = 'deleted-designer'$$,
  ARRAY[NULL::uuid],
  'deleting an account clears designer links it created'
);

SELECT throws_ok(
  $$DELETE FROM auth.users WHERE id = 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb'$$,
  '23001',
  'The last admin cannot be removed',
  'the remaining admin becomes the last admin'
);

SELECT lives_ok(
  $$DELETE FROM auth.users WHERE id = 'cccccccc-cccc-cccc-cccc-cccccccccccc'$$,
  'a non-admin account can be deleted'
);
SELECT is_empty(
  $$SELECT user_id FROM public.user_settings
    WHERE user_id = 'cccccccc-cccc-cccc-cccc-cccccccccccc'$$,
  'deleting an account removes its settings'
);
SELECT is_empty(
  $$SELECT designer_username FROM private.designer_users
    WHERE auth_user_id = 'cccccccc-cccc-cccc-cccc-cccccccccccc'$$,
  'deleting an account removes its designer link'
);
SELECT results_eq(
  $$SELECT username FROM public.designers WHERE username = 'deleted-designer'$$,
  ARRAY['deleted-designer'],
  'deleting an account keeps its public designer record'
);
SELECT results_eq(
  $$SELECT count(*)::int FROM private.user_roles WHERE role = 'admin'$$,
  ARRAY[1],
  'one admin remains'
);

SELECT * FROM finish();
ROLLBACK;
