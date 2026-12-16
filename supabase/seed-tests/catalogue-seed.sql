-- Run only against a freshly migrated, disposable database without catalogue data.
\set ON_ERROR_STOP on

CREATE TEMP TABLE seed_test_auth_before AS
SELECT 'users' AS source, to_jsonb(users) AS row_data FROM auth.users
UNION ALL
SELECT 'roles', to_jsonb(roles) FROM private.user_roles AS roles;

\ir ../catalogue-seed.sql

DO $$
BEGIN
  IF (SELECT count(*) FROM public.keysets) <> 109
    OR (SELECT count(*) FROM public.listings) <> 431
    OR (SELECT count(*) FROM public.designs) <> 115
    OR (SELECT count(*) FROM public.kit_prices) <> 5
    OR (SELECT count(*) FROM public.keyset_colors) <> 20
    OR NOT EXISTS (
      SELECT 1 FROM public.profiles
      WHERE name = 'KAT' AND default_manufacturer = 'Keyreative' AND default_material = 'PBT'
    )
    OR NOT EXISTS (
      SELECT 1 FROM public.keysets
      WHERE id = '4RISZuuZy4k9O6467FHm' AND ship_date = '2021-04-01'
        AND ship_date_precision = 'month'
    )
    OR NOT EXISTS (
      SELECT 1 FROM public.keyset_colors
      WHERE keyset_id = '4RISZuuZy4k9O6467FHm' AND is_primary
    )
  THEN
    RAISE EXCEPTION 'The catalogue sample was not fully imported';
  END IF;
END
$$;

-- Existing catalogue edits, including removed relationships, must remain untouched.
UPDATE public.profiles
SET default_manufacturer = NULL, default_material = 'ABS'
WHERE name = 'KAT';

UPDATE public.keysets SET notes = 'Edited after import'
WHERE id = '4RISZuuZy4k9O6467FHm';

UPDATE public.listings SET url = 'https://example.invalid/edited'
WHERE listing_id = (
  SELECT min(listing_id) FROM public.listings
  WHERE keyset_id = '4RISZuuZy4k9O6467FHm'
);

DELETE FROM public.listings
WHERE listing_id = (
  SELECT max(listing_id) FROM public.listings
  WHERE keyset_id = '4RISZuuZy4k9O6467FHm'
);

UPDATE public.keyset_colors SET is_primary = false, is_accent = false
WHERE keyset_id = '4RISZuuZy4k9O6467FHm';
UPDATE public.keyset_colors SET is_primary = true
WHERE keyset_id = '4RISZuuZy4k9O6467FHm'
  AND system_name = 'Pantone' AND color_code = '4119 C';
DELETE FROM public.keyset_colors
WHERE keyset_id = '4RISZuuZy4k9O6467FHm'
  AND system_name = 'Pantone' AND color_code = '2008 C';

CREATE TEMP TABLE seed_test_existing AS
SELECT 'profile' AS source, to_jsonb(profile) AS row_data
FROM public.profiles AS profile WHERE name = 'KAT'
UNION ALL
SELECT 'keyset', to_jsonb(keyset) FROM public.keysets AS keyset
WHERE id = '4RISZuuZy4k9O6467FHm'
UNION ALL
SELECT 'design', to_jsonb(design) FROM public.designs AS design
WHERE keyset_id = '4RISZuuZy4k9O6467FHm'
UNION ALL
SELECT 'listing', to_jsonb(listing) FROM public.listings AS listing
WHERE keyset_id = '4RISZuuZy4k9O6467FHm'
UNION ALL
SELECT 'colour', to_jsonb(colour) FROM public.keyset_colors AS colour
WHERE keyset_id = '4RISZuuZy4k9O6467FHm';

-- A completely missing keyset is restored with its related records.
DELETE FROM public.keysets WHERE id = '0IKFUJo5N9ChMAyTNqQz';

\ir ../catalogue-seed.sql

