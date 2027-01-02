BEGIN;

SELECT plan(17);

INSERT INTO public.profiles (name) VALUES ('Region Test Profile');
INSERT INTO public.designers (username) VALUES ('region-designer');
INSERT INTO public.vendors (name) VALUES ('Region Test Vendor');
INSERT INTO public.regions (name) VALUES ('Region One'), ('Region Two'), ('Region Three');
INSERT INTO public.keysets (id, profile, colorway, ic_date, thumbnail, square_thumbnail, details)
VALUES
  ('region-listed', 'Region Test Profile', 'Listed', '2026-01-01', '', '', ''),
  ('region-other', 'Region Test Profile', 'Other', '2026-01-01', '', '', '');
INSERT INTO public.designs (keyset_id, designer_name)
VALUES ('region-listed', 'region-designer'), ('region-other', 'region-designer');
INSERT INTO public.listings (keyset_id, vendor_name)
VALUES ('region-listed', 'Region Test Vendor'), ('region-other', 'Region Test Vendor');
INSERT INTO public.listing_regions (listing_id, region_name)
SELECT listing_id, 'Region One' FROM public.listings WHERE keyset_id = 'region-listed';

INSERT INTO auth.users (id, email)
VALUES
  ('bbbbbbbb-1880-4000-8000-000000000001', 'region-editor@example.com'),
  ('bbbbbbbb-1880-4000-8000-000000000002', 'region-reader@example.com');
INSERT INTO private.user_roles (user_id, role)
VALUES ('bbbbbbbb-1880-4000-8000-000000000001', 'editor');

CREATE TEMP TABLE region_versions AS
SELECT id, updated_at, editor_version FROM public.keysets WHERE id LIKE 'region-%';
GRANT SELECT ON region_versions TO authenticated;

SET LOCAL ROLE anon;
SELECT results_eq(
  $$SELECT region_name FROM public.listing_regions
    JOIN public.regions ON regions.name = region_name
    JOIN public.listings USING (listing_id) WHERE keyset_id = 'region-listed'$$,
  ARRAY['Region One'],
  'anonymous users can read regions and those of listings'
);
SELECT throws_ok(
  $$INSERT INTO public.regions (name) VALUES ('Region Anonymous')$$,
  '42501', NULL, 'anonymous users cannot add regions'
);

SET LOCAL ROLE authenticated;
SET LOCAL request.jwt.claim.sub = 'bbbbbbbb-1880-4000-8000-000000000002';
SELECT throws_ok(
  $$INSERT INTO public.regions (name) VALUES ('Region Reader')$$,
  '42501', NULL, 'readers cannot add regions'
);
SELECT throws_ok(
  $$INSERT INTO public.listing_regions (listing_id, region_name)
    SELECT listing_id, 'Region Two' FROM public.listings WHERE keyset_id = 'region-listed'$$,
  '42501', NULL, 'readers cannot give listings regions'
);

SET LOCAL request.jwt.claim.sub = 'bbbbbbbb-1880-4000-8000-000000000001';
SELECT lives_ok(
  $$INSERT INTO public.regions (name) VALUES ('Region Four')$$,
  'editors can add regions'
);
SELECT throws_ok(
  $$INSERT INTO public.regions (name) VALUES ('Region  Five')$$,
  '23514', NULL, 'a region cannot have repeated spaces'
);
SELECT throws_ok(
  $$INSERT INTO public.regions (name) VALUES (' Region Five')$$,
  '23514', NULL, 'a region cannot have surrounding spaces'
);
SELECT throws_ok(
  $$INSERT INTO public.regions (name) VALUES ('region one')$$,
  '23505', NULL, 'regions cannot differ only by case'
);
SELECT throws_ok(
  $$INSERT INTO public.listing_regions (listing_id, region_name)
    SELECT listing_id, 'Regoin One' FROM public.listings WHERE keyset_id = 'region-listed'$$,
  '23503', NULL, 'a listing can only name a known region'
);
SELECT throws_ok(
  $$DELETE FROM public.regions WHERE name = 'Region One'$$,
  '23503', NULL, 'a region in use cannot be deleted'
);

UPDATE public.regions SET name = 'Region Renamed' WHERE name = 'Region One';
SELECT results_eq(
  $$SELECT region_name FROM public.listing_regions
    JOIN public.listings USING (listing_id) WHERE keyset_id = 'region-listed'$$,
  ARRAY['Region Renamed'],
  'renaming a region updates its listings'
);
SELECT results_eq(
  $$SELECT keyset.id, keyset.updated_at > before.updated_at,
      keyset.editor_version <> before.editor_version
    FROM public.keysets AS keyset JOIN region_versions AS before USING (id) ORDER BY id$$,
  $$VALUES ('region-listed', true, true), ('region-other', false, false)$$,
  'renaming a region counts as an edit only of the keysets that list it'
);

-- Saves a listing with the given regions, returning those stored.
CREATE FUNCTION pg_temp.save_regions(p_regions jsonb)
RETURNS text[]
LANGUAGE plpgsql
AS $$
DECLARE
  target bigint;
BEGIN
  SELECT listing_id INTO target FROM public.listings WHERE keyset_id = 'region-listed';
  PERFORM private.save_keyset_form(
    (SELECT to_jsonb(keyset) FROM public.keysets AS keyset WHERE id = 'region-listed')
      || jsonb_build_object(
        'designers', jsonb_build_array('region-designer'),
        'keyset_colors', '[]'::jsonb,
        'kit_prices', '[]'::jsonb,
        'sales_images', '[]'::jsonb,
        'listings', jsonb_build_array(jsonb_build_object(
          'ref', 'saved:' || target, 'listing_id', target,
          'vendor_name', 'Region Test Vendor', 'regions', p_regions
        ))
      ),
    'region-listed'
  );
  RETURN ARRAY(
    SELECT region_name FROM public.listing_regions WHERE listing_id = target ORDER BY region_name
  );
END;
$$;

SELECT is(
  pg_temp.save_regions('["Region Two", "Region Three"]'),
  ARRAY['Region Three', 'Region Two'],
  'saving a keyset replaces its listing''s regions'
);
SELECT throws_ok(
  $$SELECT pg_temp.save_regions('["Region Two", "Regoin Three"]')$$,
  '23503', NULL, 'a keyset cannot be saved with an unknown region'
);
SELECT is(
  pg_temp.save_regions('null'),
  '{}'::text[],
  'saving a listing without regions clears them'
);
SELECT is(
  pg_temp.save_regions('["Region Two"]'),
  ARRAY['Region Two'],
  'saving a listing that had no regions adds them'
);

DELETE FROM public.listings WHERE keyset_id = 'region-listed';
SELECT lives_ok(
  $$DELETE FROM public.regions WHERE name = 'Region Two'$$,
  'a region is free to delete once its listings are gone'
);

SELECT * FROM finish();
ROLLBACK;
