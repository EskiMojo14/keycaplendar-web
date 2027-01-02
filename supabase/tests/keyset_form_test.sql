BEGIN;

SELECT plan(45);

INSERT INTO public.profiles (name) VALUES ('Form profile');
INSERT INTO public.designers (username) VALUES ('form-first'), ('form-second');
INSERT INTO public.vendors (name, country) VALUES ('Form vendor', 'GB'), ('Another form vendor', 'GB');
INSERT INTO public.color_systems (name) VALUES ('Form colours');
INSERT INTO public.colors (system_name, code, hex) VALUES
  ('Form colours', 'A', '#112233'), ('Form colours', 'B', '#445566'),
  ('Form colours', 'C', '#778899');
INSERT INTO auth.users (id, email) VALUES
  ('02d2880a-149d-450d-b4fe-a90de2210bc1', 'form-editor@example.com'),
  ('02d2880a-149d-450d-b4fe-a90de2210bc2', 'form-reader@example.com'),
  ('02d2880a-149d-450d-b4fe-a90de2210bc3', 'form-other-editor@example.com');
INSERT INTO private.user_roles (user_id, role)
VALUES
  ('02d2880a-149d-450d-b4fe-a90de2210bc1', 'editor'),
  ('02d2880a-149d-450d-b4fe-a90de2210bc3', 'editor');

SELECT set_config('test.keyset_form', '{
  "profile": "Form profile",
  "colorway": "Original",
  "sculpt": "R-1 / R2--R3",
  "ic_date": "2026-01-01",
  "details": "https://example.com/details",
  "thumbnail": "https://example.com/thumbnail.png",
  "square_thumbnail": "https://example.com/square.png",
  "seed_color": "#4285f4",
  "supplemental_images": [],
  "sales_images": [],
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
  $$SELECT private.save_keyset_form(current_setting('test.keyset_form')::jsonb)$$,
  '42501', 'Editor access required',
  'a signed-in reader cannot save the form'
);

SELECT throws_ok(
  $$SELECT * FROM public.create_keyset_form_idempotent(
    current_setting('test.keyset_form')::jsonb, 'dc201c5d-76ad-4b6a-9fd8-68227e15b901', repeat('a', 64)
  )$$,
  '42501', 'Editor access required',
  'a reader cannot use the idempotent create endpoint'
);

SET LOCAL request.jwt.claim.sub = '02d2880a-149d-450d-b4fe-a90de2210bc1';

SELECT throws_ok(
  $$SET LOCAL ROLE anon; SELECT * FROM public.keyset_create_result(
    'dc201c5d-76ad-4b6a-9fd8-68227e15b901', repeat('a', 64)
  )$$,
  '42501', 'permission denied for function keyset_create_result',
  'anonymous callers cannot look up create requests'
);
SET LOCAL ROLE authenticated;

SELECT is_empty(
  $$SELECT * FROM public.keyset_create_result(
    'dc201c5d-76ad-4b6a-9fd8-68227e15b901', repeat('a', 64)
  )$$,
  'an unknown create request has no saved result'
);

SELECT is(
  (SELECT created FROM public.create_keyset_form_idempotent(
    current_setting('test.keyset_form')::jsonb || '{"colorway":"Idempotent"}',
    'dc201c5d-76ad-4b6a-9fd8-68227e15b901', repeat('a', 64)
  )),
  true,
  'the first request creates the keyset'
);
SELECT results_eq(
  $$SELECT result.keyset_id, result.created
    FROM public.create_keyset_form_idempotent(
      current_setting('test.keyset_form')::jsonb || '{"colorway":"Idempotent","thumbnail":"https://example.com/new-upload.png"}',
      'dc201c5d-76ad-4b6a-9fd8-68227e15b901', repeat('a', 64)
    ) AS result$$,
  $$SELECT id, false FROM public.keysets WHERE colorway = 'Idempotent'$$,
  'a retry returns the original keyset without saving its new upload'
);
SELECT is(
  (SELECT count(*) FROM public.keysets WHERE colorway = 'Idempotent'),
  1::bigint,
  'a retry does not create another keyset'
);
SELECT throws_ok(
  $$SELECT * FROM public.create_keyset_form_idempotent(
    current_setting('test.keyset_form')::jsonb, 'dc201c5d-76ad-4b6a-9fd8-68227e15b901', repeat('b', 64)
  )$$,
  'P0001', 'The original create request may already have saved',
  'changed input cannot silently reuse the original request'
);

