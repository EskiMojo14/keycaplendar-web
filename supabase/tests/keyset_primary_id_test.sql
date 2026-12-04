BEGIN;

SELECT plan(8);

INSERT INTO public.profiles (name) VALUES ('Primary ID Profile');
INSERT INTO auth.users (id, email) VALUES
  ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'primary-id-editor@example.com'),
  ('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', 'primary-id-designer@example.com');
INSERT INTO private.user_roles (user_id, role)
VALUES ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'editor');
INSERT INTO public.designers (username) VALUES ('primary-id-designer');
INSERT INTO private.designer_users (designer_username, auth_user_id)
VALUES ('primary-id-designer', 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb');

CREATE TEMP TABLE generated_ids AS
SELECT private.generate_keyset_id() AS id FROM generate_series(1, 1000);
SELECT ok(
  (SELECT bool_and(id ~ '^[A-Za-z0-9]{20}$') FROM generated_ids),
  'generated IDs have the Firestore alphanumeric format'
);
SELECT is(
  (SELECT count(DISTINCT id) FROM generated_ids),
  1000::bigint,
  'a batch of generated IDs is distinct'
);

SET LOCAL ROLE authenticated;
SET LOCAL request.jwt.claim.sub = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa';
INSERT INTO public.keysets (profile, colorway, ic_date, thumbnail, details)
VALUES ('Primary ID Profile', 'Editor', '2026-01-01', 'thumbnail', 'details');
SELECT matches(
  (SELECT id FROM public.keysets WHERE profile = 'Primary ID Profile' AND colorway = 'Editor'),
  '^[A-Za-z0-9]{20}$',
  'editor inserts generate an ID when omitted'
);
INSERT INTO public.keysets (id, profile, colorway, ic_date, thumbnail, details)
VALUES ('legacy-id', 'Primary ID Profile', 'Legacy', '2026-01-01', 'thumbnail', 'details');
SELECT is(
  (SELECT id FROM public.keysets WHERE profile = 'Primary ID Profile' AND colorway = 'Legacy'),
  'legacy-id',
  'explicit legacy IDs are preserved'
);
SELECT throws_ok(
  $$INSERT INTO public.keysets (id, profile, colorway, ic_date, thumbnail, details)
    VALUES ('legacy-id', 'Primary ID Profile', 'Duplicate', '2026-01-01', 'thumbnail', 'details')$$,
  '23505', NULL, 'the primary key rejects duplicate IDs'
);

SET LOCAL request.jwt.claim.sub = 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb';
SELECT matches(
  (SELECT id FROM public.create_keyset(
    p_profile => 'Primary ID Profile', p_colorway => 'Designer', p_ic_date => '2026-01-01',
    p_thumbnail => 'thumbnail', p_details => 'details'
  )),
  '^[A-Za-z0-9]{20}$',
  'designer creation generates and returns an ID when omitted'
);
SELECT is(
  (SELECT count(*) FROM public.designs
   JOIN public.keysets ON keysets.id = designs.keyset_id
   WHERE keysets.profile = 'Primary ID Profile' AND keysets.colorway = 'Designer'
     AND designs.designer_name = 'primary-id-designer'),
  1::bigint,
  'designer creation links the designer using the generated ID'
);
SELECT matches(
  (SELECT id FROM public.create_keyset(
    p_profile => 'Primary ID Profile', p_colorway => 'Null ID', p_ic_date => '2026-01-01',
    p_thumbnail => 'thumbnail', p_details => 'details', p_id => NULL
  )),
  '^[A-Za-z0-9]{20}$',
  'an explicit null ID also requests generation'
);

SELECT * FROM finish();
ROLLBACK;
