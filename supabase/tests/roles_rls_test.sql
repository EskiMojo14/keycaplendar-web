BEGIN;

SELECT plan(42);

INSERT INTO auth.users (id, email)
VALUES
  ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'admin@example.com'),
  ('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', 'editor@example.com'),
  ('cccccccc-cccc-cccc-cccc-cccccccccccc', 'designer@example.com'),
  ('dddddddd-dddd-dddd-dddd-dddddddddddd', 'second-designer@example.com'),
  ('eeeeeeee-eeee-eeee-eeee-eeeeeeeeeeee', 'member@example.com'),
  ('ffffffff-ffff-ffff-ffff-ffffffffffff', 'editor-designer@example.com');

INSERT INTO private.user_roles (user_id, role)
VALUES
  ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'admin'),
  ('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', 'editor'),
  ('ffffffff-ffff-ffff-ffff-ffffffffffff', 'editor');

INSERT INTO public.profiles (name)
VALUES ('Test Profile');

INSERT INTO public.designers (username)
VALUES ('designer-one'), ('designer-two'), ('designer-three');

INSERT INTO private.designer_users (designer_username, auth_user_id)
VALUES
  ('designer-one', 'cccccccc-cccc-cccc-cccc-cccccccccccc'),
  ('designer-three', 'ffffffff-ffff-ffff-ffff-ffffffffffff');

SET LOCAL ROLE anon;
SELECT results_eq(
  $$SELECT name FROM public.profiles WHERE name = 'Test Profile'$$,
  ARRAY['Test Profile'],
  'anonymous users can read public catalog data'
);
SELECT throws_ok(
  $$INSERT INTO public.profiles (name) VALUES ('Anonymous Profile')$$,
  '42501',
  NULL,
  'anonymous users cannot write catalog data'
);
SELECT throws_ok(
  $$SELECT public.current_roles()$$,
  '42501',
  NULL,
  'anonymous users cannot execute role RPCs'
);
SELECT throws_ok(
  $$SELECT public.current_designer_username()$$,
  '42501',
  NULL,
  'anonymous users cannot execute the designer identity RPC'
);
SELECT throws_ok(
  $$SELECT public.create_keyset(
      p_id => 'anonymous-keyset', p_profile => 'Test Profile', p_colorway => 'Black',
      p_ic_date => '2026-01-01', p_thumbnail => 'thumbnail', p_details => 'details',
      p_seed_color => '#ff0000'
    )$$,
  '42501',
  'permission denied for function create_keyset',
  'anonymous users cannot execute the keyset creation RPC'
);

SET LOCAL ROLE authenticated;
SET LOCAL request.jwt.claim.sub = 'eeeeeeee-eeee-eeee-eeee-eeeeeeeeeeee';
SELECT ok(
  pg_typeof(public.current_roles()) = 'public.account_role[]'::regtype,
  'current roles use the public account role array type'
);
SELECT results_eq(
  $$SELECT unnest(public.current_roles())$$,
  ARRAY[]::public.account_role[],
  'ordinary users have no application roles'
);
SELECT is_empty(
  $$SELECT designer_username FROM public.current_designer_username()$$,
  'users cannot discover another account designer mapping'
);
SELECT throws_ok(
  $$SELECT public.link_designer_user('designer-two', 'eeeeeeee-eeee-eeee-eeee-eeeeeeeeeeee')$$,
  '42501',
  NULL,
  'ordinary users cannot link designer accounts'
);
SELECT throws_ok(
  $$INSERT INTO public.keysets (
      id, profile, colorway, ic_date, thumbnail, details
    )
    VALUES (
      'unapproved-keyset', 'Test Profile', 'Black', '2026-01-01',
      'thumbnail', 'details'
    )$$,
  '42501',
  NULL,
  'designers and ordinary users cannot bypass atomic keyset creation'
);