SELECT results_eq(
  $$SELECT keyset_id FROM public.keyset_create_result(
    'dc201c5d-76ad-4b6a-9fd8-68227e15b901', repeat('a', 64)
  )$$,
  $$SELECT id FROM public.keysets WHERE colorway = 'Idempotent'$$,
  'a matching fingerprint can recover the saved result before processing images'
);
SELECT throws_ok(
  $$SELECT * FROM public.keyset_create_result(
    'dc201c5d-76ad-4b6a-9fd8-68227e15b901', repeat('b', 64)
  )$$,
  'P0001', 'The original create request may already have saved',
  'the preflight lookup also rejects a changed fingerprint'
);
SET LOCAL request.jwt.claim.sub = '02d2880a-149d-450d-b4fe-a90de2210bc3';
SELECT is_empty(
  $$SELECT * FROM public.keyset_create_result(
    'dc201c5d-76ad-4b6a-9fd8-68227e15b901', repeat('a', 64)
  )$$,
  'another editor cannot recover a caller''s create result'
);
SET LOCAL request.jwt.claim.sub = '02d2880a-149d-450d-b4fe-a90de2210bc2';
SELECT throws_ok(
  $$SELECT * FROM public.keyset_create_result(
    'dc201c5d-76ad-4b6a-9fd8-68227e15b901', repeat('a', 64)
  )$$,
  '42501', 'Editor access required',
  'a signed-in reader cannot look up create requests'
);
SET LOCAL request.jwt.claim.sub = '02d2880a-149d-450d-b4fe-a90de2210bc1';
SELECT lives_ok(
  $$UPDATE public.keysets SET id = 'renamed-idempotent-keyset' WHERE colorway = 'Idempotent'$$,
  'an editor can rename the ID of an idempotently created keyset'
);
SELECT results_eq(
  $$SELECT keyset_id FROM public.keyset_create_result(
    'dc201c5d-76ad-4b6a-9fd8-68227e15b901', repeat('a', 64)
  )$$,
  $$VALUES ('renamed-idempotent-keyset'::text)$$,
  'the create request follows the renamed keyset ID'
);
SELECT results_eq(
  $$SELECT keyset_id, created FROM public.create_keyset_form_idempotent(
    current_setting('test.keyset_form')::jsonb,
    'dc201c5d-76ad-4b6a-9fd8-68227e15b901', repeat('a', 64)
  )$$,
  $$VALUES ('renamed-idempotent-keyset'::text, false)$$,
  'the atomic retry also returns the renamed keyset without another insert'
);

SELECT lives_ok(
  $$SELECT set_config('test.saved_keyset', private.save_keyset_form(current_setting('test.keyset_form')::jsonb), true)$$,
  'an editor can create a keyset and its dependent records together'
);

SELECT is(
  (SELECT sculpt FROM public.keysets WHERE id = current_setting('test.saved_keyset')),
  'R-1 / R2--R3',
  'the editor save preserves free-form sculpt text'
);

SELECT results_eq(
  $$SELECT design.designer_name, listing.vendor_name, listing.eta, price.amount, keyset.seed_color, keyset.square_thumbnail
    FROM public.keysets AS keyset
    JOIN public.designs AS design ON design.keyset_id = keyset.id
    JOIN public.listings AS listing ON listing.keyset_id = design.keyset_id
    JOIN public.kit_prices AS price USING (listing_id)
    WHERE design.keyset_id = current_setting('test.saved_keyset')$$,
  $$VALUES ('form-first'::text, 'Form vendor'::text, '2026-07-01'::date, 110::numeric, '#4285f4'::text, 'https://example.com/square.png'::text)$$,
  'creation stores the thumbnail seed and square crop, resolves draft references and normalises dates'
);

SELECT set_config('test.saved_listing', listing_id::text, true)
FROM public.listings WHERE keyset_id = current_setting('test.saved_keyset');

