CREATE TYPE public.account_role AS ENUM ('admin', 'designer', 'editor');

DROP FUNCTION public.current_roles();

CREATE FUNCTION public.current_roles()
RETURNS public.account_role[]
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT COALESCE(
    array_agg(role_name::public.account_role ORDER BY role_name),
    ARRAY[]::public.account_role[]
  )
  FROM (
    SELECT user_roles.role::text AS role_name
    FROM private.user_roles
    WHERE user_roles.user_id = (SELECT auth.uid())

    UNION

    SELECT 'designer'
    WHERE EXISTS (
      SELECT 1
      FROM private.designer_users
      WHERE designer_users.auth_user_id = (SELECT auth.uid())
    )
  ) AS user_roles;
$$;

REVOKE ALL ON FUNCTION public.current_roles()
  FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.current_roles() TO authenticated;