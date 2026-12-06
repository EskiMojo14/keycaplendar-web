SET local check_function_bodies = off;

DROP FUNCTION "public"."admin_set_user_designer"(uuid, text);

CREATE OR REPLACE FUNCTION public.admin_set_user_designer (
  p_user_id           uuid,
  p_designer_username text DEFAULT NULL::text
)
  RETURNS void
  LANGUAGE plpgsql
  SECURITY DEFINER
  SET search_path TO ''
  AS $function$ BEGIN IF (SELECT auth.uid()) IS NULL OR NOT private.has_any_role(ARRAY['admin']::private.app_role[]) THEN RAISE EXCEPTION 'Only admins can change designer links' USING ERRCODE = '42501'; END IF; DELETE FROM private.designer_users WHERE auth_user_id = p_user_id; IF p_designer_username IS NOT NULL THEN INSERT INTO private.designer_users (designer_username, auth_user_id, linked_by) VALUES (p_designer_username, p_user_id, (SELECT auth.uid())); END IF; END; $function$;

REVOKE ALL ON FUNCTION "public"."admin_set_user_designer"(uuid, text) FROM PUBLIC, "anon";

GRANT EXECUTE ON FUNCTION "public"."admin_set_user_designer"(uuid, text) TO "authenticated";

REVOKE ALL ON FUNCTION "public"."admin_set_user_designer"(uuid, text) FROM "postgres";

GRANT EXECUTE ON FUNCTION "public"."admin_set_user_designer"(uuid, text) TO "postgres";

GRANT EXECUTE ON FUNCTION "public"."admin_set_user_designer"(uuid, text) TO "service_role";

