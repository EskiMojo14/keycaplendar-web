BEGIN;

SELECT plan(49);

INSERT INTO public.profiles (name) VALUES ('Statistics Test');
INSERT INTO public.profiles (name, cherry) VALUES ('Statistics Cherry', true);
INSERT INTO public.manufacturers (name) VALUES ('Statistics Maker');
INSERT INTO public.designers (username) VALUES ('stats-one'), ('stats-two');
INSERT INTO public.vendors (name) VALUES ('Stats Vendor A'), ('Stats Vendor B');

INSERT INTO public.keysets
  (id, profile, colorway, ic_date, gb_launch, gb_launch_precision, gb_end, manufacturer, status_override, thumbnail, square_thumbnail, details)
VALUES
  ('stats-ic', 'Statistics Test', 'Interest', '2026-03-10', NULL, 'day', NULL, 'Statistics Maker', NULL, '', '', ''),
  ('stats-closed', 'Statistics Test', 'Closed', '2025-01-01', '2026-02-01', 'day', '2026-02-28', 'Statistics Maker', NULL, '', '', ''),
  ('stats-canceled', 'Statistics Test', 'Canceled', '2025-06-01', '2026-01-01', 'month', NULL, NULL, 'canceled', '', '', ''),
  ('stats-old', 'Statistics Test', 'Old', '2024-01-01', '2025-12-31', 'day', '2026-01-20', NULL, NULL, '', '', '');

INSERT INTO public.designs (keyset_id, designer_name)
VALUES
  ('stats-ic', 'stats-one'),
  ('stats-closed', 'stats-one'),
  ('stats-closed', 'stats-two'),
  ('stats-canceled', 'stats-two'),
  ('stats-old', 'stats-one');

INSERT INTO public.regions (name)
VALUES ('Europe'), ('Oceania'), ('North America')
ON CONFLICT DO NOTHING;
-- Each URL tells a listing's regions apart from its vendor's other listings.
INSERT INTO public.listings (keyset_id, vendor_name, url)
VALUES
  ('stats-closed', 'Stats Vendor A', 'stats:a-europe'),
  ('stats-closed', 'Stats Vendor A', 'stats:a-oceania'),
  ('stats-closed', 'Stats Vendor B', 'stats:b-europe'),
  ('stats-canceled', 'Stats Vendor B', 'stats:b-america');
INSERT INTO public.listing_regions (listing_id, region_name)
SELECT listing.listing_id, seed.region_name
FROM (
  VALUES
    ('stats:a-europe', 'Europe'),
    ('stats:a-oceania', 'Oceania'),
    ('stats:b-europe', 'Europe'),
    ('stats:b-america', 'North America')
) AS seed (url, region_name)
JOIN public.listings AS listing USING (url);

-- Shipping: 'stats-closed' shipped two months after its original ETA, and
-- 'stats-old' hasn't shipped and now expects to arrive three months late. Its
-- ship date is left from being marked shipped by mistake.
UPDATE public.keysets
SET shipped = true,
  ship_date = '2026-07-01', ship_date_precision = 'month',
  original_eta = '2026-05-01', original_eta_precision = 'month'
WHERE id = 'stats-closed';
UPDATE public.keysets
SET shipped = false,
  ship_date = '2026-08-01', ship_date_precision = 'month',
  eta = '2026-09-01', eta_precision = 'month',
  original_eta = '2026-06-01', original_eta_precision = 'month'
WHERE id = 'stats-old';
-- Only its cancellation keeps this out of the shipping measures.
UPDATE public.keysets
SET gb_end = '2026-01-20', shipped = false,
  eta = '2026-10-01', eta_precision = 'month',
  original_eta = '2026-06-01', original_eta_precision = 'month'
WHERE id = 'stats-canceled';

SET LOCAL ROLE anon;

SELECT results_eq(
  $$SELECT id FROM public.statistics_keysets(
      p_profiles => ARRAY['Statistics Test'], p_from => '2026-01-01', p_to => '2026-03-10'
    ) ORDER BY id$$,
  ARRAY['stats-canceled', 'stats-closed'],
  'the launch anchor includes the start of the window and excludes its end'
);

