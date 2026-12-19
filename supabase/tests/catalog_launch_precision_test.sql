BEGIN;

SELECT plan(41);

INSERT INTO public.profiles (name) VALUES ('Precision Test Profile');
INSERT INTO public.vendors (name) VALUES ('Country Unknown');
INSERT INTO auth.users (id, email)
VALUES ('cccccccc-cccc-cccc-cccc-cccccccccccc', 'precision-designer@example.com');
INSERT INTO public.designers (username) VALUES ('precision-designer');
INSERT INTO private.designer_users (designer_username, auth_user_id)
VALUES ('precision-designer', 'cccccccc-cccc-cccc-cccc-cccccccccccc');

INSERT INTO public.keysets (
  id, profile, colorway, ic_date, thumbnail, details, gb_launch, gb_launch_precision
)
VALUES
  ('no-launch', 'Precision Test Profile', 'Black', '2026-01-01', 'thumbnail', 'details', NULL, 'day'),
  ('today', 'Precision Test Profile', 'Black', '2026-01-01', 'thumbnail', 'details', CURRENT_DATE, 'day'),
  ('tomorrow', 'Precision Test Profile', 'Black', '2026-01-01', 'thumbnail', 'details', CURRENT_DATE + 1, 'day'),
  ('month', 'Precision Test Profile', 'Black', '2026-01-01', 'thumbnail', 'details', date_trunc('month', CURRENT_DATE)::date, 'month'),
  ('past-month', 'Precision Test Profile', 'Black', '2026-01-01', 'thumbnail', 'details', (date_trunc('month', CURRENT_DATE) - interval '1 month')::date, 'month'),
  ('past-day', 'Precision Test Profile', 'Black', '2026-01-01', 'thumbnail', 'details', CURRENT_DATE - 400, 'day'),
  ('quarter', 'Precision Test Profile', 'Black', '2026-01-01', 'thumbnail', 'details', date_trunc('quarter', CURRENT_DATE)::date, 'quarter'),
  ('year', 'Precision Test Profile', 'Black', '2026-01-01', 'thumbnail', 'details', date_trunc('year', CURRENT_DATE)::date, 'year');

