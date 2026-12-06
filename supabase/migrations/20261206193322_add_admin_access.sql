SET local check_function_bodies = off;

CREATE OR REPLACE FUNCTION public.admin_set_user_admin (
  p_user_id  uuid,
  p_is_admin boolean
)
  RETURNS void
  LANGUAGE plpgsql
  SECURITY DEFINER
  SET search_path TO ''
  AS $function$
BEGIN
  PERFORM pg_advisory_xact_lock(hashtext('private.user_roles.admin'));
  IF (SELECT auth.uid()) IS NULL
     OR NOT private.has_any_role(ARRAY['admin']::private.app_role[]) THEN
    RAISE EXCEPTION 'Only admins can change admin access' USING ERRCODE = '42501';
  END IF;
  IF p_user_id IS NULL OR p_is_admin IS NULL THEN
    RAISE EXCEPTION 'User and admin access are required' USING ERRCODE = '22023';
  END IF;

  IF p_is_admin THEN
    INSERT INTO private.user_roles (user_id, role, assigned_by)
    VALUES (p_user_id, 'admin', (SELECT auth.uid()))
    ON CONFLICT (user_id, role) DO NOTHING;
  ELSE
    DELETE FROM private.user_roles WHERE user_id = p_user_id AND role = 'admin';
  END IF;
END;
$function$;

REVOKE ALL ON FUNCTION "public"."admin_set_user_admin"(uuid, boolean) FROM PUBLIC, "anon", "service_role";

GRANT EXECUTE ON FUNCTION "public"."admin_set_user_admin"(uuid, boolean) TO "authenticated";

REVOKE ALL ON FUNCTION "public"."admin_set_user_admin"(uuid, boolean) FROM "postgres";

GRANT EXECUTE ON FUNCTION "public"."admin_set_user_admin"(uuid, boolean) TO "postgres";
