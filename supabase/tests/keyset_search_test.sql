BEGIN;

SELECT plan(16);

INSERT INTO public.profiles (name) VALUES ('QNN'), ('QNNX'), ('QMN');
INSERT INTO public.keysets (id, profile, colorway, ic_date, thumbnail, square_thumbnail, details)
VALUES
  ('search-exact', 'QNN', 'Maroon', '2026-01-01', 'thumbnail', 'thumbnail', 'details'),
  ('search-partial', 'QNNX', 'Maroon', '2026-01-01', 'thumbnail', 'thumbnail', 'details'),
  ('search-one-edit', 'QMN', 'Maroon', '2026-01-01', 'thumbnail', 'thumbnail', 'details'),
  ('search-rank-exact', 'QNN', 'Maroonz', '2026-01-01', 'thumbnail', 'thumbnail', 'details'),
  ('search-rank-fuzzy', 'QNN', 'Maroonxyz', '2026-01-01', 'thumbnail', 'thumbnail', 'details');
UPDATE public.profiles SET default_material = 'ABS' WHERE name = 'QNN';
INSERT INTO public.keysets (id, profile, colorway, ic_date, thumbnail, square_thumbnail, details, material, revision)
VALUES
  ('search-material', 'QNN', 'Teal', '2026-01-01', 'thumbnail', 'thumbnail', 'details', 'PBT', 'r2'),
  ('search-default-material', 'QNN', 'Plum', '2026-01-01', 'thumbnail', 'thumbnail', 'details', 'ABS', NULL);
INSERT INTO public.keysets (id, profile, colorway, ic_date, thumbnail, square_thumbnail, details)
VALUES ('search-long', 'QNN', repeat('x', 256), '2026-01-01', 'thumbnail', 'thumbnail', 'details');

SET LOCAL ROLE anon;

SELECT results_eq(
  $$SELECT id FROM public.search_keysets('QNN')
    WHERE id IN ('search-exact', 'search-partial', 'search-one-edit')$$,
  $$VALUES ('search-exact'::text), ('search-partial'), ('search-one-edit')$$,
  'exact and partial matches rank ahead of a one-edit profile match'
);
SELECT ok(
  EXISTS (SELECT 1 FROM public.search_keysets('QNM') WHERE id = 'search-exact'),
  'a short profile with a single substituted character matches'
);
SELECT ok(
  EXISTS (SELECT 1 FROM public.search_keysets('QNN Maroonn') WHERE id = 'search-exact'),
  'a full name with one extra character matches'
);
SELECT ok(
  NOT EXISTS (SELECT 1 FROM public.search_keysets('QAA') WHERE id = 'search-exact'),
  'two edits do not match short profile names'
);
SELECT ok(
  EXISTS (SELECT 1 FROM public.search_keysets('Maroonxyz') WHERE id = 'search-exact'),
  'existing trigram matching remains available for longer queries'
);
SELECT results_eq(
  $$SELECT id FROM public.search_keysets('Maroonz')
    WHERE id IN ('search-rank-exact', 'search-exact', 'search-rank-fuzzy')$$,
  $$VALUES ('search-rank-exact'::text), ('search-exact'), ('search-rank-fuzzy')$$,
  'one-edit matches rank after literal matches and before trigram-only matches'
);
SELECT is_empty(
  $$SELECT id FROM public.search_keysets('   ')$$,
  'blank searches return no results'
);
SELECT lives_ok(
  $$SELECT id FROM public.search_keysets(repeat('x', 99) || 'y')$$,
  'names longer than the Levenshtein limit do not fail'
);
SELECT ok(
  EXISTS (SELECT 1 FROM public.search_keysets(repeat('x', 100)) WHERE id = 'search-long'),
  'searches of up to 100 characters match'
);
SELECT is_empty(
  $$SELECT id FROM public.search_keysets(repeat('x', 101))$$,
  'longer searches return no results'
);

SELECT is(
  (SELECT id FROM public.search_keysets('QNN PBT Teal r2') LIMIT 1),
  'search-material',
  'a heading with its material and revision is an exact match'
);
SELECT ok(
  EXISTS (SELECT 1 FROM public.search_keysets('QNN Teal r2') WHERE id = 'search-material'),
  'a name with its revision but no material matches'
);
SELECT ok(
  EXISTS (SELECT 1 FROM public.search_keysets('QNN PBT Tea') WHERE id = 'search-material'),
  'a heading prefix with the material matches'
);
SELECT ok(
  EXISTS (SELECT 1 FROM public.search_keysets('QN PBT Teal') WHERE id = 'search-material'),
  'a partial profile followed by the material and colourway matches'
);
SELECT ok(
  EXISTS (SELECT 1 FROM public.search_keysets('QNN PBT Teall') WHERE id = 'search-material'),
  'a heading with one extra character matches'
);
SELECT ok(
  EXISTS (SELECT 1 FROM public.search_keysets('PBT') WHERE id = 'search-material')
    AND NOT EXISTS (
      SELECT 1 FROM public.search_keysets('ABS') WHERE id = 'search-default-material'
    ),
  'a material matches only keysets whose heading names it'
);

SELECT * FROM finish();
ROLLBACK;
