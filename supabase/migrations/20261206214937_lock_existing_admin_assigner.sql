CREATE OR REPLACE FUNCTION public.admin_set_user_admin (
  p_user_id uuid,
  p_is_admin boolean
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  observed_assigner uuid;
  locked_assigner uuid;
  observed_role boolean;
  locked_role boolean;
BEGIN
  IF (SELECT auth.uid()) IS NULL
     OR NOT private.has_any_role(ARRAY['admin']::private.app_role[]) THEN
    RAISE EXCEPTION 'Only admins can change admin access' USING ERRCODE = '42501';
  END IF;
  IF p_user_id IS NULL OR p_is_admin IS NULL THEN
    RAISE EXCEPTION 'User and admin access are required' USING ERRCODE = '22023';
  END IF;

  LOOP
    BEGIN
      SELECT assigned_by INTO observed_assigner
      FROM private.user_roles
      WHERE user_id = p_user_id AND role = 'admin';
      observed_role := FOUND;

      -- Lock every referenced Auth user before the role and advisory locks.
      PERFORM 1 FROM auth.users
        WHERE id IN (p_user_id, (SELECT auth.uid()), observed_assigner)
        ORDER BY id FOR KEY SHARE;
      SELECT assigned_by INTO locked_assigner
      FROM private.user_roles
      WHERE user_id = p_user_id AND role = 'admin'
      FOR UPDATE;
      locked_role := FOUND;

      IF observed_role IS DISTINCT FROM locked_role
         OR observed_assigner IS DISTINCT FROM locked_assigner THEN
        RAISE SQLSTATE 'ZX001';
      END IF;

      PERFORM pg_advisory_xact_lock(hashtext('private.user_roles.admin'));
      -- A concurrent grant can create a previously absent role while we wait.
      IF NOT locked_role AND EXISTS (
        SELECT 1 FROM private.user_roles WHERE user_id = p_user_id AND role = 'admin'
      ) THEN
        RAISE SQLSTATE 'ZX001';
      END IF;

      IF NOT private.has_any_role(ARRAY['admin']::private.app_role[]) THEN
        RAISE EXCEPTION 'Only admins can change admin access' USING ERRCODE = '42501';
      END IF;

      IF p_is_admin THEN
        INSERT INTO private.user_roles (user_id, role, assigned_by)
        VALUES (p_user_id, 'admin', (SELECT auth.uid()))
        ON CONFLICT (user_id, role) DO NOTHING;
      ELSE
        DELETE FROM private.user_roles WHERE user_id = p_user_id AND role = 'admin';
      END IF;
      RETURN;
    EXCEPTION WHEN SQLSTATE 'ZX001' THEN
      -- Roll back this attempt's locks before retrying with the new assigner.
      NULL;
    END;
  END LOOP;
END;
$$;