SELECT results_eq(
  $$SELECT id FROM public.statistics_keysets(
      p_profiles => ARRAY['Statistics Test'], p_from => '2026-03-01'
    ) ORDER BY id$$,
  ARRAY['stats-ic'],
  'sets that have not launched are anchored on their IC'
);

SELECT results_eq(
  $$SELECT id FROM public.statistics_keysets(
      p_anchor => 'gb', p_profiles => ARRAY['Statistics Test']
    ) ORDER BY id$$,
  ARRAY['stats-canceled', 'stats-closed', 'stats-old'],
  'the GB anchor leaves out sets that have not launched'
);

SELECT results_eq(
  $$SELECT id FROM public.statistics_keysets(
      p_anchor => 'ic', p_profiles => ARRAY['Statistics Test'], p_to => '2025-01-01'
    )$$,
  ARRAY['stats-old'],
  'the IC anchor uses the IC date even for launched sets'
);

SELECT results_eq(
  $$SELECT id FROM public.statistics_keysets(
      p_profiles => ARRAY['Statistics Test'], p_manufacturers => ARRAY['Statistics Maker']
    ) ORDER BY id$$,
  ARRAY['stats-closed', 'stats-ic'],
  'the manufacturer filter matches the effective manufacturer'
);

SELECT results_eq(
  $$SELECT id FROM public.statistics_keysets(
      p_profiles => ARRAY['Statistics Test'], p_designers => ARRAY['stats-two'], p_exclude_designers => true
    ) ORDER BY id$$,
  ARRAY['stats-ic', 'stats-old'],
  'excluding a designer leaves out every set they designed'
);

SELECT results_eq(
  $$SELECT id FROM public.statistics_keysets(
      p_profiles => ARRAY['Statistics Test'], p_vendors => ARRAY['Stats Vendor A'], p_regions => ARRAY['Oceania']
    )$$,
  ARRAY['stats-closed'],
  'vendor and region filters must match the same listing'
);

SELECT throws_ok(
  $$SELECT * FROM public.statistics_keysets(p_anchor => 'eta')$$,
  '22023', 'Invalid statistics anchor',
  'an unknown anchor is rejected'
);

SELECT results_eq(
  $$SELECT status::text, keysets, group_keysets
    FROM public.statistics_status(p_profiles => ARRAY['Statistics Test'])$$,
  $$VALUES ('ic', 1, 4), ('closed', 2, 4), ('canceled', 1, 4)$$,
  'status totals count every selected set, including cancelled ones'
);

SELECT results_eq(
  $$SELECT group_value, status::text, keysets, group_keysets
    FROM public.statistics_status(p_group_by => 'designer', p_profiles => ARRAY['Statistics Test'])$$,
  $$VALUES
    ('stats-one', 'ic', 1, 3),
    ('stats-one', 'closed', 2, 3),
    ('stats-two', 'closed', 1, 2),
    ('stats-two', 'canceled', 1, 2)$$,
  'a set counts once for each of its designers'
);

SELECT results_eq(
  $$SELECT group_value, sum(keysets)::integer
    FROM public.statistics_status(p_group_by => 'vendor', p_profiles => ARRAY['Statistics Test'])
    GROUP BY group_value ORDER BY group_value$$,
  $$VALUES ('Stats Vendor A', 1), ('Stats Vendor B', 2)$$,
  'a set counts once per vendor however many listings it has'
);

SELECT results_eq(
  $$SELECT DISTINCT group_value
    FROM public.statistics_status(
      p_group_by => 'designer', p_profiles => ARRAY['Statistics Test'], p_designers => ARRAY['stats-two']
    )$$,
  ARRAY['stats-two'],
  'filtering by a designer leaves their co-designers out of the designer breakdown'
);

SELECT results_eq(
  $$SELECT DISTINCT group_value
    FROM public.statistics_status(
      p_group_by => 'vendor', p_profiles => ARRAY['Statistics Test'],
      p_vendors => ARRAY['Stats Vendor B'], p_exclude_vendors => true
    )$$,
  ARRAY['Stats Vendor A'],
  'an excluded vendor is left out of the vendor breakdown of sets others also sell'
);

