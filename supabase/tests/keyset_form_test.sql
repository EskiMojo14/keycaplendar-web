BEGIN;

SELECT plan(8);

INSERT INTO public.profiles (name) VALUES ('Form profile');
INSERT INTO public.designers (username) VALUES ('form-first'), ('form-second');
INSERT INTO public.vendors (name, country) VALUES ('Form vendor', 'GB');
INSERT INTO auth.users (id, email) VALUES
  ('02d2880a-149d-450d-b4fe-a90de2210bc1', 'form-editor@example.com'),
  ('02d2880a-149d-450d-b4fe-a90de2210bc2', 'form-reader@example.com');
INSERT INTO private.user_roles (user_id, role)
VALUES ('02d2880a-149d-450d-b4fe-a90de2210bc1', 'editor');

SELECT set_config('test.keyset_form', '{
  "profile": "Form profile",
  "colorway": "Original",
  "ic_date": "2026-01-01",
  "details": "https://example.com/details",
  "thumbnail": "https://example.com/thumbnail.png",
  "seed_color": "#4285f4",
  "supplemental_images": [],
  "gb_launch_precision": "day",
  "designers": ["form-first"],
  "keyset_colors": [],
  "listings": [{
    "ref": "draft:listing",
    "vendor_name": "Form vendor",
    "eta": "2026-07-12",
    "eta_precision": "month"
  }],
  "kit_prices": [{"listing_ref": "draft:listing", "name": "Base", "amount": 110, "currency": "GBP"}]
}', true);

SET LOCAL ROLE authenticated;
SET LOCAL request.jwt.claim.sub = '02d2880a-149d-450d-b4fe-a90de2210bc2';

SELECT throws_ok(
  $$SELECT public.save_keyset_form(current_setting('test.keyset_form')::jsonb)$$,
  '42501', 'Editor access required',
  'a signed-in reader cannot save the form'
);

SET LOCAL request.jwt.claim.sub = '02d2880a-149d-450d-b4fe-a90de2210bc1';

SELECT lives_ok(
  $$SELECT set_config('test.saved_keyset', public.save_keyset_form(current_setting('test.keyset_form')::jsonb), true)$$,
  'an editor can create a keyset and its dependent records together'
);

SELECT results_eq(
  $$SELECT design.designer_name, listing.vendor_name, listing.eta, price.amount, keyset.seed_color
    FROM public.keysets AS keyset
    JOIN public.designs AS design ON design.keyset_id = keyset.id
    JOIN public.listings AS listing ON listing.keyset_id = design.keyset_id
    JOIN public.kit_prices AS price USING (listing_id)
    WHERE design.keyset_id = current_setting('test.saved_keyset')$$,
  $$VALUES ('form-first'::text, 'Form vendor'::text, '2026-07-01'::date, 110::numeric, '#4285f4'::text)$$,
  'creation stores the thumbnail seed, resolves draft references and normalises dates'
);

SELECT set_config('test.saved_listing', listing_id::text, true)
FROM public.listings WHERE keyset_id = current_setting('test.saved_keyset');

SELECT throws_ok(
  $$SELECT public.save_keyset_form(
    current_setting('test.keyset_form')::jsonb ||
      '{"colorway":"Failed edit","designers":["form-second"],"kit_prices":[{"listing_ref":"draft:missing"}]}',
    current_setting('test.saved_keyset')
  )$$,
  '22023', 'Kit price refers to an unknown listing',
  'a late kit price failure aborts the edit'
);

SELECT results_eq(
  $$SELECT keyset.colorway, design.designer_name, listing.listing_id, price.amount
    FROM public.keysets AS keyset
    JOIN public.designs AS design ON design.keyset_id = keyset.id
    JOIN public.listings AS listing ON listing.keyset_id = keyset.id
    JOIN public.kit_prices AS price ON price.listing_id = listing.listing_id
    WHERE keyset.id = current_setting('test.saved_keyset')$$,
  $$SELECT 'Original'::text, 'form-first'::text, current_setting('test.saved_listing')::bigint, 110::numeric$$,
  'the failed edit leaves the previous keyset, designer, listing and kit price intact'
);

SELECT is(
  (SELECT count(*) FROM public.listings WHERE keyset_id = current_setting('test.saved_keyset')),
  1::bigint,
  'the listing inserted before the late failure is rolled back'
);

SELECT lives_ok(
  $$SELECT public.save_keyset_form(
    current_setting('test.keyset_form')::jsonb || jsonb_build_object(
      'colorway', 'Updated',
      'seed_color', NULL::text,
      'designers', jsonb_build_array('form-second'),
      'listings', jsonb_build_array(jsonb_build_object(
        'ref', 'saved:' || current_setting('test.saved_listing'),
        'listing_id', current_setting('test.saved_listing')::bigint,
        'vendor_name', 'Form vendor',
        'url', 'https://example.com/listing'
      )),
      'kit_prices', '[]'::jsonb
    ),
    current_setting('test.saved_keyset')
  )$$,
  'an editor can replace the last designer and remove an obsolete kit price'
);

SELECT results_eq(
  $$SELECT keyset.colorway, design.designer_name, listing.listing_id, listing.url, price.amount, keyset.seed_color
    FROM public.keysets AS keyset
    JOIN public.designs AS design ON design.keyset_id = keyset.id
    JOIN public.listings AS listing ON listing.keyset_id = keyset.id
    LEFT JOIN public.kit_prices AS price ON price.listing_id = listing.listing_id
    WHERE keyset.id = current_setting('test.saved_keyset')$$,
  $$SELECT 'Updated'::text, 'form-second'::text, current_setting('test.saved_listing')::bigint,
      'https://example.com/listing'::text, NULL::numeric, NULL::text$$,
  'the edit keeps the listing identity and clears the omitted kit price and obsolete seed'
);

SET CONSTRAINTS ALL IMMEDIATE;
SELECT * FROM finish();
ROLLBACK;
