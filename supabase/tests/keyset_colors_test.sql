BEGIN;

SELECT plan(46);

INSERT INTO auth.users (id, email)
VALUES
  ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'color-admin@example.com'),
  ('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', 'color-editor@example.com'),
  ('cccccccc-cccc-cccc-cccc-cccccccccccc', 'color-designer@example.com'),
  ('dddddddd-dddd-dddd-dddd-dddddddddddd', 'color-member@example.com');

INSERT INTO private.user_roles (user_id, role)
VALUES
  ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'admin'),
  ('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', 'editor');

INSERT INTO public.profiles (name) VALUES ('Color Test Profile');
INSERT INTO public.designers (username) VALUES ('color-designer');
INSERT INTO private.designer_users (designer_username, auth_user_id)
VALUES ('color-designer', 'cccccccc-cccc-cccc-cccc-cccccccccccc');
INSERT INTO public.keysets (id, profile, colorway, ic_date, thumbnail, details)
VALUES
  ('color-owned', 'Color Test Profile', 'Black', '2026-01-01', 'thumbnail', 'details'),
  ('color-other', 'Color Test Profile', 'White', '2026-01-01', 'thumbnail', 'details');
INSERT INTO public.designs (designer_name, keyset_id)
VALUES ('color-designer', 'color-owned');

SET LOCAL ROLE anon;
SELECT results_eq(
  $$SELECT code FROM public.colors WHERE system_name = 'Generic' ORDER BY code$$,
  $$VALUES ('Beige'::text), ('Black'), ('Blue'), ('Brown'), ('Cyan'), ('Green'),
    ('Grey'), ('Orange'), ('Pink'), ('Purple'), ('Red'), ('Teal'), ('White'), ('Yellow')$$,
  'anonymous users can read the fourteen initial generic colours'
);
SELECT results_eq(
  $$SELECT code, hex FROM public.colors WHERE system_name = 'Generic' ORDER BY code$$,
  $$VALUES ('Beige'::text, '#d6c3a3'::text), ('Black', '#000000'),
    ('Blue', '#2196f3'), ('Brown', '#795548'), ('Cyan', '#00bcd4'),
    ('Green', '#4caf50'), ('Grey', '#9e9e9e'), ('Orange', '#ff9800'),
    ('Pink', '#e91e63'), ('Purple', '#9c27b0'), ('Red', '#f44336'),
    ('Teal', '#009688'), ('White', '#ffffff'), ('Yellow', '#ffeb3b')$$,
  'anonymous users can read the generic colour hex values'
);
SELECT is(
  (SELECT is_generic FROM public.color_systems WHERE name = 'Generic'),
  true,
  'the seeded colour system is marked as generic'
);
SELECT throws_ok(
  $$INSERT INTO public.color_systems (name) VALUES ('Anonymous System')$$,
  '42501', NULL, 'anonymous users cannot create colour systems'
);
SELECT throws_ok(
  $$INSERT INTO public.keyset_colors (keyset_id, system_name, color_code)
    VALUES ('color-owned', 'Generic', 'Red')$$,
  '42501', NULL, 'anonymous users cannot assign colours'
);
SELECT throws_ok(
  $$UPDATE public.colors SET code = 'Anon' WHERE system_name = 'Generic' AND code = 'Red'$$,
  '42501', NULL, 'anonymous users cannot update shared colours'
);
SELECT throws_ok(
  $$DELETE FROM public.colors WHERE system_name = 'Generic' AND code = 'Red'$$,
  '42501', NULL, 'anonymous users cannot delete shared colours'
);

SET LOCAL ROLE authenticated;
SET LOCAL request.jwt.claim.sub = 'dddddddd-dddd-dddd-dddd-dddddddddddd';
SELECT throws_ok(
  $$INSERT INTO public.colors (system_name, code) VALUES ('Generic', 'Member colour')$$,
  '42501', NULL, 'ordinary users cannot create colours'
);
SELECT throws_ok(
  $$INSERT INTO public.keyset_colors (keyset_id, system_name, color_code)
    VALUES ('color-owned', 'Generic', 'Red')$$,
  '42501', NULL, 'ordinary users cannot assign colours'
);
SELECT is_empty(
  $$UPDATE public.colors SET code = 'Member' WHERE system_name = 'Generic' AND code = 'Red'
    RETURNING code$$,
  'ordinary users cannot update shared colours'
);
SELECT is_empty(
  $$DELETE FROM public.colors WHERE system_name = 'Generic' AND code = 'Red'
    RETURNING code$$,
  'ordinary users cannot delete shared colours'
);