SET LOCAL request.jwt.claim.sub = 'cccccccc-cccc-cccc-cccc-cccccccccccc';
SELECT results_eq(
  $$SELECT unnest(public.current_roles())$$,
  ARRAY['designer']::public.account_role[],
  'linked designer accounts receive the designer role'
);
SELECT results_eq(
  $$SELECT designer_username FROM public.current_designer_username()$$,
  ARRAY['designer-one'],
  'designers can discover only their own linked username'
);
SELECT results_eq(
  $$SELECT status, seed_color FROM public.create_keyset(
      p_id => 'designer-keyset',
      p_profile => 'Test Profile',
      p_colorway => 'Black',
      p_ic_date => '2026-01-01',
      p_thumbnail => 'thumbnail',
      p_details => 'details',
      p_status_override => 'closed',
      p_seed_color => '#ff0000'
    )$$,
  $$VALUES ('closed'::public.keyset_status, '#ff0000'::text)$$,
  'a designer creates a keyset with a status override and palette seed'
);
SELECT results_eq(
  $$SELECT status, seed_color FROM public.create_keyset(
      p_id => 'canceled-keyset',
      p_profile => 'Test Profile',
      p_colorway => 'Black',
      p_ic_date => '2026-01-01',
      p_thumbnail => 'thumbnail',
      p_details => 'details',
      p_status_override => 'canceled'
    )$$,
  $$VALUES ('canceled'::public.keyset_status, NULL::text)$$,
  'a designer can set a canceled status without supplying a palette seed'
);
SELECT results_eq(
  $$SELECT designer_name FROM public.designs
    WHERE keyset_id = 'designer-keyset'$$,
  ARRAY['designer-one'],
  'keyset creation also creates the designer relationship'
);
SELECT results_eq(
  $$UPDATE public.keysets SET notes = 'updated by designer'
    WHERE id = 'designer-keyset' RETURNING notes$$,
  ARRAY['updated by designer'],
  'a designer can update a keyset they designed'
);
SELECT throws_ok(
  $$UPDATE public.keysets SET seed_color = '#ff000080' WHERE id = 'designer-keyset'$$,
  '23514',
  NULL,
  'a keyset palette seed cannot include alpha'
);

SET LOCAL ROLE anon;
SELECT results_eq(
  $$SELECT seed_color FROM public.keysets_with_status WHERE id = 'designer-keyset'$$,
  ARRAY['#ff0000'],
  'anonymous catalog reads include the persisted palette seed'
);

SET LOCAL ROLE authenticated;
SET LOCAL request.jwt.claim.sub = 'dddddddd-dddd-dddd-dddd-dddddddddddd';
SELECT is_empty(
  $$UPDATE public.keysets SET notes = 'unauthorized update'
    WHERE id = 'designer-keyset' RETURNING id$$,
  'another designer cannot update a keyset they did not design'
);
SELECT results_eq(
  $$SELECT notes FROM public.keysets WHERE id = 'designer-keyset'$$,
  ARRAY['updated by designer'],
  'the denied designer update leaves the keyset unchanged'
);
SELECT is_empty(
  $$DELETE FROM public.keysets
    WHERE id = 'designer-keyset' RETURNING id$$,
  'another designer cannot delete a keyset they did not design'
);
SELECT results_eq(
  $$SELECT id FROM public.keysets WHERE id = 'designer-keyset'$$,
  ARRAY['designer-keyset'],
  'the denied designer delete leaves the keyset intact'
);

SET LOCAL request.jwt.claim.sub = 'cccccccc-cccc-cccc-cccc-cccccccccccc';
SELECT results_eq(
  $$DELETE FROM public.keysets
    WHERE id = 'designer-keyset' RETURNING id$$,
  ARRAY['designer-keyset'],
  'a designer can delete a keyset they designed'
);
SELECT is_empty(
  $$SELECT id FROM public.keysets WHERE id = 'designer-keyset'$$,
  'the designer deletion removes their keyset'
);

