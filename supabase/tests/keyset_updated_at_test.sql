BEGIN;

SELECT plan(23);

INSERT INTO auth.users (id, email) VALUES
  ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'updated-editor@example.com'),
  ('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', 'updated-designer@example.com'),
  ('cccccccc-cccc-cccc-cccc-cccccccccccc', 'updated-member@example.com');
INSERT INTO private.user_roles (user_id, role)
VALUES ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'editor');
INSERT INTO public.profiles (name) VALUES ('Updated Profile');
INSERT INTO public.materials (name) VALUES ('Updated Material');
INSERT INTO public.designers (username) VALUES ('updated-designer');
INSERT INTO private.designer_users (designer_username, auth_user_id)
VALUES ('updated-designer', 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb');
INSERT INTO public.vendors (name, country) VALUES ('Updated Vendor', 'GB');
INSERT INTO public.keysets (id, profile, colorway, ic_date, thumbnail, details)
VALUES
  ('updated-owned', 'Updated Profile', 'Black', '2026-01-01', 'thumbnail', 'details'),
  ('updated-other', 'Updated Profile', 'White', '2026-01-01', 'thumbnail', 'details');
INSERT INTO public.designs (designer_name, keyset_id)
VALUES ('updated-designer', 'updated-owned');

CREATE TEMP TABLE saved_updates AS
SELECT id, updated_at FROM public.keysets WHERE id LIKE 'updated-%';
GRANT SELECT, UPDATE ON saved_updates TO authenticated;

SELECT is(
  (SELECT updated_at FROM public.keysets_with_status WHERE id = 'updated-owned'),
  (SELECT updated_at FROM public.keysets WHERE id = 'updated-owned'),
  'the public status view exposes the update timestamp'
);

SET LOCAL ROLE authenticated;
SET LOCAL request.jwt.claim.sub = 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb';
UPDATE public.keysets SET notes = 'A real edit' WHERE id = 'updated-owned';
SELECT cmp_ok(
  (SELECT updated_at FROM public.keysets WHERE id = 'updated-owned'), '>',
  (SELECT updated_at FROM saved_updates WHERE id = 'updated-owned'),
  'a designer editing their set advances its timestamp'
);
UPDATE saved_updates SET updated_at = (SELECT updated_at FROM public.keysets WHERE id = 'updated-owned')
WHERE id = 'updated-owned';
UPDATE public.keysets SET material = 'Updated Material' WHERE id = 'updated-owned';
SELECT cmp_ok(
  (SELECT updated_at FROM public.keysets WHERE id = 'updated-owned'), '>',
  (SELECT updated_at FROM saved_updates WHERE id = 'updated-owned'),
  'changing only material advances the timestamp'
);
UPDATE saved_updates SET updated_at = (SELECT updated_at FROM public.keysets WHERE id = 'updated-owned')
WHERE id = 'updated-owned';
UPDATE public.keysets SET sales_graph_third_party = true WHERE id = 'updated-owned';
SELECT cmp_ok(
  (SELECT updated_at FROM public.keysets WHERE id = 'updated-owned'), '>',
  (SELECT updated_at FROM saved_updates WHERE id = 'updated-owned'),
  'changing only the sales graph attribution advances the timestamp'
);
UPDATE saved_updates SET updated_at = (SELECT updated_at FROM public.keysets WHERE id = 'updated-owned')
WHERE id = 'updated-owned';
UPDATE public.keysets SET notes = notes, updated_at = '2000-01-01' WHERE id = 'updated-owned';
SELECT is(
  (SELECT updated_at FROM public.keysets WHERE id = 'updated-owned'),
  (SELECT updated_at FROM saved_updates WHERE id = 'updated-owned'),
  'a no-op cannot change the timestamp'
);
INSERT INTO public.keyset_colors (keyset_id, system_name, color_code)
VALUES ('updated-owned', 'Generic', 'Red');
SELECT cmp_ok(
  (SELECT updated_at FROM public.keysets WHERE id = 'updated-owned'), '>',
  (SELECT updated_at FROM saved_updates WHERE id = 'updated-owned'),
  'a designer assigning a colour advances their set'
);
UPDATE saved_updates SET updated_at = (SELECT updated_at FROM public.keysets WHERE id = 'updated-owned')
WHERE id = 'updated-owned';
UPDATE public.keyset_colors SET color_code = color_code
WHERE keyset_id = 'updated-owned';
SELECT is(
  (SELECT updated_at FROM public.keysets WHERE id = 'updated-owned'),
  (SELECT updated_at FROM saved_updates WHERE id = 'updated-owned'),
  'a no-op relationship update does not advance the timestamp'
);
UPDATE public.keyset_colors SET color_code = 'Blue' WHERE keyset_id = 'updated-owned';
SELECT cmp_ok(
  (SELECT updated_at FROM public.keysets WHERE id = 'updated-owned'), '>',
  (SELECT updated_at FROM saved_updates WHERE id = 'updated-owned'),
  'editing a colour assignment advances the set'
);
UPDATE saved_updates SET updated_at = (SELECT updated_at FROM public.keysets WHERE id = 'updated-owned')
WHERE id = 'updated-owned';
DELETE FROM public.keyset_colors WHERE keyset_id = 'updated-owned';
SELECT cmp_ok(
  (SELECT updated_at FROM public.keysets WHERE id = 'updated-owned'), '>',
  (SELECT updated_at FROM saved_updates WHERE id = 'updated-owned'),
  'removing a colour assignment advances the set'
);
SELECT throws_ok(
  $$INSERT INTO public.keyset_colors (keyset_id, system_name, color_code)
    VALUES ('updated-other', 'Generic', 'Red')$$,
  '42501', NULL, 'designers cannot touch another set through colour assignments'
);
SELECT is(
  (SELECT updated_at FROM public.keysets WHERE id = 'updated-other'),
  (SELECT updated_at FROM saved_updates WHERE id = 'updated-other'),
  'a rejected assignment leaves the other timestamp unchanged'
);

SET LOCAL request.jwt.claim.sub = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa';
INSERT INTO public.listings (keyset_id, vendor_name, url)
VALUES ('updated-owned', 'Updated Vendor', 'https://example.com');
UPDATE saved_updates SET updated_at = (SELECT updated_at FROM public.keysets WHERE id = saved_updates.id);
UPDATE public.listings SET keyset_id = 'updated-other' WHERE vendor_name = 'Updated Vendor';
SELECT cmp_ok(
  (SELECT updated_at FROM public.keysets WHERE id = 'updated-owned'), '>',
  (SELECT updated_at FROM saved_updates WHERE id = 'updated-owned'),
  'moving a listing advances the original set'
);
SELECT cmp_ok(
  (SELECT updated_at FROM public.keysets WHERE id = 'updated-other'), '>',
  (SELECT updated_at FROM saved_updates WHERE id = 'updated-other'),
  'moving a listing advances the destination set'
);
UPDATE saved_updates SET updated_at = (SELECT updated_at FROM public.keysets WHERE id = saved_updates.id);
UPDATE public.vendors SET name = 'Renamed Vendor' WHERE name = 'Updated Vendor';
UPDATE public.profiles SET name = 'Renamed Profile' WHERE name = 'Updated Profile';
UPDATE public.designers SET username = 'renamed-designer' WHERE username = 'updated-designer';
SELECT results_eq(
  $$SELECT id, updated_at FROM public.keysets WHERE id LIKE 'updated-%' ORDER BY id$$,
  $$SELECT id, updated_at FROM saved_updates ORDER BY id$$,
  'shared-record renames and their cascades do not advance affected sets'
);
INSERT INTO public.colors (system_name, code) VALUES ('Generic', 'Updated Test');
INSERT INTO public.keyset_colors (keyset_id, system_name, color_code)
VALUES ('updated-other', 'Generic', 'Updated Test');
UPDATE saved_updates SET updated_at = (SELECT updated_at FROM public.keysets WHERE id = saved_updates.id);
UPDATE public.colors SET code = 'Renamed Test'
WHERE system_name = 'Generic' AND code = 'Updated Test';
SELECT is(
  (SELECT updated_at FROM public.keysets WHERE id = 'updated-other'),
  (SELECT updated_at FROM saved_updates WHERE id = 'updated-other'),
  'renaming a shared colour does not advance its sets'
);
DELETE FROM public.colors WHERE system_name = 'Generic' AND code = 'Renamed Test';
SELECT is(
  (SELECT updated_at FROM public.keysets WHERE id = 'updated-other'),
  (SELECT updated_at FROM saved_updates WHERE id = 'updated-other'),
  'deleting a shared colour and its links does not advance its sets'
);
DELETE FROM public.listings WHERE vendor_name = 'Renamed Vendor';
SELECT cmp_ok(
  (SELECT updated_at FROM public.keysets WHERE id = 'updated-other'), '>',
  (SELECT updated_at FROM saved_updates WHERE id = 'updated-other'),
  'removing a listing advances its set'
);
UPDATE saved_updates SET updated_at = (SELECT updated_at FROM public.keysets WHERE id = saved_updates.id);
DELETE FROM public.designs WHERE designer_name = 'renamed-designer';
SELECT cmp_ok(
  (SELECT updated_at FROM public.keysets WHERE id = 'updated-owned'), '>',
  (SELECT updated_at FROM saved_updates WHERE id = 'updated-owned'),
  'removing a designer assignment advances its set'
);
INSERT INTO public.designs (designer_name, keyset_id) VALUES ('renamed-designer', 'updated-other');
SELECT cmp_ok(
  (SELECT updated_at FROM public.keysets WHERE id = 'updated-other'), '>',
  (SELECT updated_at FROM saved_updates WHERE id = 'updated-other'),
  'adding a designer assignment advances its set'
);

UPDATE saved_updates SET updated_at = (SELECT updated_at FROM public.keysets WHERE id = saved_updates.id);
SAVEPOINT before_rolled_back_edit;
UPDATE public.keysets SET notes = 'rolled back' WHERE id = 'updated-other';
ROLLBACK TO SAVEPOINT before_rolled_back_edit;
SELECT is(
  (SELECT updated_at FROM public.keysets WHERE id = 'updated-other'),
  (SELECT updated_at FROM saved_updates WHERE id = 'updated-other'),
  'rolling back an edit also rolls back its timestamp'
);
SET LOCAL request.jwt.claim.sub = 'cccccccc-cccc-cccc-cccc-cccccccccccc';
INSERT INTO public.user_keysets (user_id, keyset_id, category)
VALUES ('cccccccc-cccc-cccc-cccc-cccccccccccc', 'updated-other', 'favorites');
SELECT is(
  (SELECT updated_at FROM public.keysets WHERE id = 'updated-other'),
  (SELECT updated_at FROM saved_updates WHERE id = 'updated-other'),
  'saving a set personally does not change its catalogue timestamp'
);
SELECT is_empty(
  $$UPDATE public.keysets SET notes = 'unauthorised' WHERE id = 'updated-other' RETURNING id$$,
  'ordinary users cannot edit sets'
);
SELECT is(
  (SELECT updated_at FROM public.keysets WHERE id = 'updated-other'),
  (SELECT updated_at FROM saved_updates WHERE id = 'updated-other'),
  'a denied edit does not affect the timestamp'
);

SELECT * FROM finish();
ROLLBACK;