SELECT is(
  (SELECT country FROM public.vendors WHERE name = 'Country Unknown'),
  NULL::text,
  'vendors can be created without a country'
);
SELECT lives_ok(
  $$INSERT INTO public.vendors (name, country) VALUES ('Country GB', 'GB')$$,
  'vendors can use an uppercase two-letter country code'
);
SELECT lives_ok(
  $$INSERT INTO public.vendors (name, country) VALUES ('Country Unverified', 'ZZ')$$,
  'country format checking does not validate membership in the ISO list'
);
SELECT throws_ok(
  $$INSERT INTO public.vendors (name, country) VALUES ('Country Lowercase', 'gb')$$,
  '23514', NULL, 'lowercase country codes are rejected'
);
SELECT throws_ok(
  $$INSERT INTO public.vendors (name, country) VALUES ('Country Long', 'GBR')$$,
  '23514', NULL, 'country codes longer than two letters are rejected'
);
SELECT throws_ok(
  $$INSERT INTO public.vendors (name, country) VALUES ('Country Digits', 'G1')$$,
  '23514', NULL, 'country codes must contain only ASCII letters'
);
SELECT throws_ok(
  $$INSERT INTO public.vendors (name, country) VALUES ('Country Empty', '')$$,
  '23514', NULL, 'empty country codes are rejected'
);
SELECT throws_ok(
  $$UPDATE public.vendors SET country = 'United Kingdom' WHERE name = 'Country GB'$$,
  '23514', NULL, 'country format is enforced on updates'
);
SELECT lives_ok(
  $$INSERT INTO public.manufacturers (name) VALUES ('Manufacturer Country Unknown')$$,
  'manufacturers can omit their country'
);
SELECT lives_ok(
  $$INSERT INTO public.manufacturers (name, country) VALUES ('Manufacturer Country GB', 'GB')$$,
  'manufacturers accept uppercase two-letter country codes'
);
SELECT lives_ok(
  $$INSERT INTO public.manufacturers (name, country) VALUES ('Manufacturer Country Unverified', 'ZZ')$$,
  'manufacturer country codes are checked for format, not ISO membership'
);
SELECT throws_ok(
  $$INSERT INTO public.manufacturers (name, country) VALUES ('Manufacturer Country Lowercase', 'gb')$$,
  '23514', NULL, 'manufacturer country codes must be uppercase'
);
SELECT throws_ok(
  $$INSERT INTO public.manufacturers (name, country) VALUES ('Manufacturer Country Long', 'GBR')$$,
  '23514', NULL, 'manufacturer country codes must contain two letters'
);
SELECT throws_ok(
  $$UPDATE public.manufacturers SET country = '' WHERE name = 'Manufacturer Country GB'$$,
  '23514', NULL, 'manufacturer country format is enforced on updates'
);
SELECT is((SELECT status FROM public.keysets_with_status WHERE id = 'no-launch'), 'ic'::public.keyset_status, 'an unknown launch remains in IC');
SELECT is((SELECT status FROM public.keysets_with_status WHERE id = 'today'), 'ongoing'::public.keyset_status, 'an exact launch starts on that day');
SELECT is((SELECT status FROM public.keysets_with_status WHERE id = 'tomorrow'), 'future'::public.keyset_status, 'an exact launch tomorrow remains future');
SELECT is(
  (SELECT status FROM public.keysets_with_status WHERE id = 'month'),
  CASE WHEN CURRENT_DATE = (date_trunc('month', CURRENT_DATE) + interval '1 month - 1 day')::date THEN 'ongoing' ELSE 'future' END::public.keyset_status,
  'a monthly launch becomes ongoing on the final day of the month'
);
SELECT is(
  (SELECT status FROM public.keysets_with_status WHERE id = 'past-month'),
  'closed'::public.keyset_status,
  'an imprecise launch without an end date closes after its period'
);
SELECT is(
  (SELECT status FROM public.keysets_with_status WHERE id = 'past-day'),
  'ongoing'::public.keyset_status,
  'an exact launch without an end date stays ongoing'
);
SELECT is(
  (SELECT status FROM public.keysets_with_status WHERE id = 'quarter'),
  CASE WHEN CURRENT_DATE = (date_trunc('quarter', CURRENT_DATE) + interval '3 months - 1 day')::date THEN 'ongoing' ELSE 'future' END::public.keyset_status,
  'a quarterly launch becomes ongoing on the final day of the quarter'
);
SELECT is(
  (SELECT status FROM public.keysets_with_status WHERE id = 'year'),
  CASE WHEN CURRENT_DATE = (date_trunc('year', CURRENT_DATE) + interval '1 year - 1 day')::date THEN 'ongoing' ELSE 'future' END::public.keyset_status,
  'a yearly launch becomes ongoing on the final day of the year'
);
SELECT throws_ok(
  $$UPDATE public.keysets SET gb_launch = date_trunc('month', CURRENT_DATE)::date + 1 WHERE id = 'month'$$,
  '23514',
  NULL,
  'an imprecise launch must use the first day of its period'
);
SELECT throws_ok(
  $$UPDATE public.keysets SET gb_launch_precision = NULL WHERE id = 'month'$$,
  '23502',
  NULL,
  'launch precision cannot be null'
);
CREATE TEMP TABLE saved_date_update AS
SELECT updated_at FROM public.keysets WHERE id = 'today';
SELECT lives_ok(
  $$UPDATE public.keysets SET eta = '2026-04-01', eta_precision = 'month',
    ship_date = '2026-07-01', ship_date_precision = 'quarter',
    original_eta = '2026-01-01', original_eta_precision = 'year' WHERE id = 'today'$$,
  'normalised dates and their precisions can be stored directly'
);
SELECT cmp_ok(
  (SELECT updated_at FROM public.keysets WHERE id = 'today'), '>',
  (SELECT updated_at FROM saved_date_update),
  'editing a stored date advances the update timestamp'
);
SELECT throws_ok(
  $$UPDATE public.keysets SET eta = '2026-04-02' WHERE id = 'today'$$,
  '23514', NULL, 'an ETA must be normalised to its precision'
);
SELECT throws_ok(
  $$UPDATE public.keysets SET ship_date = '2026-07-02' WHERE id = 'today'$$,
  '23514', NULL, 'a shipping date must be normalised to its precision'
);
SELECT throws_ok(
  $$UPDATE public.keysets SET original_eta = '2026-02-01' WHERE id = 'today'$$,
  '23514', NULL, 'an original ETA must be normalised to its precision'
);
SELECT throws_ok(
  $$UPDATE public.keysets SET eta_precision = NULL WHERE id = 'today'$$,
  '23514', NULL, 'a date and its precision must both be present or both be null'
);
SELECT throws_ok(
  $$SELECT 'week'::public.date_precision$$,
  '22P02', NULL, 'week is not a supported date precision'
);
SELECT results_eq(
  $$SELECT eta, eta_precision, ship_date, ship_date_precision, original_eta, original_eta_precision
    FROM public.keysets_with_status WHERE id = 'today'$$,
  $$VALUES ('2026-04-01'::date, 'month'::public.date_precision, '2026-07-01'::date,
    'quarter'::public.date_precision, '2026-01-01'::date, 'year'::public.date_precision)$$,
  'catalogue reads return the stored dates and precisions'
);
UPDATE public.keysets SET gb_end = CURRENT_DATE WHERE id = 'past-month';
SELECT is(
  (SELECT status FROM public.keysets_with_status WHERE id = 'past-month'),
  'ongoing'::public.keyset_status,
  'a known end date takes precedence over an imprecise launch period'
);
UPDATE public.keysets SET status_override = 'canceled' WHERE id = 'month';
SELECT is((SELECT status FROM public.keysets_with_status WHERE id = 'month'), 'canceled'::public.keyset_status, 'a status override takes precedence over precision');
UPDATE public.keysets SET gb_end = CURRENT_DATE - 1 WHERE id = 'no-launch';
SELECT is((SELECT status FROM public.keysets_with_status WHERE id = 'no-launch'), 'closed'::public.keyset_status, 'a past end date still closes a set');