SET LOCAL request.jwt.claim.sub = 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb';
SELECT lives_ok(
  $$INSERT INTO public.color_systems (name) VALUES ('Colour Test System')$$,
  'editors can create colour systems'
);
SELECT lives_ok(
  $$INSERT INTO public.colors (system_name, code) VALUES ('Colour Test System', 'U9')$$,
  'editors can create colour references'
);
SELECT is(
  (SELECT hex FROM public.colors WHERE system_name = 'Colour Test System' AND code = 'U9'),
  NULL::text,
  'colour references can omit the hex value'
);
SELECT results_eq(
  $$UPDATE public.colors SET hex = '#a1b2c3' WHERE system_name = 'Colour Test System' AND code = 'U9'
    RETURNING hex$$,
  ARRAY['#a1b2c3'],
  'editors can set an opaque lowercase hex value'
);
SELECT throws_ok(
  $$UPDATE public.colors SET hex = '#A1B2C3' WHERE system_name = 'Colour Test System' AND code = 'U9'$$,
  '23514', NULL, 'uppercase hex values are rejected'
);
SELECT throws_ok(
  $$UPDATE public.colors SET hex = '#abc' WHERE system_name = 'Colour Test System' AND code = 'U9'$$,
  '23514', NULL, 'short hex values are rejected'
);
SELECT throws_ok(
  $$UPDATE public.colors SET hex = '#a1b2c380' WHERE system_name = 'Colour Test System' AND code = 'U9'$$,
  '23514', NULL, 'hex values cannot include an alpha channel'
);
SELECT throws_ok(
  $$INSERT INTO public.color_systems (name) VALUES ('colour test system')$$,
  '23505', NULL, 'system names cannot differ only by case'
);
SELECT throws_ok(
  $$INSERT INTO public.colors (system_name, code) VALUES ('Colour Test System', 'u9')$$,
  '23505', NULL, 'codes cannot differ only by case within a system'
);
SELECT throws_ok(
  $$INSERT INTO public.colors (system_name, code) VALUES ('Colour Test System', 'U 9')$$,
  '23505', NULL, 'codes cannot differ only by spacing within a system'
);
SELECT throws_ok(
  $$INSERT INTO public.colors (system_name, code) VALUES ('Colour Test System', ' U9 ')$$,
  '23514', NULL, 'colour codes cannot have surrounding whitespace'
);
SELECT lives_ok(
  $$INSERT INTO public.keyset_colors (keyset_id, system_name, color_code)
    VALUES ('color-other', 'Colour Test System', 'U9')$$,
  'editors can assign colours to any set'
);
SELECT throws_ok(
  $$INSERT INTO public.keyset_colors (keyset_id, system_name, color_code)
    VALUES ('color-other', 'Colour Test System', 'missing')$$,
  '23503', NULL, 'a colour assignment must refer to an existing colour'
);
SELECT throws_ok(
  $$INSERT INTO public.keyset_colors (keyset_id, system_name, color_code)
    VALUES ('color-other', 'Colour Test System', 'U9')$$,
  '23505', NULL, 'a colour cannot be assigned twice to the same set'
);

SET LOCAL request.jwt.claim.sub = 'cccccccc-cccc-cccc-cccc-cccccccccccc';
SELECT throws_ok(
  $$INSERT INTO public.color_systems (name) VALUES ('Designer System')$$,
  '42501', NULL, 'designers cannot create shared systems'
);
SELECT throws_ok(
  $$INSERT INTO public.colors (system_name, code) VALUES ('Colour Test System', 'Designer colour')$$,
  '42501', NULL, 'designers cannot create shared colours'
);
SELECT is_empty(
  $$UPDATE public.colors SET code = 'Designer colour' WHERE system_name = 'Colour Test System' AND code = 'U9'
    RETURNING code$$,
  'designers cannot alter shared colour codes'
);
SELECT lives_ok(
  $$INSERT INTO public.keyset_colors (keyset_id, system_name, color_code)
    VALUES ('color-owned', 'Colour Test System', 'U9'), ('color-owned', 'Generic', 'Red')$$,
  'designers can assign precise and generic colours to their own sets'
);
SELECT throws_ok(
  $$INSERT INTO public.keyset_colors (keyset_id, system_name, color_code)
    VALUES ('color-other', 'Generic', 'Red')$$,
  '42501', NULL, 'designers cannot assign colours to other sets'
);
SELECT throws_ok(
  $$UPDATE public.keyset_colors SET keyset_id = 'color-other'
    WHERE keyset_id = 'color-owned' AND system_name = 'Generic' AND color_code = 'Red'$$,
  '42501', NULL, 'designers cannot move an assignment to another set'
);
SELECT is_empty(
  $$DELETE FROM public.keyset_colors WHERE keyset_id = 'color-other' RETURNING keyset_id$$,
  'designers cannot remove colours from other sets'
);
SELECT results_eq(
  $$UPDATE public.keyset_colors SET color_code = 'Blue'
    WHERE keyset_id = 'color-owned' AND system_name = 'Generic' AND color_code = 'Red'
    RETURNING color_code$$,
  ARRAY['Blue'],
  'designers can update their own colour assignments'
);
SELECT results_eq(
  $$DELETE FROM public.keyset_colors
    WHERE keyset_id = 'color-owned' AND system_name = 'Generic' AND color_code = 'Blue'
    RETURNING color_code$$,
  ARRAY['Blue'],
  'designers can remove their own colour assignments'
);

