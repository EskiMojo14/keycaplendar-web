BEGIN;

SELECT plan(9);

INSERT INTO public.profiles (name) VALUES ('QNN'), ('QNNX'), ('QMN');
INSERT INTO public.keysets (id, profile, colorway, ic_date, thumbnail, details)
VALUES
  ('search-exact', 'QNN', 'Maroon', '2026-01-01', 'thumbnail', 'details'),
  ('search-partial', 'QNNX', 'Maroon', '2026-01-01', 'thumbnail', 'details'),
  ('search-one-edit', 'QMN', 'Maroon', '2026-01-01', 'thumbnail', 'details'),
  ('search-rank-exact', 'QNN', 'Maroonz', '2026-01-01', 'thumbnail', 'details'),
  ('search-rank-fuzzy', 'QNN', 'Maroonxyz', '2026-01-01', 'thumbnail', 'details');
INSERT INTO public.keysets (id, profile, colorway, ic_date, thumbnail, details)
VALUES ('search-long', 'QNN', repeat('x', 256), '2026-01-01', 'thumbnail', 'details');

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
  $$SELECT id FROM public.search_keysets(repeat('x', 256))$$,
  'search terms longer than the Levenshtein limit do not fail'
);
SELECT lives_ok(
  $$SELECT id FROM public.search_keysets(repeat('x', 254) || 'y')$$,
  'names longer than the Levenshtein limit do not fail'
);

SELECT * FROM finish();
ROLLBACK;
