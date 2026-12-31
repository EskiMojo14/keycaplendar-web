BEGIN;

SELECT plan(13);

INSERT INTO auth.users (id, email)
VALUES
  ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'palette-editor@example.com'),
  ('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', 'palette-designer@example.com'),
  ('cccccccc-cccc-cccc-cccc-cccccccccccc', 'palette-member@example.com');
INSERT INTO private.user_roles (user_id, role)
VALUES ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'editor');
INSERT INTO public.profiles (name) VALUES ('Palette Test Profile');
INSERT INTO public.designers (username) VALUES ('palette-designer');
INSERT INTO private.designer_users (designer_username, auth_user_id)
VALUES ('palette-designer', 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb');
INSERT INTO public.keysets (id, profile, colorway, ic_date, thumbnail, square_thumbnail, details)
VALUES
  ('palette-owned', 'Palette Test Profile', 'Owned', '2026-01-01', 'thumbnail', 'thumbnail', 'details'),
  ('palette-other', 'Palette Test Profile', 'Other', '2026-01-01', 'thumbnail', 'thumbnail', 'details');
INSERT INTO public.designs (designer_name, keyset_id)
VALUES ('palette-designer', 'palette-owned');
INSERT INTO public.color_systems (name) VALUES ('Palette test');
INSERT INTO public.colors (system_name, code, hex)
VALUES ('Palette test', 'A', '#112233'), ('Palette test', 'B', '#445566'),
  ('Palette test', 'Unknown', NULL);
INSERT INTO public.keyset_colors (keyset_id, system_name, color_code)
VALUES ('palette-owned', 'Palette test', 'A'), ('palette-owned', 'Palette test', 'B'),
  ('palette-owned', 'Palette test', 'Unknown');

SET LOCAL ROLE authenticated;
SET LOCAL request.jwt.claim.sub = 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb';
SELECT lives_ok(
  $$SELECT public.set_keyset_palette('palette-owned', 'Palette test', 'A', 'Palette test', 'B')$$,
  'a linked designer can choose both palette colours'
);
SELECT results_eq(
  $$SELECT color_code, is_primary, is_accent FROM public.keyset_colors
    WHERE keyset_id = 'palette-owned' AND (is_primary OR is_accent) ORDER BY color_code$$,
  $$VALUES ('A'::text, true, false), ('B'::text, false, true)$$,
  'primary and accent are stored on their colour assignments'
);
SELECT lives_ok(
  $$SELECT public.set_keyset_palette('palette-owned', 'Palette test', 'B', 'Palette test', 'A')$$,
  'both roles can be swapped atomically'
);
SELECT throws_ok(
  $$SELECT public.set_keyset_palette('palette-owned', 'Palette test', 'Unknown', 'Palette test', 'A')$$,
  '22023', NULL, 'a colour without a hex value cannot be chosen'
);
SELECT throws_ok(
  $$SELECT public.set_keyset_palette('palette-owned', 'Palette test', 'Missing', NULL, NULL)$$,
  '22023', NULL, 'an unassigned colour cannot be chosen'
);
SELECT is(
  (SELECT color_code FROM public.keyset_colors WHERE keyset_id = 'palette-owned' AND is_primary),
  'B', 'failed updates preserve the previous selection'
);
SELECT throws_ok(
  $$UPDATE public.keyset_colors SET is_primary = true
    WHERE keyset_id = 'palette-owned' AND color_code = 'A'$$,
  '23505', NULL, 'at most one primary colour is allowed'
);
SELECT lives_ok(
  $$SELECT public.set_keyset_palette('palette-owned', 'Palette test', 'A', 'Palette test', 'A')$$,
  'the same colour can serve both roles'
);
SELECT throws_ok(
  $$SELECT public.set_keyset_palette('palette-other', NULL, NULL, NULL, NULL)$$,
  '42501', NULL, 'designers cannot choose palettes for other sets'
);
SET LOCAL request.jwt.claim.sub = 'cccccccc-cccc-cccc-cccc-cccccccccccc';
SELECT throws_ok(
  $$SELECT public.set_keyset_palette('palette-owned', NULL, NULL, NULL, NULL)$$,
  '42501', NULL, 'ordinary users cannot choose palettes'
);
SET LOCAL request.jwt.claim.sub = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa';
SELECT lives_ok(
  $$UPDATE public.colors SET hex = NULL WHERE system_name = 'Palette test' AND code = 'A'$$,
  'editors can clear the hex value of a selected colour'
);
SELECT lives_ok(
  $$UPDATE public.colors SET code = 'Renamed' WHERE system_name = 'Palette test' AND code = 'A'$$,
  'renaming a selected colour without a hex value preserves its assignment'
);
SELECT throws_ok(
  $$UPDATE public.keyset_colors SET color_code = 'Unknown'
    WHERE keyset_id = 'palette-owned' AND color_code = 'Renamed'$$,
  '23514', NULL, 'moving a selected role to another colour without a hex is rejected'
);

SELECT * FROM finish();
ROLLBACK;