SELECT results_eq(
  $$SELECT DISTINCT group_value
    FROM public.statistics_timeline(
      'gb', 'vendor', p_profiles => ARRAY['Statistics Test'], p_regions => ARRAY['Oceania']
    )$$,
  ARRAY['Stats Vendor A'],
  'filtering by region leaves vendors selling elsewhere out of the vendor breakdown'
);

SELECT results_eq(
  $$SELECT DISTINCT group_value
    FROM public.statistics_status(p_group_by => 'designer', p_limit => 1, p_profiles => ARRAY['Statistics Test'])$$,
  ARRAY['stats-one'],
  'a limited breakdown keeps only the largest groups'
);

SELECT results_eq(
  $$SELECT group_value, sum(keysets)::integer
    FROM public.statistics_status(p_group_by => 'manufacturer', p_profiles => ARRAY['Statistics Test'])
    GROUP BY group_value$$,
  $$VALUES ('Statistics Maker', 2)$$,
  'sets without a manufacturer are left out of the manufacturer breakdown'
);

SELECT results_eq(
  $$SELECT month, keysets FROM public.statistics_timeline('ic', p_profiles => ARRAY['Statistics Test'])$$,
  $$VALUES ('2024-01-01'::date, 1), ('2025-01-01', 1), ('2025-06-01', 1), ('2026-03-01', 1)$$,
  'the IC timeline counts sets by the month of their IC'
);

SELECT results_eq(
  $$SELECT month, keysets FROM public.statistics_timeline('gb', p_profiles => ARRAY['Statistics Test'])$$,
  $$VALUES ('2025-12-01'::date, 1), ('2026-01-01', 1), ('2026-02-01', 1)$$,
  'the GB timeline counts launched sets by month, including month-precision launches'
);

SELECT results_eq(
  $$SELECT month, group_value, keysets
    FROM public.statistics_timeline('gb', 'designer', 1, p_profiles => ARRAY['Statistics Test'])$$,
  $$VALUES
    ('2025-12-01'::date, 'stats-one', 1),
    ('2026-01-01', NULL, 1),
    ('2026-02-01', 'stats-one', 1),
    ('2026-02-01', NULL, 1)$$,
  'a limited timeline keeps the largest groups and gathers the rest without a name'
);

SELECT throws_ok(
  $$SELECT * FROM public.statistics_timeline('eta')$$,
  '22023', 'Invalid statistics selection',
  'an unknown timeline category is rejected'
);

SELECT results_eq(
  $$SELECT group_value, durations, unmeasured
    FROM public.statistics_durations('gb', p_profiles => ARRAY['Statistics Test'])$$,
  $$VALUES (NULL::text, ARRAY[20, 27], 1)$$,
  'GB length counts days from launch to end, leaving out cancelled sets and unlaunched ones'
);

SELECT results_eq(
  $$SELECT group_value, durations, unmeasured
    FROM public.statistics_durations('ic', p_profiles => ARRAY['Statistics Test'])$$,
  $$VALUES (NULL::text, ARRAY[7, 13, 23], 0)$$,
  'IC to GB counts calendar months, including month-precision launches'
);

SELECT results_eq(
  $$SELECT group_value, durations, unmeasured
    FROM public.statistics_durations('gb', 'designer', p_profiles => ARRAY['Statistics Test'])$$,
  $$VALUES ('stats-one', ARRAY[20, 27], 0), ('stats-two', ARRAY[27], 1)$$,
  'a grouped duration counts a set once for each of its groups'
);

SELECT results_eq(
  $$SELECT group_value
    FROM public.statistics_durations(
      'gb', 'designer', p_profiles => ARRAY['Statistics Test'], p_designers => ARRAY['stats-two']
    )$$,
  ARRAY['stats-two'],
  'filtering by a designer leaves their co-designers out of grouped durations'
);

SELECT throws_ok(
  $$SELECT * FROM public.statistics_durations('eta')$$,
  '22023', 'Invalid statistics selection',
  'an unknown duration measure is rejected'
);

