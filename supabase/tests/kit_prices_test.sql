BEGIN;

SELECT plan(32);

INSERT INTO public.profiles (name) VALUES ('Kit Price Profile');
INSERT INTO public.designers (username) VALUES ('kit-price-designer');
INSERT INTO public.vendors (name) VALUES ('Kit Price Vendor'), ('Kit Price Other Vendor');
INSERT INTO public.keysets (id, profile, colorway, ic_date, thumbnail, details)
VALUES
  ('kit-price-first', 'Kit Price Profile', 'First', '2026-01-01', '', ''),
  ('kit-price-second', 'Kit Price Profile', 'Second', '2026-01-01', '', '');
INSERT INTO public.designs (keyset_id, designer_name)
VALUES ('kit-price-first', 'kit-price-designer'), ('kit-price-second', 'kit-price-designer');
INSERT INTO public.listings (keyset_id, vendor_name)
VALUES ('kit-price-first', 'Kit Price Vendor');
INSERT INTO auth.users (id, email)
VALUES
  ('2b3d001a-48b4-40a6-b3b4-47b10dad0001', 'kit-price-editor@example.com'),
  ('2b3d001a-48b4-40a6-b3b4-47b10dad0002', 'kit-price-member@example.com');
INSERT INTO private.user_roles (user_id, role)
VALUES ('2b3d001a-48b4-40a6-b3b4-47b10dad0001', 'editor');

SELECT lives_ok(
  $$INSERT INTO public.kit_prices (keyset_id, listing_id, name, amount, currency)
    SELECT 'kit-price-first', listing_id, 'Base', 139.99, 'USD'
    FROM public.listings WHERE vendor_name = 'Kit Price Vendor'$$,
  'a price can be attributed to a listing for its keyset'
);
SELECT lives_ok(
  $$INSERT INTO public.kit_prices (keyset_id, name, amount, currency)
    VALUES ('kit-price-first', 'Base', 125.50, 'EUR')$$,
  'a price can be recorded without a known listing'
);
SELECT is(
  (SELECT amount FROM public.kit_prices
    WHERE keyset_id = 'kit-price-first' AND listing_id IS NOT NULL AND currency = 'USD'),
  139.99::numeric, 'the recorded decimal amount is exact'
);
SELECT throws_ok(
  $$INSERT INTO public.kit_prices (keyset_id, listing_id, name, amount, currency)
    SELECT 'kit-price-second', listing_id, 'Base', 139.99, 'USD'
    FROM public.listings WHERE vendor_name = 'Kit Price Vendor'$$,
  '23503', NULL, 'a price cannot reference a listing for another keyset'
);
SELECT throws_ok(
  $$INSERT INTO public.kit_prices (keyset_id, listing_id, name, amount, currency)
    SELECT keyset_id, listing_id, 'Base', 150, 'USD'
    FROM public.listings WHERE vendor_name = 'Kit Price Vendor'$$,
  '23505', NULL, 'a listing cannot have duplicate prices for a name and currency'
);
SELECT throws_ok(
  $$INSERT INTO public.kit_prices (keyset_id, name, amount, currency)
    VALUES ('kit-price-first', 'Base', 140, 'EUR')$$,
  '23505', NULL, 'unattributed prices cannot duplicate a name and currency'
);
SELECT lives_ok(
  $$INSERT INTO public.kit_prices (keyset_id, listing_id, name, amount, currency)
    SELECT keyset_id, listing_id, 'Base', 125.50, 'EUR'
    FROM public.listings WHERE vendor_name = 'Kit Price Vendor'$$,
  'the same listing and kit can have prices in different currencies'
);
SELECT throws_ok(
  $$INSERT INTO public.kit_prices (keyset_id, name, amount, currency)
    VALUES ('kit-price-first', 'Negative', -1, 'USD')$$,
  '23514', NULL, 'negative amounts are rejected'
);
SELECT throws_ok(
  $$INSERT INTO public.kit_prices (keyset_id, name, amount, currency)
    VALUES ('kit-price-first', 'Not a number', 'NaN', 'USD')$$,
  '23514', NULL, 'NaN amounts are rejected'
);
SELECT throws_ok(
  $$INSERT INTO public.kit_prices (keyset_id, name, amount, currency)
    VALUES ('kit-price-first', 'Infinite', 'Infinity', 'USD')$$,
  '23514', NULL, 'infinite amounts are rejected'
);
SELECT throws_ok(
  $$INSERT INTO public.kit_prices (keyset_id, name, amount, currency)
    VALUES ('kit-price-first', 'Bad currency', 1, 'usd')$$,
  '23514', NULL, 'currency codes must be uppercase three-letter codes'
);
SELECT throws_ok(
  $$INSERT INTO public.kit_prices (keyset_id, name, amount, currency)
    VALUES ('kit-price-first', '  ', 1, 'USD')$$,
  '23514', NULL, 'blank kit names are rejected'
);
CREATE TEMP TABLE saved_kit_price_update AS
SELECT updated_at FROM public.keysets WHERE id = 'kit-price-first';

