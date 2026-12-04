BEGIN;

SELECT plan(10);

INSERT INTO public.profiles (name) VALUES ('Short ID Profile');
INSERT INTO public.keysets (id, profile, colorway, ic_date, thumbnail, details)
VALUES
  ('short-id-one', 'Short ID Profile', 'One', '2026-01-01', 'thumbnail', 'details'),
  ('short-id-two', 'Short ID Profile', 'Two', '2026-01-01', 'thumbnail', 'details');

SELECT matches(
  (SELECT short_id FROM public.keysets WHERE id = 'short-id-one'),
  '^[0-9a-f]{16}$',
  'a new keyset receives a URL-safe short ID'
);
SELECT isnt(
  (SELECT short_id FROM public.keysets WHERE id = 'short-id-one'),
  (SELECT short_id FROM public.keysets WHERE id = 'short-id-two'),
  'independently created keysets receive distinct short IDs'
);
INSERT INTO public.keysets (id, short_id, profile, colorway, ic_date, thumbnail, details)
VALUES ('legacy-id', 'LegacyAlias', 'Short ID Profile', 'Legacy', '2026-01-01', 'thumbnail', 'details');
SELECT is(
  (SELECT short_id FROM public.keysets_with_status WHERE id = 'legacy-id'),
  'LegacyAlias',
  'the public status view preserves an explicitly supplied legacy alias'
);
SELECT throws_ok(
  $$INSERT INTO public.keysets (id, short_id, profile, colorway, ic_date, thumbnail, details)
    VALUES ('duplicate-id', 'LegacyAlias', 'Short ID Profile', 'Duplicate', '2026-01-01', 'thumbnail', 'details')$$,
  '23505', NULL, 'duplicate short IDs are rejected'
);
SELECT throws_ok(
  $$INSERT INTO public.keysets (id, short_id, profile, colorway, ic_date, thumbnail, details)
    VALUES ('empty-id', ' ', 'Short ID Profile', 'Empty', '2026-01-01', 'thumbnail', 'details')$$,
  '23514', NULL, 'blank short IDs are rejected'
);
SELECT throws_ok(
  $$INSERT INTO public.keysets (id, short_id, profile, colorway, ic_date, thumbnail, details)
    VALUES ('null-id', NULL, 'Short ID Profile', 'Null', '2026-01-01', 'thumbnail', 'details')$$,
  '23502', NULL, 'null short IDs are rejected'
);

CREATE TEMP TABLE saved_short_id AS
SELECT short_id, updated_at FROM public.keysets WHERE id = 'short-id-one';
UPDATE public.keysets SET colorway = 'Renamed' WHERE id = 'short-id-one';
SELECT is(
  (SELECT short_id FROM public.keysets WHERE id = 'short-id-one'),
  (SELECT short_id FROM saved_short_id),
  'renaming a keyset leaves its short ID unchanged'
);
UPDATE saved_short_id SET updated_at = (SELECT updated_at FROM public.keysets WHERE id = 'short-id-one');
UPDATE public.keysets SET short_id = 'corrected-alias' WHERE id = 'short-id-one';
SELECT cmp_ok(
  (SELECT updated_at FROM public.keysets WHERE id = 'short-id-one'), '>',
  (SELECT updated_at FROM saved_short_id),
  'editing a short ID advances the keyset update time'
);

INSERT INTO auth.users (id, email)
VALUES ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'short-id-designer@example.com');
INSERT INTO public.designers (username) VALUES ('short-id-designer');
INSERT INTO private.designer_users (designer_username, auth_user_id)
VALUES ('short-id-designer', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa');
SET LOCAL ROLE authenticated;
SET LOCAL request.jwt.claim.sub = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa';
SELECT matches(
  (SELECT short_id FROM public.create_keyset(
    p_id => 'short-id-rpc', p_profile => 'Short ID Profile', p_colorway => 'RPC',
    p_ic_date => '2026-01-01', p_thumbnail => 'thumbnail', p_details => 'details'
  )),
  '^[0-9a-f]{16}$',
  'designer-created keysets return their generated short ID'
);
SELECT is(
  (SELECT short_id FROM public.keysets_with_status WHERE id = 'short-id-rpc'),
  (SELECT short_id FROM public.keysets WHERE id = 'short-id-rpc'),
  'the status view exposes the stored short ID'
);

SELECT * FROM finish();
ROLLBACK;