SELECT throws_ok(
  $$SELECT private.save_keyset_form(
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
  $$SELECT private.save_keyset_form(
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

SELECT set_config('test.colour_form', (
  current_setting('test.keyset_form')::jsonb || jsonb_build_object(
    'listings', jsonb_build_array(jsonb_build_object(
      'ref', 'saved:' || current_setting('test.saved_listing'),
      'listing_id', current_setting('test.saved_listing')::bigint,
      'vendor_name', 'Form vendor'
    )),
    'kit_prices', '[]'::jsonb
  )
)::text, true);

SELECT lives_ok(
  $$SELECT private.save_keyset_form(current_setting('test.colour_form')::jsonb || '{
    "keyset_colors": [
      {"system_name":"Form colours","color_code":"A","is_primary":true,"is_accent":false},
      {"system_name":"Form colours","color_code":"B","is_primary":false,"is_accent":true},
      {"system_name":"Form colours","color_code":"C","is_primary":false,"is_accent":false}
    ]
  }', current_setting('test.saved_keyset'))$$,
  'an editor can assign initial colour roles'
);
SELECT lives_ok(
  $$SELECT private.save_keyset_form(current_setting('test.colour_form')::jsonb || '{
    "keyset_colors": [
      {"system_name":"Form colours","color_code":"A","is_primary":false,"is_accent":false},
      {"system_name":"Form colours","color_code":"B","is_primary":false,"is_accent":true},
      {"system_name":"Form colours","color_code":"C","is_primary":true,"is_accent":false}
    ]
  }', current_setting('test.saved_keyset'))$$,
  'an editor can move primary to another existing colour'
);
SELECT results_eq(
  $$SELECT color_code FROM public.keyset_colors
    WHERE keyset_id = current_setting('test.saved_keyset') AND is_primary$$,
  $$VALUES ('C'::text)$$,
  'the new primary colour is saved'
);
SELECT lives_ok(
  $$SELECT private.save_keyset_form(current_setting('test.colour_form')::jsonb || '{
    "keyset_colors": [
      {"system_name":"Form colours","color_code":"A","is_primary":false,"is_accent":false},
      {"system_name":"Form colours","color_code":"B","is_primary":true,"is_accent":false},
      {"system_name":"Form colours","color_code":"C","is_primary":false,"is_accent":true}
    ]
  }', current_setting('test.saved_keyset'))$$,
  'an editor can swap primary and accent'
);
SELECT results_eq(
  $$SELECT color_code, is_primary, is_accent FROM public.keyset_colors
    WHERE keyset_id = current_setting('test.saved_keyset') AND (is_primary OR is_accent)
    ORDER BY color_code$$,
  $$VALUES ('B'::text, true, false), ('C'::text, false, true)$$,
  'the swapped roles are saved'
);
SELECT lives_ok(
  $$SELECT private.save_keyset_form(current_setting('test.colour_form')::jsonb || '{
    "keyset_colors": [
      {"system_name":"Form colours","color_code":"A","is_primary":true,"is_accent":false},
      {"system_name":"Form colours","color_code":"C","is_primary":false,"is_accent":true}
    ]
  }', current_setting('test.saved_keyset'))$$,
  'an editor can remove a role-bearing colour and reassign its role'
);
SELECT results_eq(
  $$SELECT color_code, is_primary, is_accent FROM public.keyset_colors
    WHERE keyset_id = current_setting('test.saved_keyset') ORDER BY color_code$$,
  $$VALUES ('A'::text, true, false), ('C'::text, false, true)$$,
  'the removed colour is gone and the remaining roles are saved'
);

SELECT private.save_keyset_form(current_setting('test.colour_form')::jsonb || '{
  "sales_images": [
    {"url":"first","third_party":false},
    {"url":"second","third_party":true},
    {"url":"third","third_party":false}
  ]
}', current_setting('test.saved_keyset'));
SELECT results_eq(
  $$SELECT url, third_party FROM public.sales_images
    WHERE keyset_id = current_setting('test.saved_keyset') ORDER BY position$$,
  $$VALUES ('first'::text, false), ('second'::text, true), ('third'::text, false)$$,
  'sales images are saved in order, each with its own attribution'
);
SELECT set_config('test.sales_image_ids', jsonb_object_agg(url, id)::text, true)
FROM public.sales_images WHERE keyset_id = current_setting('test.saved_keyset');
SELECT lives_ok(
  $$SELECT private.save_keyset_form(current_setting('test.colour_form')::jsonb || jsonb_build_object(
    'sales_images', jsonb_build_array(
      jsonb_build_object('url', 'added', 'third_party', false),
      jsonb_build_object('id', current_setting('test.sales_image_ids')::jsonb->'third', 'url', 'third', 'third_party', true),
      jsonb_build_object('id', current_setting('test.sales_image_ids')::jsonb->'first', 'url', 'replaced', 'third_party', false)
    )
  ), current_setting('test.saved_keyset'))$$,
  'an editor can add, edit, reorder and remove sales images together'
);
SELECT results_eq(
  $$SELECT url, third_party, current_setting('test.sales_image_ids')::jsonb->'third' = to_jsonb(id)
      OR current_setting('test.sales_image_ids')::jsonb->'first' = to_jsonb(id)
    FROM public.sales_images
    WHERE keyset_id = current_setting('test.saved_keyset') ORDER BY position$$,
  $$VALUES ('added'::text, false, false), ('third'::text, true, true), ('replaced'::text, false, true)$$,
  'kept sales images keep their identity in the new order'
);
SELECT throws_ok(
  $$SELECT private.save_keyset_form(
    current_setting('test.keyset_form')::jsonb || jsonb_build_object(
      'colorway', 'Borrowed image',
      'sales_images', jsonb_build_array(jsonb_build_object(
        'id', current_setting('test.sales_image_ids')::jsonb->'third', 'url', 'taken', 'third_party', false
      ))
    )
  )$$,
  '22023', 'Unknown or duplicate sales image',
  'a save cannot take another keyset''s sales image'
);
SELECT throws_ok(
  $$SELECT private.save_keyset_form(
    current_setting('test.colour_form')::jsonb || jsonb_build_object(
      'sales_images', jsonb_build_array(
        jsonb_build_object('id', current_setting('test.sales_image_ids')::jsonb->'third', 'url', 'one', 'third_party', false),
        jsonb_build_object('id', current_setting('test.sales_image_ids')::jsonb->'third', 'url', 'two', 'third_party', false)
      )
    ), current_setting('test.saved_keyset')
  )$$,
  '22023', 'Unknown or duplicate sales image',
  'a save cannot list the same sales image twice'
);

SELECT set_config('test.version', editor_version::text, true)
FROM public.keysets WHERE id = current_setting('test.saved_keyset');
UPDATE public.sales_images SET third_party = NOT third_party
WHERE keyset_id = current_setting('test.saved_keyset') AND position = 0;
SELECT throws_ok(
  $$SELECT public.save_keyset_form_checked(current_setting('test.colour_form')::jsonb,
    current_setting('test.saved_keyset'), current_setting('test.version')::uuid)$$,
  'P0001', 'Keyset has changed since it was loaded',
  'a stale form cannot overwrite another editor’s sales image changes'
);

SELECT set_config('test.version', editor_version::text, true)
FROM public.keysets WHERE id = current_setting('test.saved_keyset');
UPDATE public.keysets SET colorway = 'Another editor'
WHERE id = current_setting('test.saved_keyset');

SELECT throws_ok(
  $$SELECT public.save_keyset_form_checked(current_setting('test.colour_form')::jsonb,
    current_setting('test.saved_keyset'), current_setting('test.version')::uuid)$$,
  'P0001', 'Keyset has changed since it was loaded',
  'a stale form cannot overwrite another editor’s keyset changes'
);
SELECT is(
  (SELECT colorway FROM public.keysets WHERE id = current_setting('test.saved_keyset')),
  'Another editor', 'the other editor’s keyset changes remain intact'
);

SELECT set_config('test.version', editor_version::text, true)
FROM public.keysets WHERE id = current_setting('test.saved_keyset');
INSERT INTO public.listings (keyset_id, vendor_name)
VALUES (current_setting('test.saved_keyset'), 'Another form vendor');

SELECT throws_ok(
  $$SELECT public.save_keyset_form_checked(current_setting('test.colour_form')::jsonb,
    current_setting('test.saved_keyset'), current_setting('test.version')::uuid)$$,
  'P0001', 'Keyset has changed since it was loaded',
  'a stale form cannot remove a listing added by another editor'
);
SELECT is(
  (SELECT count(*) FROM public.listings WHERE keyset_id = current_setting('test.saved_keyset')),
  2::bigint, 'the newly added listing remains intact'
);
SELECT throws_ok(
  $$SELECT public.save_keyset_form_checked(current_setting('test.colour_form')::jsonb,
    current_setting('test.saved_keyset'))$$,
  '22023', 'Expected keyset version is required', 'an edit must provide its loaded version'
);
SELECT set_config('test.version', editor_version::text, true)
FROM public.keysets WHERE id = current_setting('test.saved_keyset');
SELECT lives_ok(
  $$SELECT public.save_keyset_form_checked(current_setting('test.colour_form')::jsonb,
    current_setting('test.saved_keyset'), current_setting('test.version')::uuid)$$,
  'an editor can save a current form'
);
SELECT set_config('test.version', editor_version::text, true),
       set_config('test.updated_at', updated_at::text, true)
FROM public.keysets WHERE id = current_setting('test.saved_keyset');
UPDATE public.designers SET username = 'form-renamed' WHERE username = 'form-first';
SELECT throws_ok(
  $$SELECT public.save_keyset_form_checked(current_setting('test.colour_form')::jsonb,
    current_setting('test.saved_keyset'), current_setting('test.version')::uuid)$$,
  'P0001', 'Keyset has changed since it was loaded',
  'a cascading designer rename invalidates the loaded form'
);
SELECT is(
  (SELECT updated_at FROM public.keysets WHERE id = current_setting('test.saved_keyset')),
  current_setting('test.updated_at')::timestamptz,
  'cascade conflict detection does not change the public update timestamp'
);
SET LOCAL request.jwt.claim.sub = '02d2880a-149d-450d-b4fe-a90de2210bc2';
SELECT throws_ok(
  $$SELECT public.save_keyset_form_checked(current_setting('test.keyset_form')::jsonb)$$,
  '42501', 'Editor access required', 'the checked save requires editor access'
);

SET CONSTRAINTS ALL IMMEDIATE;
SELECT * FROM finish();
ROLLBACK;
