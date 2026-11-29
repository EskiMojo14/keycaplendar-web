CREATE FUNCTION public.current_designer_username()
RETURNS TABLE (designer_username text)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT designer_users.designer_username
  FROM private.designer_users
  WHERE designer_users.auth_user_id = (SELECT auth.uid());
$$;

REVOKE ALL ON FUNCTION public.current_designer_username()
  FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.current_designer_username()
  TO authenticated;