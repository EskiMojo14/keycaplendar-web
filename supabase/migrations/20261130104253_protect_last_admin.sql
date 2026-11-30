CREATE FUNCTION private.prevent_last_admin_removal()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  IF OLD.role <> 'admin' OR (TG_OP = 'UPDATE' AND NEW.role = 'admin') THEN
    IF TG_OP = 'DELETE' THEN
      RETURN OLD;
    END IF;
    RETURN NEW;
  END IF;

  -- Serialize admin removals so concurrent transactions cannot each see the
  -- other admin and both succeed.
  PERFORM pg_advisory_xact_lock(hashtext('private.user_roles.admin'));

  IF NOT EXISTS (
    SELECT 1
    FROM private.user_roles
    WHERE role = 'admin'
      AND user_id <> OLD.user_id
  ) THEN
    RAISE EXCEPTION 'The last admin cannot be removed'
      USING ERRCODE = '23001';
  END IF;

  IF TG_OP = 'DELETE' THEN
    RETURN OLD;
  END IF;
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION private.prevent_last_admin_removal()
  FROM PUBLIC, anon, authenticated, service_role;

-- Also fires for the ON DELETE CASCADE from auth.users, so deleting the last
-- admin's Auth account fails too.
CREATE TRIGGER user_roles_prevent_last_admin_removal
  BEFORE DELETE OR UPDATE OF role ON private.user_roles
  FOR EACH ROW
  EXECUTE FUNCTION private.prevent_last_admin_removal();

CREATE FUNCTION public.is_last_admin()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM private.user_roles
    WHERE user_id = (SELECT auth.uid())
      AND role = 'admin'
  )
  AND NOT EXISTS (
    SELECT 1
    FROM private.user_roles
    WHERE user_id <> (SELECT auth.uid())
      AND role = 'admin'
  );
$$;

REVOKE ALL ON FUNCTION public.is_last_admin()
  FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.is_last_admin()
  TO authenticated;
