CREATE FUNCTION public.admin_reset_user_profile (p_user_id uuid)
  RETURNS void
  LANGUAGE plpgsql
  SECURITY DEFINER
  SET search_path TO ''
  AS $function$
BEGIN
  IF (SELECT auth.uid()) IS NULL OR NOT private.has_any_role(ARRAY['admin']::private.app_role[]) THEN
    RAISE EXCEPTION 'Only admins can reset profiles' USING ERRCODE = '42501';
  END IF;
  IF p_user_id IS NULL THEN
    RAISE EXCEPTION 'A user is required' USING ERRCODE = '22023';
  END IF;
  UPDATE public.user_metadata
  SET display_name = NULL, avatar_source = 'provider', avatar_path = NULL
  WHERE user_id = p_user_id;
END;
$function$;

REVOKE ALL ON FUNCTION public.admin_reset_user_profile(uuid) FROM PUBLIC, "anon";

GRANT EXECUTE ON FUNCTION public.admin_reset_user_profile(uuid) TO "authenticated";

REVOKE ALL ON FUNCTION public.admin_reset_user_profile(uuid) FROM "postgres";

GRANT EXECUTE ON FUNCTION public.admin_reset_user_profile(uuid) TO "postgres";

GRANT EXECUTE ON FUNCTION public.admin_reset_user_profile(uuid) TO "service_role";

DROP FUNCTION public.admin_users(text, text[], text, text, uuid, text, boolean);

CREATE FUNCTION public.admin_users (
  p_query       text    DEFAULT ''::text,
  p_roles       text[]  DEFAULT ARRAY[]::text[],
  p_sort_by     text    DEFAULT 'last_sign_in_at'::text,
  p_sort_dir    text    DEFAULT 'desc'::text,
  p_after_id    uuid    DEFAULT NULL::uuid,
  p_after_value text    DEFAULT ''::text,
  p_after_null  boolean DEFAULT false
)
  RETURNS TABLE (
    id                uuid,
    name              text,
    email             text,
    avatar_url        text,
    avatar_path       text,
    has_custom_profile boolean,
    avatar_color      public.avatar_color,
    created_at        timestamp with time zone,
    last_sign_in_at   timestamp with time zone,
    is_admin          boolean,
    is_editor         boolean,
    designer_username text,
    sort_value        text
  )
  LANGUAGE plpgsql
  STABLE
  SECURITY DEFINER
  SET search_path TO ''
  AS $function$
BEGIN
  IF (SELECT auth.uid()) IS NULL OR NOT private.has_any_role(ARRAY['admin']::private.app_role[]) THEN
    RAISE EXCEPTION 'Only admins can list users' USING ERRCODE = '42501';
  END IF;
  IF p_query IS NULL OR p_roles IS NULL OR p_sort_by IS NULL OR p_sort_dir IS NULL
     OR p_after_value IS NULL OR p_after_null IS NULL
     OR p_sort_by NOT IN ('name', 'email', 'created_at', 'last_sign_in_at')
     OR p_sort_dir NOT IN ('asc', 'desc')
     OR NOT p_roles <@ ARRAY['admin', 'editor', 'designer']::text[] THEN
    RAISE EXCEPTION 'Invalid user list parameters' USING ERRCODE = '22023';
  END IF;
  RETURN QUERY
  WITH users AS (
    SELECT u.id, u.email::text,
      COALESCE(m.display_name,
        NULLIF(btrim(u.raw_user_meta_data->>'full_name'), ''),
        NULLIF(btrim(u.raw_user_meta_data->>'name'), ''),
        NULLIF(btrim(u.raw_user_meta_data->>'user_name'), '')) AS name,
      CASE WHEN m.avatar_source IS DISTINCT FROM 'provider' THEN NULL
        ELSE NULLIF(btrim(u.raw_user_meta_data->>'avatar_url'), '') END AS avatar_url,
      m.avatar_path,
      COALESCE(m.display_name IS NOT NULL OR m.avatar_source <> 'provider', false) AS has_custom_profile,
      m.avatar_color, u.created_at, u.last_sign_in_at,
      EXISTS (SELECT 1 FROM private.user_roles r WHERE r.user_id = u.id AND r.role = 'admin') AS is_admin,
      EXISTS (SELECT 1 FROM private.user_roles r WHERE r.user_id = u.id AND r.role = 'editor') AS is_editor,
      d.designer_username
    FROM auth.users u
    LEFT JOIN public.user_metadata m ON m.user_id = u.id
    LEFT JOIN private.designer_users d ON d.auth_user_id = u.id
  ), matching AS (
    SELECT users.*,
      CASE p_sort_by
        WHEN 'name' THEN lower(COALESCE(users.name, NULLIF(btrim(users.email), ''), users.id::text))
        WHEN 'email' THEN lower(NULLIF(btrim(users.email), ''))
        WHEN 'created_at' THEN to_char(users.created_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US')
        WHEN 'last_sign_in_at' THEN to_char(users.last_sign_in_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US')
      END AS sort_value
    FROM users
    WHERE (btrim(p_query) = '' OR strpos(lower(COALESCE(users.name, '')), lower(btrim(p_query))) > 0
      OR strpos(lower(COALESCE(users.email, '')), lower(btrim(p_query))) > 0)
      AND (cardinality(p_roles) = 0 OR ('admin' = ANY(p_roles) AND users.is_admin)
        OR ('editor' = ANY(p_roles) AND users.is_editor)
        OR ('designer' = ANY(p_roles) AND users.designer_username IS NOT NULL))
  )
  SELECT matching.id, matching.name, matching.email, matching.avatar_url, matching.avatar_path,
    matching.has_custom_profile, matching.avatar_color, matching.created_at, matching.last_sign_in_at, matching.is_admin,
    matching.is_editor, matching.designer_username, matching.sort_value
  FROM matching
  WHERE p_after_id IS NULL
    OR (NOT p_after_null AND matching.sort_value IS NULL)
    OR ((CASE WHEN p_after_null THEN matching.sort_value IS NULL
          ELSE matching.sort_value = p_after_value END) AND matching.id > p_after_id)
    OR (NOT p_after_null AND
      ((p_sort_dir = 'asc' AND matching.sort_value > p_after_value)
        OR (p_sort_dir = 'desc' AND matching.sort_value < p_after_value)))
  ORDER BY
    CASE WHEN p_sort_dir = 'asc' THEN matching.sort_value END ASC NULLS LAST,
    CASE WHEN p_sort_dir = 'desc' THEN matching.sort_value END DESC NULLS LAST,
    matching.id ASC
  LIMIT 51;
END;
$function$;

REVOKE ALL ON FUNCTION public.admin_users(text, text[], text, text, uuid, text, boolean) FROM PUBLIC, "anon";

GRANT EXECUTE ON FUNCTION public.admin_users(text, text[], text, text, uuid, text, boolean) TO "authenticated";

REVOKE ALL ON FUNCTION public.admin_users(text, text[], text, text, uuid, text, boolean) FROM "postgres";

GRANT EXECUTE ON FUNCTION public.admin_users(text, text[], text, text, uuid, text, boolean) TO "postgres";

GRANT EXECUTE ON FUNCTION public.admin_users(text, text[], text, text, uuid, text, boolean) TO "service_role";
