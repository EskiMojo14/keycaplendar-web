BEGIN;

SELECT plan(12);

INSERT INTO public.profiles (name, cherry) VALUES ('Sculpt Test', true);
INSERT INTO public.designers (username) VALUES ('sculpt-designer');
INSERT INTO auth.users (id, email)
VALUES ('fad045fa-32ed-4662-9549-6140dbe16362', 'sculpt-designer@example.com');
INSERT INTO private.designer_users (designer_username, auth_user_id)
VALUES ('sculpt-designer', 'fad045fa-32ed-4662-9549-6140dbe16362');
INSERT INTO public.keysets (id, profile, colorway, ic_date, thumbnail, details, sculpt)
VALUES
  ('sculpt-unknown', 'Sculpt Test', 'Unknown', '2026-01-01', '', '', NULL),
  ('sculpt-known', 'Sculpt Test', 'Known', '2026-01-01', '', '',
    ARRAY['1', '2', '3', '4', '4']);
INSERT INTO public.designs (designer_name, keyset_id)
VALUES ('sculpt-designer', 'sculpt-unknown'), ('sculpt-designer', 'sculpt-known');

SELECT is(
  (SELECT sculpt FROM public.keysets_with_status WHERE id = 'sculpt-unknown'),
  NULL::text[],
  'an unspecified sequence remains unknown'
);
SELECT is(
  (SELECT sculpt FROM public.keysets_with_status WHERE id = 'sculpt-known'),
  ARRAY['1', '2', '3', '4', '4'],
  'the detail view preserves the sequence and repeated labels'
);
SELECT throws_ok(
  $$UPDATE public.keysets SET sculpt = '{}' WHERE id = 'sculpt-known'$$,
  '23514', NULL, 'an empty sequence cannot represent an unknown profile'
);
SELECT throws_ok(
  $$UPDATE public.keysets SET sculpt = ARRAY['1', NULL] WHERE id = 'sculpt-known'$$,
  '23514', NULL, 'a sequence cannot contain a null label'
);
SELECT throws_ok(
  $$UPDATE public.keysets SET sculpt = ARRAY['1', ''] WHERE id = 'sculpt-known'$$,
  '23514', NULL, 'a sequence cannot contain an empty label'
);
SELECT throws_ok(
  $$UPDATE public.keysets SET sculpt = ARRAY[['1', '2'], ['3', '4']]
    WHERE id = 'sculpt-known'$$,
  '23514', NULL, 'a sequence must be one-dimensional'
);

CREATE TEMP TABLE sculpt_timestamp AS
SELECT updated_at FROM public.keysets WHERE id = 'sculpt-known';
UPDATE public.keysets SET sculpt = ARRAY['R1', 'R2', 'R3', 'R4', 'R5']
WHERE id = 'sculpt-known';
SELECT cmp_ok(
  (SELECT updated_at FROM public.keysets WHERE id = 'sculpt-known'), '>',
  (SELECT updated_at FROM sculpt_timestamp),
  'changing a sculpt advances the keyset timestamp'
);

SET LOCAL ROLE anon;
SELECT is(
  (SELECT sculpt FROM public.keyset_results(p_profiles => ARRAY['Sculpt Test'])
    WHERE id = 'sculpt-known'),
  ARRAY['R1', 'R2', 'R3', 'R4', 'R5'],
  'catalogue results expose the sequence while retaining profile filters'
);
SELECT is(
  (SELECT sculpt FROM public.search_keysets('Known') WHERE id = 'sculpt-known'),
  ARRAY['R1', 'R2', 'R3', 'R4', 'R5'],
  'search results expose the sequence'
);
RESET ROLE;

SET LOCAL ROLE authenticated;
SET LOCAL request.jwt.claim.sub = 'fad045fa-32ed-4662-9549-6140dbe16362';
SELECT is(
  (SELECT sculpt FROM public.create_keyset(
    p_profile => 'Sculpt Test', p_colorway => 'Created',
    p_ic_date => '2026-01-01', p_thumbnail => '', p_details => '',
    p_id => 'sculpt-created', p_sculpt => ARRAY['1', '2', '3', '4', '3']
  )),
  ARRAY['1', '2', '3', '4', '3'],
  'a linked designer can create a keyset with a non-monotonic row sequence'
);
SELECT is(
  (SELECT sculpt FROM public.create_keyset(
    p_profile => 'Sculpt Test', p_colorway => 'Created without rows',
    p_ic_date => '2026-01-01', p_thumbnail => '', p_details => '',
    p_id => 'sculpt-created-unknown'
  )),
  NULL::text[],
  'existing create calls can omit the sequence'
);
SELECT throws_ok(
  $$SELECT * FROM public.create_keyset(
    p_profile => 'Sculpt Test', p_colorway => 'Invalid',
    p_ic_date => '2026-01-01', p_thumbnail => '', p_details => '',
    p_sculpt => ARRAY['']
  )$$,
  '23514', NULL, 'creation rejects invalid row labels'
);

SELECT * FROM finish();
ROLLBACK;
