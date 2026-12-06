BEGIN;

SELECT plan(16);

INSERT INTO auth.users (id, email, raw_user_meta_data, last_sign_in_at)
VALUES
  ('a0000000-0000-0000-0000-000000000001', 'list-admin@example.com', '{"name":"Admin"}', '2026-01-03'),
  ('a0000000-0000-0000-0000-000000000002', 'list-editor@example.com', '{"name":"Alex"}', '2026-01-02'),
  ('a0000000-0000-0000-0000-000000000003', 'list-designer@example.com', '{"name":"Alex"}', NULL),
  ('a0000000-0000-0000-0000-000000000004', 'list-member@example.com', '{"name":"Zoe"}', NULL);

INSERT INTO private.user_roles (user_id, role)
VALUES
  ('a0000000-0000-0000-0000-000000000001', 'admin'),
  ('a0000000-0000-0000-0000-000000000002', 'editor');

INSERT INTO public.designers (username) VALUES ('list-designer-one'), ('list-designer-two');
INSERT INTO private.designer_users (designer_username, auth_user_id)
VALUES ('list-designer-one', 'a0000000-0000-0000-0000-000000000003');

SET LOCAL ROLE anon;
SELECT throws_ok(
  $$SELECT * FROM public.admin_users()$$, '42501', NULL,
  'anonymous callers cannot list accounts'
);

SET LOCAL ROLE authenticated;
SET LOCAL request.jwt.claim.sub = 'a0000000-0000-0000-0000-000000000004';
SELECT throws_ok(
  $$SELECT * FROM public.admin_users()$$, '42501', NULL,
  'non-admin users cannot list accounts'
);
SELECT throws_ok(
  $$SELECT * FROM public.admin_designer_options()$$, '42501', NULL,
  'non-admin users cannot list designer links'
);
SELECT throws_ok(
  $$SELECT public.admin_set_user_designer('a0000000-0000-0000-0000-000000000004', 'list-designer-two')$$,
  '42501', NULL, 'non-admin users cannot change designer links'
);

SET LOCAL request.jwt.claim.sub = 'a0000000-0000-0000-0000-000000000001';
SELECT results_eq(
  $$SELECT email FROM public.admin_users(p_query => 'LIST-', p_sort_by => 'name', p_sort_dir => 'asc')$$,
  ARRAY['list-admin@example.com', 'list-editor@example.com', 'list-designer@example.com', 'list-member@example.com'],
  'name sorting is stable for duplicate names and search is case insensitive'
);
SELECT results_eq(
  $$SELECT email FROM public.admin_users(p_query => 'list-', p_roles => ARRAY['editor', 'designer'], p_sort_by => 'email', p_sort_dir => 'asc')$$,
  ARRAY['list-designer@example.com', 'list-editor@example.com'],
  'multiple role filters match any selected role'
);
SELECT results_eq(
  $$SELECT email FROM public.admin_users(p_query => 'list-', p_sort_by => 'last_sign_in_at', p_sort_dir => 'desc')$$,
  ARRAY['list-admin@example.com', 'list-editor@example.com', 'list-designer@example.com', 'list-member@example.com'],
  'descending date sorting places nulls last'
);
SELECT results_eq(
  $$SELECT email FROM public.admin_users(p_query => 'list-', p_sort_by => 'name', p_sort_dir => 'asc',
    p_after_id => 'a0000000-0000-0000-0000-000000000002', p_after_value => 'alex')$$,
  ARRAY['list-designer@example.com', 'list-member@example.com'],
  'cursor continues after a duplicate sort value'
);
SELECT results_eq(
  $$SELECT email FROM public.admin_users(p_query => 'list-', p_sort_by => 'last_sign_in_at', p_sort_dir => 'desc',
    p_after_id => 'a0000000-0000-0000-0000-000000000003', p_after_null => true)$$,
  ARRAY['list-member@example.com'],
  'cursor continues within null sort values'
);
SELECT throws_ok(
  $$SELECT * FROM public.admin_users(p_sort_by => 'invalid')$$, '22023', NULL,
  'invalid sort fields are rejected'
);
SELECT throws_ok(
  $$SELECT public.admin_set_user_designer('a0000000-0000-0000-0000-000000000002', 'list-designer-one')$$,
  '23505', NULL, 'a designer linked to another user cannot be taken over'
);
SELECT lives_ok(
  $$SELECT public.admin_set_user_designer('a0000000-0000-0000-0000-000000000002', 'list-designer-two')$$,
  'an admin can link an available designer'
);
SELECT throws_ok(
  $$SELECT public.admin_set_user_designer('a0000000-0000-0000-0000-000000000002', 'list-designer-one')$$,
  '23505', NULL, 'a conflicting replacement is rejected without unlinking the existing designer'
);
SELECT results_eq(
  $$SELECT username FROM public.admin_designer_options() WHERE auth_user_id = 'a0000000-0000-0000-0000-000000000002'$$,
  ARRAY['list-designer-two'], 'the existing link survives a conflicting replacement'
);
SELECT lives_ok(
  $$SELECT public.admin_set_user_designer('a0000000-0000-0000-0000-000000000002')$$,
  'an admin can unlink a designer'
);
SELECT results_eq(
  $$SELECT username FROM public.admin_designer_options() WHERE auth_user_id = 'a0000000-0000-0000-0000-000000000003'$$,
  ARRAY['list-designer-one'], 'the original designer link remains unchanged'
);

SELECT * FROM finish();
ROLLBACK;