SELECT results_eq(
  $$SELECT group_value, durations, unmeasured
    FROM public.statistics_durations('ship', p_profiles => ARRAY['Statistics Test'])$$,
  $$VALUES (NULL::text, ARRAY[5], 2)$$,
  'time to ship counts calendar months from the GB end to the ship date of shipped sets'
);

SELECT results_eq(
  $$SELECT group_value, durations, unmeasured
    FROM public.statistics_durations('delay', p_profiles => ARRAY['Statistics Test'])$$,
  $$VALUES (NULL::text, ARRAY[2, 3], 1)$$,
  'a delay runs from the original ETA to the ship date, or to the current ETA before shipping'
);

SELECT results_eq(
  $$SELECT month, shipped, keysets FROM public.statistics_shipped(p_profiles => ARRAY['Statistics Test'])$$,
  $$VALUES ('2026-01-01'::date, false, 1), ('2026-02-01', true, 1), (NULL, NULL, 1)$$,
  'shipped sets are counted by GB-end month, with cancelled sets apart'
);

SELECT results_eq(
  $$SELECT group_value, shipped, keysets
    FROM public.statistics_shipped('designer', p_profiles => ARRAY['Statistics Test'])
    WHERE month IS NULL$$,
  $$VALUES ('stats-one', false, 1), ('stats-one', true, 1), ('stats-two', true, 1)$$,
  'grouped shipping counts a set once for each of its groups'
);

SELECT results_eq(
  $$SELECT DISTINCT group_value
    FROM public.statistics_shipped(
      'vendor', p_profiles => ARRAY['Statistics Test'],
      p_vendors => ARRAY['Stats Vendor B'], p_exclude_vendors => true
    )$$,
  ARRAY['Stats Vendor A'],
  'an excluded vendor is left out of grouped shipping for sets others also sell'
);

SELECT throws_ok(
  $$SELECT * FROM public.statistics_shipped('colorway')$$,
  '22023', 'Invalid statistics selection',
  'an unknown shipping grouping is rejected'
);

RESET ROLE;

INSERT INTO public.keysets (id, profile, colorway, ic_date, gb_launch, gb_launch_precision, thumbnail, square_thumbnail, details)
VALUES
  ('stats-ancient', 'Statistics Test', 'Ancient', '1999-05-01', NULL, 'day', '', '', ''),
  ('stats-quarter', 'Statistics Test', 'Quarter', '2025-02-01', '2026-04-01', 'quarter', '', '', '');
-- More sets than stats-one, but no more with a month.
INSERT INTO public.designs (keyset_id, designer_name) VALUES ('stats-quarter', 'stats-two');

SELECT results_eq(
  $$SELECT DISTINCT group_value
    FROM public.statistics_timeline('gb', 'designer', 1, p_profiles => ARRAY['Statistics Test'])
    WHERE group_value IS NOT NULL$$,
  ARRAY['stats-one'],
  'a limited timeline ranks groups by their sets with a month'
);

SELECT results_eq(
  $$SELECT keysets FROM public.statistics_timeline('gb', p_profiles => ARRAY['Statistics Test'])
    WHERE month IS NULL$$,
  ARRAY[1],
  'GB launches known only to the quarter have no month'
);

SELECT results_eq(
  $$SELECT shipped, keysets FROM public.statistics_shipped(p_profiles => ARRAY['Statistics Test'])
    WHERE month IS NULL AND shipped IS NOT NULL$$,
  $$VALUES (false, 1)$$,
  'sets without a GB end are counted without a month'
);

SELECT results_eq(
  $$SELECT durations, unmeasured
    FROM public.statistics_durations('ic', p_profiles => ARRAY['Statistics Test'], p_from => '2026-04-01')$$,
  $$VALUES ('{}'::integer[], 1)$$,
  'IC to GB leaves out launches known only to the quarter'
);

INSERT INTO public.keysets
  (id, profile, colorway, ic_date, gb_launch, gb_launch_precision, gb_end, shipped,
    ship_date, ship_date_precision, original_eta, original_eta_precision, thumbnail, square_thumbnail, details)