SET LOCAL ROLE anon;
SELECT is(
  (SELECT hex FROM public.colors WHERE system_name = 'Colour Test System' AND code = 'U9'),
  '#a1b2c3',
  'public readers can see the hex value'
);
SELECT results_eq(
  $$SELECT keyset_id FROM public.keyset_colors
    WHERE system_name = 'Colour Test System' AND color_code = 'U9' ORDER BY keyset_id$$,
  ARRAY['color-other', 'color-owned'],
  'public readers can find sets sharing a precise colour'
);
SELECT is_empty(
  $$SELECT keyset_id FROM public.keyset_colors
    WHERE system_name = 'Generic' AND color_code = 'Red'$$,
  'assigning a precise colour does not automatically assign a generic tag'
);

SET LOCAL ROLE authenticated;
SET LOCAL request.jwt.claim.sub = 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb';
SELECT results_eq(
  $$UPDATE public.colors SET hex = NULL WHERE system_name = 'Colour Test System' AND code = 'U9'
    RETURNING hex$$,
  $$VALUES (NULL::text)$$,
  'editors can clear the hex value'
);
SELECT lives_ok(
  $$INSERT INTO public.keyset_colors (keyset_id, system_name, color_code)
    VALUES ('color-owned', 'Generic', 'Red'), ('color-other', 'Generic', 'Red')$$,
  'editors can assign the same generic colour to multiple sets'
);
SET LOCAL ROLE anon;
SELECT results_eq(
  $$SELECT keyset_id FROM public.keyset_colors
    WHERE system_name = 'Generic' AND color_code = 'Red' ORDER BY keyset_id$$,
  ARRAY['color-other', 'color-owned'],
  'public readers can find sets sharing a generic colour'
);

SET LOCAL ROLE authenticated;
SELECT results_eq(
  $$UPDATE public.colors SET code = 'U10' WHERE system_name = 'Colour Test System' AND code = 'U9'
    RETURNING code$$,
  ARRAY['U10'],
  'editors can correct a colour code'
);
SELECT results_eq(
  $$SELECT keyset_id FROM public.keyset_colors
    WHERE system_name = 'Colour Test System' AND color_code = 'U10' ORDER BY keyset_id$$,
  ARRAY['color-other', 'color-owned'],
  'correcting a colour code preserves its keyset links'
);
SELECT results_eq(
  $$UPDATE public.color_systems SET name = 'Renamed Colour Test System' WHERE name = 'Colour Test System' RETURNING name$$,
  ARRAY['Renamed Colour Test System'],
  'editors can correct a system name'
);
SELECT results_eq(
  $$SELECT keyset_id FROM public.keyset_colors
    WHERE system_name = 'Renamed Colour Test System' AND color_code = 'U10' ORDER BY keyset_id$$,
  ARRAY['color-other', 'color-owned'],
  'correcting a system name preserves its colour and keyset links'
);

SET LOCAL request.jwt.claim.sub = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa';
SELECT results_eq(
  $$DELETE FROM public.color_systems WHERE name = 'Renamed Colour Test System' RETURNING name$$,
  ARRAY['Renamed Colour Test System'],
  'admins can remove colour systems'
);
SELECT is_empty(
  $$SELECT keyset_id FROM public.keyset_colors WHERE system_name = 'Renamed Colour Test System'$$,
  'deleting a colour system removes its colours and assignments'
);

SELECT * FROM finish();
ROLLBACK;
