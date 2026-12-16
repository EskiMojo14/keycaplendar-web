BEGIN;

-- Local-only anchor for tests that create and remove disposable admins.
DO $seed$
DECLARE
  placeholder_id constant uuid := 'b6288c4c-f49d-4c54-8666-290b8451a3e2';
  placeholder_email constant text := 'e2e-admin@example.invalid';
BEGIN
  INSERT INTO auth.users (id, email)
  VALUES (placeholder_id, placeholder_email)
  ON CONFLICT (id) DO NOTHING;

  IF NOT EXISTS (
    SELECT 1 FROM auth.users
    WHERE id = placeholder_id
      AND email = placeholder_email
      AND email_confirmed_at IS NULL
      AND encrypted_password IS NULL
      AND NOT EXISTS (SELECT 1 FROM auth.identities WHERE user_id = placeholder_id)
      AND NOT EXISTS (SELECT 1 FROM auth.sessions WHERE user_id = placeholder_id)
  ) THEN
    RAISE EXCEPTION 'The local test admin placeholder conflicts with an existing user';
  END IF;

  UPDATE auth.users
  SET banned_until = '9999-12-31 23:59:59+00'
  WHERE id = placeholder_id;

  INSERT INTO private.user_roles (user_id, role)
  VALUES (placeholder_id, 'admin')
  ON CONFLICT (user_id, role) DO NOTHING;
END
$seed$;

COMMIT;