VALUES
  ('stats-early', 'Statistics Test', 'Early', '2025-02-01', '2026-02-01', 'day', '2026-03-15', true,
    '2026-01-01', 'month', '2026-03-01', 'month', '', '', '');

SELECT results_eq(
  $$SELECT measure, -2 = ANY (durations)
    FROM unnest(ARRAY['ship', 'delay']) AS measure,
      LATERAL public.statistics_durations(measure, p_profiles => ARRAY['Statistics Test'])$$,
  $$VALUES ('ship', false), ('delay', true)$$,
  'a ship date before the GB end is left out, and shipping early gives a negative delay'
);

SELECT results_eq(
  $$SELECT array_remove(durations, 0)
    FROM public.statistics_durations('vendors', p_profiles => ARRAY['Statistics Test'])$$,
  $$VALUES (ARRAY[1, 2])$$,
  'vendors per set counts each vendor once, and keeps cancelled sets'
);

SELECT results_eq(
  $$SELECT durations
    FROM public.statistics_durations(
      'vendors', p_profiles => ARRAY['Statistics Test'], p_vendors => ARRAY['Stats Vendor A']
    )$$,
  $$VALUES (ARRAY[2])$$,
  'vendors per set counts every vendor of a set the vendor filter matches'
);

SELECT results_eq(
  $$SELECT region, keysets, vendors
    FROM public.statistics_regions(p_profiles => ARRAY['Statistics Test'])$$,
  $$VALUES ('Europe', 1, 2), ('North America', 1, 1), ('Oceania', 1, 1)$$,
  'regions count each set and vendor once, the most sets first'
);

SELECT results_eq(
  $$SELECT region, keysets, vendors
    FROM public.statistics_regions(
      p_profiles => ARRAY['Statistics Test'], p_regions => ARRAY['Oceania']
    )$$,
  $$VALUES ('Oceania', 1, 1)$$,
  'filtering by region leaves the other regions of matching listings out'
);

SELECT results_eq(
  $$SELECT vendor, keysets, regions
    FROM public.statistics_vendors(p_profiles => ARRAY['Statistics Test'])$$,
  $$VALUES ('Stats Vendor B', 2, 2), ('Stats Vendor A', 1, 2)$$,
  'vendors count their sets and listing regions, the most sets first'
);

SELECT results_eq(
  $$SELECT vendor, keysets, regions
    FROM public.statistics_vendors(
      p_profiles => ARRAY['Statistics Test'], p_regions => ARRAY['Europe']
    )$$,
  $$VALUES ('Stats Vendor A', 1, 1), ('Stats Vendor B', 1, 1)$$,
  'filtering by region counts only the listings and regions it matches'
);

-- Far enough ahead that a window from 2099 holds only this set.
INSERT INTO public.materials (name) VALUES ('Statistics Material');
INSERT INTO public.manufacturers (name) VALUES ('Statistics Cherry Maker');
INSERT INTO public.keysets (id, profile, colorway, ic_date, gb_launch, gb_launch_precision, thumbnail, square_thumbnail, details, material, manufacturer)
VALUES ('stats-cherry', 'Statistics Cherry', 'Future', '2099-01-01', '2099-02-01', 'day', '', '', '', 'Statistics Material', 'Statistics Cherry Maker');
INSERT INTO public.designs (keyset_id, designer_name) VALUES ('stats-cherry', 'stats-one');
WITH listing AS (
  INSERT INTO public.listings (keyset_id, vendor_name)
  VALUES ('stats-cherry', 'Stats Vendor A')
  RETURNING listing_id
)
INSERT INTO public.listing_regions (listing_id, region_name)
SELECT listing_id, 'Europe' FROM listing;

SELECT results_eq(
  $$SELECT id FROM public.statistics_keysets(
      p_profiles => ARRAY['Statistics Test'], p_exclude_profiles => true
    ) WHERE id LIKE 'stats-%'$$,
  ARRAY['stats-cherry'],
  'excluding a profile leaves out its sets and keeps the rest'
);

