BEGIN;

SELECT plan(16);

INSERT INTO public.manufacturers (name) VALUES ('Defaults Maker'), ('Override Maker');
INSERT INTO public.materials (name) VALUES ('Defaults Material'), ('Override Material');
INSERT INTO public.profiles (name, default_manufacturer, default_material, default_sculpt)
VALUES ('Defaults Profile', 'Defaults Maker', 'Defaults Material', ARRAY['1', '2']);
INSERT INTO public.profiles (name) VALUES ('Empty Defaults Profile');
INSERT INTO public.keysets (id, profile, colorway, ic_date, thumbnail, details, manufacturer, material, sculpt)
VALUES
  ('defaults-inherited', 'Defaults Profile', 'Inherited', '2026-01-01', '', '', NULL, NULL, NULL),
  ('defaults-override', 'Defaults Profile', 'Override', '2026-01-01', '', '',
    'Override Maker', 'Override Material', ARRAY['3', '4']),
  ('defaults-mixed', 'Defaults Profile', 'Mixed', '2026-01-01', '', '',
    NULL, 'Override Material', NULL),
  ('defaults-empty', 'Empty Defaults Profile', 'Empty', '2026-01-01', '', '', NULL, NULL, NULL);

SELECT results_eq(
  $$SELECT manufacturer, material, sculpt FROM public.keysets_with_status WHERE id = 'defaults-inherited'$$,
  $$VALUES ('Defaults Maker'::text, 'Defaults Material'::text, ARRAY['1', '2'])$$,
  'null keyset values inherit the profile defaults'
);
SELECT results_eq(
  $$SELECT manufacturer, material, sculpt FROM public.keysets_with_status WHERE id = 'defaults-override'$$,
  $$VALUES ('Override Maker'::text, 'Override Material'::text, ARRAY['3', '4'])$$,
  'keyset values override each default'
);
SELECT results_eq(
  $$SELECT manufacturer, material, sculpt FROM public.keysets_with_status WHERE id = 'defaults-mixed'$$,
  $$VALUES ('Defaults Maker'::text, 'Override Material'::text, ARRAY['1', '2'])$$,
  'each field inherits independently'
);
SELECT results_eq(
  $$SELECT manufacturer, material, sculpt FROM public.keysets_with_status WHERE id = 'defaults-empty'$$,
  $$VALUES (NULL::text, NULL::text, NULL::text[])$$,
  'missing profile and keyset values remain unknown'
);
SELECT throws_ok(
  $$UPDATE public.profiles SET default_sculpt = '{}' WHERE name = 'Defaults Profile'$$,
  '23514', NULL, 'an empty default sculpt is rejected'
);
SELECT throws_ok(
  $$UPDATE public.profiles SET default_sculpt = ARRAY['1', NULL] WHERE name = 'Defaults Profile'$$,
  '23514', NULL, 'a null default sculpt label is rejected'
);
SELECT throws_ok(
  $$UPDATE public.profiles SET default_sculpt = ARRAY[''] WHERE name = 'Defaults Profile'$$,
  '23514', NULL, 'an empty default sculpt label is rejected'
);
SELECT throws_ok(
  $$UPDATE public.profiles SET default_sculpt = ARRAY[['1', '2'], ['3', '4']] WHERE name = 'Defaults Profile'$$,
  '23514', NULL, 'a multidimensional default sculpt is rejected'
);
SELECT throws_ok(
  $$UPDATE public.profiles SET default_manufacturer = 'Missing Maker' WHERE name = 'Defaults Profile'$$,
  '23503', NULL, 'default manufacturers must exist'
);
SELECT throws_ok(
  $$UPDATE public.profiles SET default_material = 'Missing Material' WHERE name = 'Defaults Profile'$$,
  '23503', NULL, 'default materials must exist'
);
SELECT throws_ok(
  $$DELETE FROM public.manufacturers WHERE name = 'Defaults Maker'$$,
  '23503', NULL, 'a manufacturer referenced by a profile cannot be deleted'
);
SELECT throws_ok(
  $$DELETE FROM public.materials WHERE name = 'Defaults Material'$$,
  '23503', NULL, 'a material referenced by a profile cannot be deleted'
);
UPDATE public.profiles SET default_material = 'Override Material', default_sculpt = ARRAY['R1', 'R2']
WHERE name = 'Defaults Profile';
SELECT results_eq(
  $$SELECT material, sculpt FROM public.keysets_with_status WHERE id = 'defaults-inherited'$$,
  $$VALUES ('Override Material'::text, ARRAY['R1', 'R2'])$$,
  'changes to defaults immediately affect inheriting keysets'
);
SELECT is(
  (SELECT sculpt FROM public.keysets_with_status WHERE id = 'defaults-override'),
  ARRAY['3', '4'], 'changing defaults leaves overrides intact'
);
SET LOCAL ROLE anon;
SELECT is(
  (SELECT sculpt FROM public.search_keysets('Inherited') WHERE id = 'defaults-inherited'),
  ARRAY['R1', 'R2'], 'anonymous search sees inherited values'
);
SELECT is(
  (SELECT material FROM public.keyset_results(p_profiles => ARRAY['Defaults Profile'])
    WHERE id = 'defaults-inherited'),
  'Override Material', 'anonymous catalogue results see inherited values'
);

SELECT * FROM finish();
ROLLBACK;
