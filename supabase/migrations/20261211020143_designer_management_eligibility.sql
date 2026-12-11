CREATE OR REPLACE FUNCTION private.designer_management_list_private()
RETURNS TABLE (username text, created_at timestamptz, keyset_count bigint, can_delete boolean)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  IF (SELECT auth.uid()) IS NULL
     OR NOT private.has_any_role(ARRAY['admin', 'editor']::private.app_role[]) THEN
    RAISE EXCEPTION 'Only editors and admins can manage designers' USING ERRCODE = '42501';
  END IF;

  RETURN QUERY
  SELECT d.username, d.created_at, count(assignment.keyset_id),
    NOT EXISTS (
      SELECT 1 FROM private.designer_users AS link
      WHERE link.designer_username = d.username
    ) AND NOT EXISTS (
      SELECT 1 FROM public.designs AS own
      WHERE own.designer_name = d.username
        AND NOT EXISTS (
          SELECT 1 FROM public.designs AS other
          WHERE other.keyset_id = own.keyset_id AND other.designer_name <> d.username
        )
    )
  FROM public.designers AS d
  LEFT JOIN public.designs AS assignment ON assignment.designer_name = d.username
  GROUP BY d.username, d.created_at;
END;
$$;

REVOKE ALL ON FUNCTION private.designer_management_list_private() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION private.designer_management_list_private() TO authenticated;

CREATE OR REPLACE FUNCTION public.designer_management_list()
RETURNS TABLE (username text, created_at timestamptz, keyset_count bigint, can_delete boolean)
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = ''
AS $$
  SELECT * FROM private.designer_management_list_private();
$$;

REVOKE ALL ON FUNCTION public.designer_management_list() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.designer_management_list() TO authenticated;