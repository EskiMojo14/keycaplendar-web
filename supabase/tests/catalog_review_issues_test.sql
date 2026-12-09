BEGIN;

SELECT plan(19);

INSERT INTO auth.users (id, email)
VALUES
  ('018f0000-0000-4000-8000-000000000001', 'review-admin@example.invalid'),
  ('018f0000-0000-4000-8000-000000000002', 'review-editor@example.invalid'),
  ('018f0000-0000-4000-8000-000000000003', 'review-member@example.invalid'),
  ('018f0000-0000-4000-8000-000000000004', 'review-designer@example.invalid');
INSERT INTO private.user_roles (user_id, role)
VALUES
  ('018f0000-0000-4000-8000-000000000001', 'admin'),
  ('018f0000-0000-4000-8000-000000000002', 'editor');
INSERT INTO public.vendors (name, country)
VALUES ('Review Unknown Vendor', NULL), ('Review Known Vendor', 'GB');
INSERT INTO public.designers (username) VALUES ('review-designer');
INSERT INTO private.designer_users (designer_username, auth_user_id)
VALUES ('review-designer', '018f0000-0000-4000-8000-000000000004');
INSERT INTO public.profiles (name) VALUES ('Review Profile');
INSERT INTO public.keysets (id, profile, colorway, ic_date, thumbnail, details)
VALUES ('review-keyset', 'Review Profile', 'Review', '2026-01-01', '', '');
INSERT INTO public.designs (designer_name, keyset_id)
VALUES ('review-designer', 'review-keyset');
INSERT INTO public.listings (keyset_id, vendor_name)
VALUES ('review-keyset', 'Review Unknown Vendor');
INSERT INTO public.catalog_review_issues (vendor_name, reason)
VALUES ('Review Unknown Vendor', 'missing_country');
SELECT throws_ok(
  $$INSERT INTO public.catalog_review_issues (reason) VALUES ('missing_subject')$$,
  '23514', NULL, 'an issue must reference a subject'
);
SELECT throws_ok(
  $$INSERT INTO public.catalog_review_issues (keyset_id, vendor_name, reason)
    VALUES ('review-keyset', 'Review Unknown Vendor', 'multiple_subjects')$$,
  '23514', NULL, 'an issue cannot reference multiple subjects'
);
SELECT throws_ok(
  $$INSERT INTO public.catalog_review_issues (keyset_id, reason)
    VALUES ('not-a-keyset', 'unknown')$$,
  '23503', NULL, 'an issue cannot reference a missing subject'
);
SELECT throws_ok(
  $$INSERT INTO public.catalog_review_issues (vendor_name, reason)
    VALUES ('Review Unknown Vendor', 'missing_country')$$,
  '23505', NULL, 'the same reason cannot be duplicated for a subject'
);
SELECT lives_ok(
  $$INSERT INTO public.catalog_review_issues (keyset_id, reason)
      VALUES ('review-keyset', 'ambiguous_date'), ('review-keyset', 'missing_material');
    INSERT INTO public.catalog_review_issues (designer_name, reason)
      VALUES ('review-designer', 'possible_duplicate');
    INSERT INTO public.catalog_review_issues (listing_id, reason)
      SELECT listing_id, 'ambiguous_region' FROM public.listings
      WHERE keyset_id = 'review-keyset'$$,
  'multiple reasons and all supported subject types can be recorded'
);

SET LOCAL ROLE anon;
SELECT throws_ok(
  $$SELECT id FROM public.catalog_review_issues$$,
  '42501', NULL, 'anonymous users cannot read issues'
);
SET LOCAL ROLE authenticated;
SET LOCAL request.jwt.claim.sub = '018f0000-0000-4000-8000-000000000003';
SELECT is_empty(
  $$SELECT id FROM public.catalog_review_issues$$,
  'ordinary users cannot see issues'
);
SELECT throws_ok(
  $$INSERT INTO public.catalog_review_issues (keyset_id, reason)
    VALUES ('review-keyset', 'unauthorised')$$,
  '42501', NULL, 'ordinary users cannot create issues'
);
SELECT is_empty(
  $$UPDATE public.catalog_review_issues SET resolved_at = now()
    WHERE vendor_name = 'Review Unknown Vendor' RETURNING id$$,
  'ordinary users cannot resolve issues'
);

SET LOCAL request.jwt.claim.sub = '018f0000-0000-4000-8000-000000000004';
SELECT is_empty(
  $$SELECT id FROM public.catalog_review_issues WHERE keyset_id = 'review-keyset'$$,
  'designers cannot see issues even for their own keysets'
);
SELECT throws_ok(
  $$INSERT INTO public.catalog_review_issues (keyset_id, reason)
    VALUES ('review-keyset', 'unauthorised')$$,
  '42501', NULL, 'designers cannot create review issues'
);

SET LOCAL request.jwt.claim.sub = '018f0000-0000-4000-8000-000000000002';
SELECT results_eq(
  $$SELECT reason FROM public.catalog_review_issues
    WHERE vendor_name = 'Review Unknown Vendor'$$,
  ARRAY['missing_country'],
  'editors can read issues'
);
SELECT lives_ok(
  $$INSERT INTO public.catalog_review_issues (vendor_name, reason, details)
    VALUES ('Review Unknown Vendor', 'possible_duplicate', 'Check the vendor name')$$,
  'editors can create issues'
);
SELECT results_eq(
  $$UPDATE public.catalog_review_issues SET resolved_at = now()
    WHERE vendor_name = 'Review Unknown Vendor' AND reason = 'missing_country'
    RETURNING resolved_at IS NOT NULL$$,
  ARRAY[true],
  'editors can resolve an issue'
);
SELECT results_eq(
  $$UPDATE public.catalog_review_issues SET resolved_at = NULL
    WHERE vendor_name = 'Review Unknown Vendor' AND reason = 'missing_country'
    RETURNING resolved_at IS NULL$$,
  ARRAY[true],
  'editors can reopen an issue'
);

SET LOCAL request.jwt.claim.sub = '018f0000-0000-4000-8000-000000000001';
SELECT results_eq(
  $$SELECT reason FROM public.catalog_review_issues
    WHERE vendor_name = 'Review Unknown Vendor' AND reason = 'missing_country'$$,
  ARRAY['missing_country'],
  'admins can read issues'
);
SELECT results_eq(
  $$DELETE FROM public.catalog_review_issues
    WHERE vendor_name = 'Review Unknown Vendor' AND reason = 'possible_duplicate'
    RETURNING reason$$,
  ARRAY['possible_duplicate'],
  'admins can delete issues'
);
RESET ROLE;

UPDATE public.vendors SET name = 'Review Renamed Vendor'
WHERE name = 'Review Unknown Vendor';
SELECT results_eq(
  $$SELECT reason FROM public.catalog_review_issues
    WHERE vendor_name = 'Review Renamed Vendor'$$,
  ARRAY['missing_country'],
  'renaming a subject preserves its issues'
);
DELETE FROM public.vendors WHERE name = 'Review Renamed Vendor';
SELECT is_empty(
  $$SELECT id FROM public.catalog_review_issues
    WHERE vendor_name = 'Review Renamed Vendor'
      OR reason = 'ambiguous_region'$$,
  'deleting a subject removes its issues and its listing issues'
);

SELECT * FROM finish();
ROLLBACK;
