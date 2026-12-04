BEGIN;

SELECT plan(14);

INSERT INTO auth.users (id, email)
VALUES
  ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'admin@example.com'),
  ('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', 'editor@example.com'),
  ('cccccccc-cccc-cccc-cccc-cccccccccccc', 'designer@example.com'),
  ('dddddddd-dddd-dddd-dddd-dddddddddddd', 'member@example.com');

INSERT INTO private.user_roles (user_id, role)
VALUES
  ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'admin'),
  ('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', 'editor');

INSERT INTO public.profiles (name) VALUES ('Image Test Profile');
INSERT INTO public.designers (username) VALUES ('image-designer');
INSERT INTO private.designer_users (designer_username, auth_user_id)
VALUES ('image-designer', 'cccccccc-cccc-cccc-cccc-cccccccccccc');
INSERT INTO public.keysets (id, profile, colorway, ic_date, thumbnail, details)
VALUES
  ('image-set', 'Image Test Profile', 'Black', '2026-01-01', 'thumbnail', 'details'),
  ('other-image-set', 'Image Test Profile', 'White', '2026-01-01', 'other-thumbnail', 'details');
INSERT INTO public.designs (designer_name, keyset_id)
VALUES ('image-designer', 'image-set');

SET LOCAL ROLE anon;
SELECT results_eq(
  $$SELECT thumbnail, supplemental_images FROM public.keysets_with_status WHERE id = 'image-set'$$,
  $$VALUES ('thumbnail'::text, ARRAY[]::text[])$$,
  'public reads preserve the thumbnail and default to no supplemental images'
);
SELECT throws_ok(
  $$UPDATE public.keysets SET supplemental_images = ARRAY['anonymous'] WHERE id = 'image-set'$$,
  '42501',
  NULL,
  'anonymous users cannot edit supplemental images'
);

SET LOCAL ROLE authenticated;
SET LOCAL request.jwt.claim.sub = 'cccccccc-cccc-cccc-cccc-cccccccccccc';
SELECT results_eq(
  $$UPDATE public.keysets SET supplemental_images = ARRAY['first', 'second']
    WHERE id = 'image-set' RETURNING supplemental_images$$,
  $$VALUES (ARRAY['first', 'second']::text[])$$,
  'a designer can add ordered supplemental images to their keyset'
);
SELECT is_empty(
  $$UPDATE public.keysets SET supplemental_images = ARRAY['unauthorised']
    WHERE id = 'other-image-set' RETURNING id$$,
  'a designer cannot edit another keyset images'
);
SELECT throws_ok(
  $$UPDATE public.keysets SET supplemental_images = ARRAY['first', NULL] WHERE id = 'image-set'$$,
  '23514',
  NULL,
  'supplemental images cannot contain null entries'
);
SELECT throws_ok(
  $$UPDATE public.keysets SET supplemental_images = ARRAY[['first', 'second']] WHERE id = 'image-set'$$,
  '23514',
  NULL,
  'supplemental images must be a one-dimensional list'
);
SELECT throws_ok(
  $$UPDATE public.keysets SET supplemental_images = NULL WHERE id = 'image-set'$$,
  '23502',
  NULL,
  'the image list cannot be null'
);
SELECT results_eq(
  $$SELECT thumbnail, supplemental_images FROM public.keysets_with_status WHERE id = 'image-set'$$,
  $$VALUES ('thumbnail'::text, ARRAY['first', 'second']::text[])$$,
  'the status view returns the ordered images without changing the thumbnail'
);
SELECT results_eq(
  $$SELECT supplemental_images FROM public.create_keyset(
    p_id => 'created-image-set', p_profile => 'Image Test Profile',
    p_colorway => 'Blue', p_ic_date => '2026-01-01',
    p_thumbnail => 'thumbnail', p_details => 'details'
  )$$,
  $$VALUES (ARRAY[]::text[])$$,
  'keyset creation continues to return an empty image list by default'
);

SET LOCAL request.jwt.claim.sub = 'dddddddd-dddd-dddd-dddd-dddddddddddd';
SELECT is_empty(
  $$UPDATE public.keysets SET supplemental_images = ARRAY['unauthorised']
    WHERE id = 'image-set' RETURNING id$$,
  'ordinary users cannot edit supplemental images'
);

SET LOCAL request.jwt.claim.sub = 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb';
SELECT results_eq(
  $$UPDATE public.keysets SET supplemental_images = ARRAY['editor-image']
    WHERE id = 'other-image-set' RETURNING supplemental_images$$,
  $$VALUES (ARRAY['editor-image']::text[])$$,
  'editors can manage supplemental images'
);

SET LOCAL request.jwt.claim.sub = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa';
SELECT results_eq(
  $$UPDATE public.keysets SET supplemental_images = ARRAY[]::text[]
    WHERE id = 'image-set' RETURNING supplemental_images$$,
  $$VALUES (ARRAY[]::text[])$$,
  'admins can clear supplemental images'
);
SELECT results_eq(
  $$SELECT thumbnail FROM public.keysets WHERE id = 'image-set'$$,
  ARRAY['thumbnail'],
  'clearing supplemental images leaves the thumbnail intact'
);

SET LOCAL ROLE anon;
SELECT results_eq(
  $$SELECT supplemental_images FROM public.keysets WHERE id = 'other-image-set'$$,
  $$VALUES (ARRAY['editor-image']::text[])$$,
  'anonymous users can read supplemental images'
);

SELECT * FROM finish();
ROLLBACK;