DO $$
BEGIN
  IF EXISTS (
    (SELECT * FROM seed_test_existing
     EXCEPT ALL
     (SELECT 'profile', to_jsonb(profile) FROM public.profiles AS profile WHERE name = 'KAT'
      UNION ALL SELECT 'keyset', to_jsonb(keyset) FROM public.keysets AS keyset
        WHERE id = '4RISZuuZy4k9O6467FHm'
      UNION ALL SELECT 'design', to_jsonb(design) FROM public.designs AS design
        WHERE keyset_id = '4RISZuuZy4k9O6467FHm'
      UNION ALL SELECT 'listing', to_jsonb(listing) FROM public.listings AS listing
        WHERE keyset_id = '4RISZuuZy4k9O6467FHm'
      UNION ALL SELECT 'colour', to_jsonb(colour) FROM public.keyset_colors AS colour
        WHERE keyset_id = '4RISZuuZy4k9O6467FHm'))
    UNION ALL
    ((SELECT 'profile', to_jsonb(profile) FROM public.profiles AS profile WHERE name = 'KAT'
      UNION ALL SELECT 'keyset', to_jsonb(keyset) FROM public.keysets AS keyset
        WHERE id = '4RISZuuZy4k9O6467FHm'
      UNION ALL SELECT 'design', to_jsonb(design) FROM public.designs AS design
        WHERE keyset_id = '4RISZuuZy4k9O6467FHm'
      UNION ALL SELECT 'listing', to_jsonb(listing) FROM public.listings AS listing
        WHERE keyset_id = '4RISZuuZy4k9O6467FHm'
      UNION ALL SELECT 'colour', to_jsonb(colour) FROM public.keyset_colors AS colour
        WHERE keyset_id = '4RISZuuZy4k9O6467FHm')
     EXCEPT ALL SELECT * FROM seed_test_existing)
  ) THEN
    RAISE EXCEPTION 'The seed changed an existing catalogue record';
  END IF;

  IF NOT EXISTS (SELECT 1 FROM public.designs WHERE keyset_id = '0IKFUJo5N9ChMAyTNqQz')
    OR NOT EXISTS (SELECT 1 FROM public.listings WHERE keyset_id = '0IKFUJo5N9ChMAyTNqQz')
    OR NOT EXISTS (SELECT 1 FROM public.kit_prices WHERE keyset_id = '0IKFUJo5N9ChMAyTNqQz')
    OR NOT EXISTS (
      SELECT 1 FROM public.keyset_colors
      WHERE keyset_id = '0IKFUJo5N9ChMAyTNqQz' AND is_primary
    )
  THEN
    RAISE EXCEPTION 'A missing keyset was not fully restored';
  END IF;

  IF EXISTS (
    (SELECT * FROM seed_test_auth_before
     EXCEPT ALL
     (SELECT 'users', to_jsonb(users) FROM auth.users
      UNION ALL SELECT 'roles', to_jsonb(roles) FROM private.user_roles AS roles))
    UNION ALL
    ((SELECT 'users', to_jsonb(users) FROM auth.users
      UNION ALL SELECT 'roles', to_jsonb(roles) FROM private.user_roles AS roles)
     EXCEPT ALL SELECT * FROM seed_test_auth_before)
  ) THEN
    RAISE EXCEPTION 'The catalogue seed changed auth users or roles';
  END IF;
END
$$;

CREATE TEMP TABLE seed_test_repeated AS
SELECT 'keyset' AS source, to_jsonb(keyset) AS row_data FROM public.keysets AS keyset
UNION ALL SELECT 'profile', to_jsonb(profile) FROM public.profiles AS profile
UNION ALL SELECT 'design', to_jsonb(design) FROM public.designs AS design
UNION ALL SELECT 'listing', to_jsonb(listing) FROM public.listings AS listing
UNION ALL SELECT 'price', to_jsonb(price) FROM public.kit_prices AS price
UNION ALL SELECT 'colour', to_jsonb(colour) FROM public.keyset_colors AS colour;

\ir ../catalogue-seed.sql

DO $$
BEGIN
  IF EXISTS (
    (SELECT * FROM seed_test_repeated
     EXCEPT ALL
     (SELECT 'keyset', to_jsonb(keyset) FROM public.keysets AS keyset
      UNION ALL SELECT 'profile', to_jsonb(profile) FROM public.profiles AS profile
      UNION ALL SELECT 'design', to_jsonb(design) FROM public.designs AS design
      UNION ALL SELECT 'listing', to_jsonb(listing) FROM public.listings AS listing
      UNION ALL SELECT 'price', to_jsonb(price) FROM public.kit_prices AS price
      UNION ALL SELECT 'colour', to_jsonb(colour) FROM public.keyset_colors AS colour))
    UNION ALL
    ((SELECT 'keyset', to_jsonb(keyset) FROM public.keysets AS keyset
      UNION ALL SELECT 'profile', to_jsonb(profile) FROM public.profiles AS profile
      UNION ALL SELECT 'design', to_jsonb(design) FROM public.designs AS design
      UNION ALL SELECT 'listing', to_jsonb(listing) FROM public.listings AS listing
      UNION ALL SELECT 'price', to_jsonb(price) FROM public.kit_prices AS price
      UNION ALL SELECT 'colour', to_jsonb(colour) FROM public.keyset_colors AS colour)
     EXCEPT ALL SELECT * FROM seed_test_repeated)
  ) THEN
    RAISE EXCEPTION 'Repeating the seed changed the catalogue';
  END IF;
END
$$;
