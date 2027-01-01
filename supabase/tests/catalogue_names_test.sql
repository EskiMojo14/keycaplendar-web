BEGIN;

SELECT plan(12);

SELECT lives_ok(
  $$INSERT INTO public.profiles (name) VALUES ('Names Test')$$,
  'profiles accept a trimmed name'
);
SELECT throws_ok(
  $$INSERT INTO public.profiles (name) VALUES ('')$$,
  '23514', NULL, 'profiles reject a blank name'
);
SELECT throws_ok(
  $$INSERT INTO public.profiles (name) VALUES (' Names Test Padded ')$$,
  '23514', NULL, 'profiles reject a padded name'
);

SELECT lives_ok(
  $$INSERT INTO public.designers (username) VALUES ('Names Test')$$,
  'designers accept a trimmed name'
);
SELECT throws_ok(
  $$INSERT INTO public.designers (username) VALUES ('')$$,
  '23514', NULL, 'designers reject a blank name'
);
SELECT throws_ok(
  $$INSERT INTO public.designers (username) VALUES (' Names Test Padded ')$$,
  '23514', NULL, 'designers reject a padded name'
);

SELECT lives_ok(
  $$INSERT INTO public.vendors (name) VALUES ('Names Test')$$,
  'vendors accept a trimmed name'
);
SELECT throws_ok(
  $$INSERT INTO public.vendors (name) VALUES ('')$$,
  '23514', NULL, 'vendors reject a blank name'
);
SELECT throws_ok(
  $$INSERT INTO public.vendors (name) VALUES (' Names Test Padded ')$$,
  '23514', NULL, 'vendors reject a padded name'
);

SELECT lives_ok(
  $$INSERT INTO public.manufacturers (name) VALUES ('Names Test')$$,
  'manufacturers accept a trimmed name'
);
SELECT throws_ok(
  $$INSERT INTO public.manufacturers (name) VALUES ('')$$,
  '23514', NULL, 'manufacturers reject a blank name'
);
SELECT throws_ok(
  $$INSERT INTO public.manufacturers (name) VALUES (' Names Test Padded ')$$,
  '23514', NULL, 'manufacturers reject a padded name'
);

SELECT * FROM finish();
ROLLBACK;