SELECT is_empty(
  $$SELECT id FROM public.statistics_keysets(
      p_profiles => '{}', p_exclude_profiles => true
    )$$,
  'an empty profile exclusion excludes every set'
);

SELECT results_eq(
  $$SELECT id FROM public.statistics_keysets(p_cherry => false)
    WHERE id IN ('stats-cherry', 'stats-closed')$$,
  ARRAY['stats-closed'],
  'excluding Cherry leaves out sets with a Cherry profile'
);

-- The other sets have no known material.
SELECT results_eq(
  $$SELECT id FROM public.statistics_keysets(
      p_materials => ARRAY['Statistics Material'], p_exclude_materials => true
    ) WHERE id IN ('stats-cherry', 'stats-closed')$$,
  ARRAY['stats-closed'],
  'excluding a material keeps sets without a known material'
);

-- 'stats-canceled' has no known manufacturer.
SELECT results_eq(
  $$SELECT id FROM public.statistics_keysets(
      p_manufacturers => ARRAY['Statistics Cherry Maker'], p_exclude_manufacturers => true
    ) WHERE id IN ('stats-cherry', 'stats-closed', 'stats-canceled') ORDER BY id$$,
  ARRAY['stats-canceled', 'stats-closed'],
  'excluding a manufacturer keeps other manufacturers and sets without a known one'
);

-- Each statistic passes every exclusion on, so none leaves a row.
SELECT is_empty(
  $$WITH selections(profiles, cherry, materials, manufacturers) AS (
      VALUES (ARRAY['Statistics Cherry'], NULL::boolean, NULL::text[], NULL::text[]), (NULL, false, NULL, NULL),
        (NULL, NULL, ARRAY['Statistics Material'], NULL), (NULL, NULL, NULL, ARRAY['Statistics Cherry Maker'])
    )
    SELECT 'status' FROM selections, public.statistics_status(
      p_from => '2099-01-01', p_profiles => profiles, p_exclude_profiles => true, p_cherry => cherry,
      p_materials => materials, p_exclude_materials => true,
      p_manufacturers => manufacturers, p_exclude_manufacturers => true)
    UNION ALL
    SELECT 'timeline' FROM selections, public.statistics_timeline(
      'gb', p_from => '2099-01-01', p_profiles => profiles, p_exclude_profiles => true, p_cherry => cherry,
      p_materials => materials, p_exclude_materials => true,
      p_manufacturers => manufacturers, p_exclude_manufacturers => true)
    UNION ALL
    SELECT 'durations' FROM selections, public.statistics_durations(
      'gb', p_from => '2099-01-01', p_profiles => profiles, p_exclude_profiles => true, p_cherry => cherry,
      p_materials => materials, p_exclude_materials => true,
      p_manufacturers => manufacturers, p_exclude_manufacturers => true)
    UNION ALL
    SELECT 'shipped' FROM selections, public.statistics_shipped(
      p_from => '2099-01-01', p_profiles => profiles, p_exclude_profiles => true, p_cherry => cherry,
      p_materials => materials, p_exclude_materials => true,
      p_manufacturers => manufacturers, p_exclude_manufacturers => true)
    UNION ALL
    SELECT 'regions' FROM selections, public.statistics_regions(
      p_from => '2099-01-01', p_profiles => profiles, p_exclude_profiles => true, p_cherry => cherry,
      p_materials => materials, p_exclude_materials => true,
      p_manufacturers => manufacturers, p_exclude_manufacturers => true)
    UNION ALL
    SELECT 'vendors' FROM selections, public.statistics_vendors(
      p_from => '2099-01-01', p_profiles => profiles, p_exclude_profiles => true, p_cherry => cherry,
      p_materials => materials, p_exclude_materials => true,
      p_manufacturers => manufacturers, p_exclude_manufacturers => true)$$,
  'every statistic applies the profile, Cherry, material and manufacturer exclusions'
);

SELECT results_eq(
  $$SELECT first_year FROM public.statistics_year_bounds()$$,
  ARRAY[1999],
  'the year bounds reach back to the earliest set'
);

SELECT * FROM finish();
ROLLBACK;
