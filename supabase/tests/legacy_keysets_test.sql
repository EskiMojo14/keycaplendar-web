BEGIN;

SELECT plan(5);

INSERT INTO public.profiles (name) VALUES ('Legacy Keysets Test Profile');
INSERT INTO public.designers (username) VALUES ('legacy-keysets-test-designer');
INSERT INTO public.keysets (id, profile, colorway, ic_date, thumbnail, square_thumbnail, details)
VALUES ('legacy-keysets-one', 'Legacy Keysets Test Profile', 'One', '2026-01-01', 'thumbnail', 'thumbnail', 'details');
INSERT INTO public.designs (designer_name, keyset_id)
VALUES ('legacy-keysets-test-designer', 'legacy-keysets-one');

INSERT INTO private.legacy_keysets (keyset_id) VALUES ('legacy-keysets-one');

SELECT throws_ok(
  $$INSERT INTO private.legacy_keysets (keyset_id) VALUES ('legacy-keysets-missing')$$,
  '23503', NULL, 'an imported keyset must exist'
);

SET LOCAL ROLE anon;
SELECT throws_ok(
  $$SELECT * FROM private.legacy_keysets$$,
  '42501', NULL, 'anonymous users cannot read imported keysets'
);

SET LOCAL ROLE authenticated;
SELECT throws_ok(
  $$SELECT * FROM private.legacy_keysets$$,
  '42501', NULL, 'signed-in users cannot read imported keysets'
);

RESET ROLE;

SELECT throws_ok(
  $$UPDATE public.keysets SET id = 'legacy-keysets-renamed' WHERE id = 'legacy-keysets-one'$$,
  '23503', NULL, 'an imported keyset keeps its legacy ID'
);

DELETE FROM public.keysets WHERE id = 'legacy-keysets-one';
SELECT is_empty(
  $$SELECT * FROM private.legacy_keysets WHERE keyset_id = 'legacy-keysets-one'$$,
  'deleting a keyset removes its import record'
);

SELECT * FROM finish();
ROLLBACK;
