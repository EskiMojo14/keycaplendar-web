BEGIN;

SELECT plan(10);

INSERT INTO public.profiles (name) VALUES ('Material Test Profile');
INSERT INTO public.keysets
  (id, profile, colorway, ic_date, thumbnail, details, material)
VALUES
  ('material-unset', 'Material Test Profile', 'Unset', '2026-01-01', 'thumbnail', 'details', NULL),
  ('material-set', 'Material Test Profile', 'ABS', '2026-01-01', 'thumbnail', 'details', 'ABS');
INSERT INTO auth.users (id, email)
VALUES ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'material-editor@example.com');
INSERT INTO private.user_roles (user_id, role)
VALUES ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'editor');

SELECT results_eq(
  $$SELECT name FROM public.materials ORDER BY name$$,
  $$VALUES ('ABS'::text), ('Aluminium'), ('PBT')$$,
  'ABS, Aluminium, and PBT are seeded materials'
);
SELECT is(
  (SELECT material FROM public.keysets WHERE id = 'material-unset'),
  NULL::text,
  'keysets can have no recorded material'
);
SELECT is(
  (SELECT material FROM public.keysets_with_status WHERE id = 'material-set'),
  'ABS'::text,
  'keysets with status exposes the material'
);
SELECT throws_ok(
  $$INSERT INTO public.keysets
    (id, profile, colorway, ic_date, thumbnail, details, material)
    VALUES ('material-invalid', 'Material Test Profile', 'Invalid', '2026-01-01',
      'thumbnail', 'details', 'Unknown')$$,
  '23503', NULL, 'keysets can only reference a catalogue material'
);

SET LOCAL ROLE anon;
SELECT results_eq(
  $$SELECT name FROM public.materials ORDER BY name$$,
  $$VALUES ('ABS'::text), ('Aluminium'), ('PBT')$$,
  'anonymous users can read the material catalogue'
);
SELECT throws_ok(
  $$INSERT INTO public.materials (name) VALUES ('Anonymous Material')$$,
  '42501', NULL, 'anonymous users cannot modify the material catalogue'
);

SET LOCAL ROLE authenticated;
SET LOCAL request.jwt.claim.sub = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa';
SELECT lives_ok(
  $$INSERT INTO public.materials (name) VALUES ('POM')$$,
  'editors can add catalogue materials'
);
SELECT results_eq(
  $$UPDATE public.materials SET name = 'ABS Plus' WHERE name = 'ABS'
    RETURNING name$$,
  ARRAY['ABS Plus'],
  'editors can rename catalogue materials'
);
SELECT throws_ok(
  $$DELETE FROM public.materials WHERE name = 'ABS Plus'$$,
  '23503', NULL, 'materials referenced by keysets cannot be deleted'
);
SELECT is(
  (SELECT material FROM public.keysets WHERE id = 'material-set'),
  'ABS Plus'::text,
  'renaming a material updates referencing keysets'
);

SELECT * FROM finish();
ROLLBACK;