SET LOCAL request.jwt.claim.sub = 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb';
SELECT results_eq(
  $$SELECT unnest(public.current_roles())$$,
  ARRAY['editor']::public.account_role[],
  'editors receive the editor role'
);
SELECT lives_ok(
  $$INSERT INTO public.profiles (name) VALUES ('Editor Profile')$$,
  'editors can create catalog data'
);
SELECT lives_ok(
  $$UPDATE public.profiles SET name = 'Updated Editor Profile'
    WHERE name = 'Editor Profile'$$,
  'editors can update catalog data'
);
SELECT lives_ok(
  $$DELETE FROM public.profiles WHERE name = 'Updated Editor Profile'$$,
  'editors can delete catalog data'
);
SELECT throws_ok(
  $$SELECT public.link_designer_user(
      'designer-two', 'dddddddd-dddd-dddd-dddd-dddddddddddd'
    )$$,
  '42501',
  NULL,
  'editors cannot link designer accounts'
);
SELECT throws_ok(
  $$SELECT public.unlink_designer_user('designer-two')$$,
  '42501',
  NULL,
  'editors cannot unlink designer accounts'
);
SELECT throws_ok(
  $$DELETE FROM public.designers WHERE username = 'designer-one'$$,
  '23503',
  NULL,
  'editors cannot remove a linked designer account indirectly'
);
SELECT throws_ok(
  $$SELECT public.grant_editor('eeeeeeee-eeee-eeee-eeee-eeeeeeeeeeee')$$,
  '42501',
  NULL,
  'editors cannot grant editor access'
);

SET LOCAL request.jwt.claim.sub = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa';
SELECT results_eq(
  $$SELECT unnest(public.current_roles())$$,
  ARRAY['admin']::public.account_role[],
  'admins receive the admin role'
);
SET LOCAL request.jwt.claim.sub = 'ffffffff-ffff-ffff-ffff-ffffffffffff';
SELECT results_eq(
  $$SELECT unnest(public.current_roles())$$,
  ARRAY['designer', 'editor']::public.account_role[],
  'assigned and derived roles are returned together'
);
SET LOCAL request.jwt.claim.sub = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa';
SELECT lives_ok(
  $$SELECT public.link_designer_user(
      'designer-two', 'dddddddd-dddd-dddd-dddd-dddddddddddd'
    )$$,
  'admins can nominate designer accounts'
);
SET LOCAL request.jwt.claim.sub = 'dddddddd-dddd-dddd-dddd-dddddddddddd';
SELECT results_eq(
  $$SELECT unnest(public.current_roles())$$,
  ARRAY['designer']::public.account_role[],
  'nominated users receive the designer role'
);
SET LOCAL request.jwt.claim.sub = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa';
SELECT lives_ok(
  $$SELECT public.unlink_designer_user('designer-two')$$,
  'admins can revoke designer nominations'
);
SET LOCAL request.jwt.claim.sub = 'dddddddd-dddd-dddd-dddd-dddddddddddd';
SELECT results_eq(
  $$SELECT unnest(public.current_roles())$$,
  ARRAY[]::public.account_role[],
  'unlinking a designer removes the designer role'
);
SET LOCAL request.jwt.claim.sub = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa';
SELECT lives_ok(
  $$SELECT public.grant_editor('eeeeeeee-eeee-eeee-eeee-eeeeeeeeeeee')$$,
  'admins can grant editor access'
);
SET LOCAL request.jwt.claim.sub = 'eeeeeeee-eeee-eeee-eeee-eeeeeeeeeeee';
SELECT results_eq(
  $$SELECT unnest(public.current_roles())$$,
  ARRAY['editor']::public.account_role[],
  'a granted user receives the editor role'
);
SET LOCAL request.jwt.claim.sub = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa';
SELECT lives_ok(
  $$SELECT public.revoke_editor('eeeeeeee-eeee-eeee-eeee-eeeeeeeeeeee')$$,
  'admins can revoke editor access'
);
SET LOCAL request.jwt.claim.sub = 'eeeeeeee-eeee-eeee-eeee-eeeeeeeeeeee';
SELECT results_eq(
  $$SELECT unnest(public.current_roles())$$,
  ARRAY[]::public.account_role[],
  'revoking editor access removes the role'
);

SELECT * FROM finish();
ROLLBACK;