SET LOCAL ROLE authenticated;
SET LOCAL request.jwt.claim.sub = 'cccccccc-cccc-cccc-cccc-cccccccccccc';
SELECT results_eq(
  $$SELECT gb_launch, gb_launch_precision FROM public.create_keyset(
    p_id => 'rpc-month', p_profile => 'Precision Test Profile', p_colorway => 'Blue',
    p_ic_date => '2026-01-01', p_thumbnail => 'thumbnail', p_details => 'details',
    p_gb_launch => '2026-07-01', p_gb_launch_precision => 'quarter'
  )$$,
  $$VALUES ('2026-07-01'::date, 'quarter'::public.date_precision)$$,
  'designers can create a keyset with an imprecise launch'
);
SELECT results_eq(
  $$SELECT gb_launch, gb_launch_precision FROM public.create_keyset(
    p_id => 'rpc-day', p_profile => 'Precision Test Profile', p_colorway => 'Blue',
    p_ic_date => '2026-01-01', p_thumbnail => 'thumbnail', p_details => 'details',
    p_gb_launch => '2026-07-02'
  )$$,
  $$VALUES ('2026-07-02'::date, 'day'::public.date_precision)$$,
  'existing keyset creation calls default to day precision'
);
SELECT throws_ok(
  $$SELECT public.create_keyset(
    p_id => 'rpc-invalid', p_profile => 'Precision Test Profile', p_colorway => 'Blue',
    p_ic_date => '2026-01-01', p_thumbnail => 'thumbnail', p_details => 'details',
    p_gb_launch => '2026-07-02', p_gb_launch_precision => 'quarter'
  )$$,
  '23514',
  NULL,
  'the creation RPC rejects launch dates inconsistent with their precision'
);
SELECT results_eq(
  $$SELECT eta, eta_precision, ship_date, ship_date_precision
    FROM public.create_keyset(
      p_id => 'rpc-dates', p_profile => 'Precision Test Profile', p_colorway => 'Blue',
      p_ic_date => '2026-01-01', p_thumbnail => 'thumbnail', p_details => 'details',
      p_eta => '2026-04-01', p_eta_precision => 'month',
      p_ship_date => '2026-07-01', p_ship_date_precision => 'quarter'
    )$$,
  $$VALUES ('2026-04-01'::date, 'month'::public.date_precision,
    '2026-07-01'::date, 'quarter'::public.date_precision)$$,
  'the creation RPC stores dates and their precisions'
);

SET LOCAL ROLE anon;
SET LOCAL request.jwt.claim.sub = '';
SELECT results_eq(
  $$SELECT gb_launch, gb_launch_precision FROM public.keysets_with_status WHERE id = 'rpc-month'$$,
  $$VALUES ('2026-07-01'::date, 'quarter'::public.date_precision)$$,
  'public catalog reads include launch precision'
);
SELECT results_eq(
  $$SELECT eta, eta_precision, ship_date, ship_date_precision
    FROM public.keyset_results() WHERE id = 'rpc-dates'$$,
  $$VALUES ('2026-04-01'::date, 'month'::public.date_precision,
    '2026-07-01'::date, 'quarter'::public.date_precision)$$,
  'public catalogue results include stored dates and precisions'
);

SELECT * FROM finish();
ROLLBACK;
