BEGIN;

SELECT plan(5);

CREATE TEMP TABLE pagination_context ON COMMIT DROP AS
SELECT gen_random_uuid() AS admin_id, 'pagination-' || gen_random_uuid()::text AS marker;

CREATE TEMP TABLE pagination_users ON COMMIT DROP AS
SELECT gen_random_uuid() AS id, n,
  marker || ' same' AS name,
  CASE WHEN n <= 50 THEN marker || '-' || lpad(n::text, 3, '0') || '@example.invalid' END AS email,
  n % 3 = 0 AS editor,
  n % 3 = 1 AS designer
FROM pagination_context
CROSS JOIN generate_series(1, 102) AS n;

INSERT INTO auth.users (id, email)
SELECT admin_id, 'pagination-admin-' || admin_id::text || '@example.invalid'
FROM pagination_context;

INSERT INTO auth.users (id, email, raw_user_meta_data, last_sign_in_at)
SELECT id, email, jsonb_build_object('name', name),
  CASE WHEN n <= 50 THEN '2026-01-03 00:00:00+00'::timestamptz END
FROM pagination_users;

INSERT INTO private.user_roles (user_id, role)
SELECT admin_id, 'admin'::private.app_role FROM pagination_context
UNION ALL
SELECT id, 'editor'::private.app_role FROM pagination_users WHERE editor;

INSERT INTO public.designers (username)
SELECT marker || '-' || id::text
FROM pagination_users CROSS JOIN pagination_context
WHERE designer;

INSERT INTO private.designer_users (designer_username, auth_user_id)
SELECT marker || '-' || id::text, id
FROM pagination_users CROSS JOIN pagination_context
WHERE designer;

GRANT SELECT ON pagination_context, pagination_users TO authenticated;

DO $$
BEGIN
  PERFORM set_config(
    'request.jwt.claim.sub', (SELECT admin_id::text FROM pagination_context), true
  );
END;
$$;
SET LOCAL ROLE authenticated;

SELECT results_eq(
  $$SELECT id FROM public.admin_users(
      p_query => (SELECT marker FROM pagination_context),
      p_sort_by => 'name', p_sort_dir => 'desc',
      p_after_id => (SELECT id FROM pagination_users ORDER BY id OFFSET 49 LIMIT 1),
      p_after_value => (SELECT lower(marker || ' same') FROM pagination_context)
    )$$,
  $$SELECT id FROM pagination_users ORDER BY id OFFSET 50 LIMIT 51$$,
  'descending name order continues through a tie at the page boundary'
);

SELECT results_eq(
  $$SELECT id FROM public.admin_users(
      p_query => (SELECT marker FROM pagination_context),
      p_sort_by => 'last_sign_in_at', p_sort_dir => 'desc',
      p_after_id => (SELECT id FROM pagination_users WHERE n <= 50 ORDER BY id DESC LIMIT 1),
      p_after_value => '2026-01-03T00:00:00.000000'
    )$$,
  $$SELECT id FROM pagination_users WHERE n > 50 ORDER BY id LIMIT 51$$,
  'the cursor continues from dated users to users without a sign-in date'
);

SELECT results_eq(
  $$SELECT id FROM public.admin_users(
      p_query => (SELECT marker FROM pagination_context),
      p_sort_by => 'last_sign_in_at', p_sort_dir => 'desc',
      p_after_id => (SELECT id FROM pagination_users WHERE n > 50 ORDER BY id OFFSET 49 LIMIT 1),
      p_after_null => true
    )$$,
  $$SELECT id FROM pagination_users WHERE n > 50 ORDER BY id OFFSET 50$$,
  'the cursor continues within missing sign-in dates on a third page'
);

SELECT results_eq(
  $$SELECT id FROM public.admin_users(
      p_query => (SELECT marker FROM pagination_context),
      p_sort_by => 'email', p_sort_dir => 'asc',
      p_after_id => (SELECT id FROM pagination_users WHERE n = 50),
      p_after_value => (SELECT lower(email) FROM pagination_users WHERE n = 50)
    )$$,
  $$SELECT id FROM pagination_users WHERE email IS NULL ORDER BY id LIMIT 51$$,
  'the cursor continues from email addresses to missing email addresses'
);

SELECT results_eq(
  $$SELECT id FROM public.admin_users(
      p_query => (SELECT '  ' || upper(marker) || '  ' FROM pagination_context),
      p_roles => ARRAY['editor', 'designer'], p_sort_by => 'name', p_sort_dir => 'desc',
      p_after_id => (
        SELECT id FROM pagination_users WHERE editor OR designer ORDER BY id OFFSET 49 LIMIT 1
      ),
      p_after_value => (SELECT lower(marker || ' same') FROM pagination_context)
    )$$,
  $$SELECT id FROM pagination_users WHERE editor OR designer ORDER BY id OFFSET 50$$,
  'a trimmed case-insensitive search keeps either selected role across pages'
);

SELECT * FROM finish();
ROLLBACK;