SET LOCAL ROLE anon;
SELECT is(
  (SELECT count(*) FROM public.kit_prices WHERE keyset_id = 'kit-price-first'),
  3::bigint, 'anonymous visitors can read kit prices'
);
SELECT throws_ok(
  $$INSERT INTO public.kit_prices (keyset_id, name, amount, currency)
    VALUES ('kit-price-first', 'Anonymous', 1, 'USD')$$,
  '42501', NULL, 'anonymous visitors cannot create prices'
);
SET LOCAL ROLE authenticated;
SET LOCAL request.jwt.claim.sub = '2b3d001a-48b4-40a6-b3b4-47b10dad0002';
SELECT throws_ok(
  $$INSERT INTO public.kit_prices (keyset_id, name, amount, currency)
    VALUES ('kit-price-first', 'Member', 1, 'USD')$$,
  '42501', NULL, 'ordinary users cannot create prices'
);
SELECT is_empty(
  $$UPDATE public.kit_prices SET amount = 0 WHERE keyset_id = 'kit-price-first'
    RETURNING id$$,
  'ordinary users cannot update prices'
);
SELECT is_empty(
  $$DELETE FROM public.kit_prices WHERE keyset_id = 'kit-price-first'
    RETURNING id$$,
  'ordinary users cannot delete prices'
);

SET LOCAL request.jwt.claim.sub = '2b3d001a-48b4-40a6-b3b4-47b10dad0001';
SELECT lives_ok(
  $$INSERT INTO public.kit_prices (keyset_id, name, amount, currency)
    VALUES ('kit-price-first', 'Novelties', 25.25, 'USD')$$,
  'editors can create prices'
);
RESET ROLE;
SELECT cmp_ok(
  (SELECT updated_at FROM public.keysets WHERE id = 'kit-price-first'), '>',
  (SELECT updated_at FROM saved_kit_price_update),
  'adding a price advances the keyset update time'
);
UPDATE saved_kit_price_update
SET updated_at = (SELECT updated_at FROM public.keysets WHERE id = 'kit-price-first');
SET LOCAL ROLE authenticated;
SELECT lives_ok(
  $$UPDATE public.kit_prices SET amount = amount
    WHERE keyset_id = 'kit-price-first' AND name = 'Novelties'$$,
  'editors can update prices'
);
RESET ROLE;
SELECT is(
  (SELECT updated_at FROM public.keysets WHERE id = 'kit-price-first'),
  (SELECT updated_at FROM saved_kit_price_update),
  'a no-op price update does not advance the keyset update time'
);
SET LOCAL ROLE authenticated;
SELECT lives_ok(
  $$DELETE FROM public.kit_prices WHERE keyset_id = 'kit-price-first' AND name = 'Novelties'$$,
  'editors can delete prices'
);
SELECT lives_ok(
  $$UPDATE public.listings SET keyset_id = 'kit-price-second'
    WHERE vendor_name = 'Kit Price Vendor'$$,
  'editors can move a listing with attributed prices to another keyset'
);
SELECT results_eq(
  $$SELECT DISTINCT price.keyset_id
    FROM public.kit_prices AS price
    JOIN public.listings AS listing USING (listing_id)
    WHERE listing.vendor_name = 'Kit Price Vendor'$$,
  ARRAY['kit-price-second'],
  'moving a listing moves its attributed prices to the same keyset'
);
SELECT lives_ok(
  $$UPDATE public.listings SET keyset_id = 'kit-price-first'
    WHERE vendor_name = 'Kit Price Vendor'$$,
  'a listing and its prices can be moved back'
);
RESET ROLE;
SELECT lives_ok(
  $$DELETE FROM public.vendors WHERE name = 'Kit Price Vendor'$$,
  'deleting a vendor also deletes its listings and their attributed prices'
);
SELECT is_empty(
  $$SELECT id FROM public.kit_prices
    WHERE keyset_id = 'kit-price-first' AND listing_id IS NOT NULL$$,
  'vendor deletion leaves no prices attributed to its listings'
);
SELECT is(
  (SELECT count(*) FROM public.kit_prices WHERE keyset_id = 'kit-price-first'),
  1::bigint, 'vendor deletion preserves unattributed prices'
);
INSERT INTO public.listings (keyset_id, vendor_name)
VALUES ('kit-price-first', 'Kit Price Other Vendor');
INSERT INTO public.kit_prices (keyset_id, listing_id, name, amount, currency)
SELECT keyset_id, listing_id, 'Numpad', 15, 'USD'
FROM public.listings WHERE vendor_name = 'Kit Price Other Vendor';
SELECT lives_ok(
  $$DELETE FROM public.listings WHERE vendor_name = 'Kit Price Other Vendor'$$,
  'a listing with attributed prices can be deleted directly'
);
SELECT is_empty(
  $$SELECT id FROM public.kit_prices WHERE keyset_id = 'kit-price-first' AND name = 'Numpad'$$,
  'direct listing deletion also removes its attributed prices'
);
SELECT lives_ok(
  $$INSERT INTO public.listings (keyset_id, vendor_name)
    VALUES ('kit-price-first', 'Kit Price Other Vendor');
    INSERT INTO public.kit_prices (keyset_id, listing_id, name, amount, currency)
    SELECT keyset_id, listing_id, 'Base', 139.99, 'USD'
    FROM public.listings WHERE vendor_name = 'Kit Price Other Vendor';
    DELETE FROM public.keysets WHERE id = 'kit-price-first'$$,
  'deleting a keyset cascades both its listings and its prices'
);
SELECT is_empty(
  $$SELECT id FROM public.kit_prices WHERE keyset_id = 'kit-price-first'$$,
  'keyset deletion leaves no orphaned prices'
);

SELECT * FROM finish();
ROLLBACK;
