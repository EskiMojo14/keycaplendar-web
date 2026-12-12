BEGIN;

SELECT plan(5);

INSERT INTO public.profiles (name, cherry) VALUES ('Revision Test', true);
INSERT INTO public.designers (username) VALUES ('revision-designer');
INSERT INTO auth.users (id, email)
VALUES ('25f098e0-e94c-4c44-8632-2a0359ec3ab6', 'revision-designer@example.com');
INSERT INTO private.designer_users (designer_username, auth_user_id)
VALUES ('revision-designer', '25f098e0-e94c-4c44-8632-2a0359ec3ab6');

SET LOCAL ROLE authenticated;
SET LOCAL request.jwt.claim.sub = '25f098e0-e94c-4c44-8632-2a0359ec3ab6';
SELECT is(
  (SELECT revision FROM public.create_keyset(
    p_profile => 'Revision Test', p_colorway => 'Exact revision',
    p_ic_date => '2026-01-01', p_thumbnail => '', p_details => '',
    p_id => 'revision-exact', p_revision => 'MK II'
  )),
  'MK II',
  'creation preserves the exact revision label'
);
RESET ROLE;
SET LOCAL request.jwt.claim.sub = '';

SET LOCAL ROLE anon;
SELECT is(
  (SELECT revision FROM public.keysets_with_status WHERE id = 'revision-exact'),
  'MK II',
  'the detail view preserves the revision'
);
SELECT is(
  (SELECT revision FROM public.keyset_results(p_profiles => ARRAY['Revision Test'])
    WHERE id = 'revision-exact'),
  'MK II',
  'catalogue results preserve the revision'
);
SELECT is(
  (SELECT revision FROM public.search_keysets('Exact revision') WHERE id = 'revision-exact'),
  'MK II',
  'search results preserve the revision'
);
SELECT throws_ok(
  $$SELECT * FROM public.create_keyset(
    p_profile => 'Revision Test', p_colorway => 'Unauthorised',
    p_ic_date => '2026-01-01', p_thumbnail => '', p_details => '',
    p_revision => 'MK II'
  )$$,
  '42501', NULL, 'anonymous users cannot create keysets'
);
RESET ROLE;

SELECT * FROM finish();
ROLLBACK;
