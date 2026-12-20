BEGIN;

SELECT plan(4);

SELECT is(
  (SELECT public FROM storage.buckets WHERE id = 'colour-hex'),
  false,
  'the colour hex bucket is private'
);

SELECT is_empty(
  $$SELECT 1 FROM pg_policies
    WHERE schemaname = 'storage'
      AND (qual LIKE '%colour-hex%' OR with_check LIKE '%colour-hex%')$$,
  'no storage policy names the colour hex bucket'
);

INSERT INTO auth.users (id, email)
VALUES ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'admin@example.com');
INSERT INTO private.user_roles (user_id, role)
VALUES ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'admin');
INSERT INTO storage.objects (bucket_id, name) VALUES ('colour-hex', 'pgtap-lookup.json');

SET LOCAL ROLE anon;
SELECT is_empty(
  $$SELECT 1 FROM storage.objects WHERE bucket_id = 'colour-hex'$$,
  'anonymous users cannot see the lookup'
);
RESET ROLE;

SET LOCAL ROLE authenticated;
SET LOCAL request.jwt.claims = '{"sub": "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa", "role": "authenticated"}';
SELECT is_empty(
  $$SELECT 1 FROM storage.objects WHERE bucket_id = 'colour-hex'$$,
  'admins cannot see the lookup either'
);
RESET ROLE;

SELECT * FROM finish();
ROLLBACK;
