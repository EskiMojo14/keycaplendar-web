BEGIN;

SELECT plan(12);

INSERT INTO public.profiles (name, cherry) VALUES ('Row Profile Test', true);
INSERT INTO public.designers (username) VALUES ('row-profile-designer');
INSERT INTO auth.users (id, email)
VALUES ('fad045fa-32ed-4662-9549-6140dbe16362', 'row-profile-designer@example.com');
INSERT INTO private.designer_users (designer_username, auth_user_id)
VALUES ('row-profile-designer', 'fad045fa-32ed-4662-9549-6140dbe16362');
INSERT INTO public.keysets (id, profile, colorway, ic_date, thumbnail, details, row_profile)
VALUES
  ('row-profile-unknown', 'Row Profile Test', 'Unknown', '2026-01-01', '', '', NULL),
  ('row-profile-known', 'Row Profile Test', 'Known', '2026-01-01', '', '',
    ARRAY['1', '2', '3', '4', '4']);
INSERT INTO public.designs (designer_name, keyset_id)
VALUES ('row-profile-designer', 'row-profile-unknown'), ('row-profile-designer', 'row-profile-known');

SELECT is(
  (SELECT row_profile FROM public.keysets_with_status WHERE id = 'row-profile-unknown'),
  NULL::text[],
  'an unspecified sequence remains unknown'
);
SELECT is(
  (SELECT row_profile FROM public.keysets_with_status WHERE id = 'row-profile-known'),
  ARRAY['1', '2', '3', '4', '4'],
  'the detail view preserves the sequence and repeated labels'
);
SELECT throws_ok(
  $$UPDATE public.keysets SET row_profile = '{}' WHERE id = 'row-profile-known'$$,
  '23514', NULL, 'an empty sequence cannot represent an unknown profile'
);
SELECT throws_ok(
  $$UPDATE public.keysets SET row_profile = ARRAY['1', NULL] WHERE id = 'row-profile-known'$$,
  '23514', NULL, 'a sequence cannot contain a null label'
);
SELECT throws_ok(
  $$UPDATE public.keysets SET row_profile = ARRAY['1', ''] WHERE id = 'row-profile-known'$$,
  '23514', NULL, 'a sequence cannot contain an empty label'
);
SELECT throws_ok(
  $$UPDATE public.keysets SET row_profile = ARRAY[['1', '2'], ['3', '4']]
    WHERE id = 'row-profile-known'$$,
  '23514', NULL, 'a sequence must be one-dimensional'
);

CREATE TEMP TABLE row_profile_timestamp AS
SELECT updated_at FROM public.keysets WHERE id = 'row-profile-known';
UPDATE public.keysets SET row_profile = ARRAY['R1', 'R2', 'R3', 'R4', 'R5']
WHERE id = 'row-profile-known';
SELECT cmp_ok(
  (SELECT updated_at FROM public.keysets WHERE id = 'row-profile-known'), '>',
  (SELECT updated_at FROM row_profile_timestamp),
  'changing a row profile advances the keyset timestamp'
);

SET LOCAL ROLE anon;
SELECT is(
  (SELECT row_profile FROM public.keyset_results(p_profiles => ARRAY['Row Profile Test'])
    WHERE id = 'row-profile-known'),
  ARRAY['R1', 'R2', 'R3', 'R4', 'R5'],
  'catalogue results expose the sequence while retaining profile filters'
);
SELECT is(
  (SELECT row_profile FROM public.search_keysets('Known') WHERE id = 'row-profile-known'),
  ARRAY['R1', 'R2', 'R3', 'R4', 'R5'],
  'search results expose the sequence'
);
RESET ROLE;

SET LOCAL ROLE authenticated;
SET LOCAL request.jwt.claim.sub = 'fad045fa-32ed-4662-9549-6140dbe16362';
SELECT is(
  (SELECT row_profile FROM public.create_keyset(
    p_profile => 'Row Profile Test', p_colorway => 'Created',
    p_ic_date => '2026-01-01', p_thumbnail => '', p_details => '',
    p_id => 'row-profile-created', p_row_profile => ARRAY['1', '2', '3', '4', '3']
  )),
  ARRAY['1', '2', '3', '4', '3'],
  'a linked designer can create a keyset with a non-monotonic row sequence'
);
SELECT is(
  (SELECT row_profile FROM public.create_keyset(
    p_profile => 'Row Profile Test', p_colorway => 'Created without rows',
    p_ic_date => '2026-01-01', p_thumbnail => '', p_details => '',
    p_id => 'row-profile-created-unknown'
  )),
  NULL::text[],
  'existing create calls can omit the sequence'
);
SELECT throws_ok(
  $$SELECT * FROM public.create_keyset(
    p_profile => 'Row Profile Test', p_colorway => 'Invalid',
    p_ic_date => '2026-01-01', p_thumbnail => '', p_details => '',
    p_row_profile => ARRAY['']
  )$$,
  '23514', NULL, 'creation rejects invalid row labels'
);

SELECT * FROM finish();
ROLLBACK;
