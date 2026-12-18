CREATE TYPE public.avatar_source AS ENUM ('provider', 'custom', 'none');

GRANT USAGE ON TYPE public.avatar_source TO "authenticated";

ALTER TABLE public.user_metadata
  ADD COLUMN display_name text,
  ADD COLUMN avatar_source public.avatar_source NOT NULL DEFAULT 'provider',
  ADD COLUMN avatar_path text,
  ADD CONSTRAINT user_metadata_display_name_check CHECK (
    display_name IS NULL OR (
      char_length(display_name) <= 50
      AND display_name ~ '^[^[:space:][:cntrl:]]([^[:cntrl:]]*[^[:space:][:cntrl:]])?$'
    )
  ),
  ADD CONSTRAINT user_metadata_avatar_path_check CHECK (
    (avatar_source = 'custom') = (avatar_path IS NOT NULL)
  ),
  -- Custom avatars can only reference objects in the user's own avatars folder.
  ADD CONSTRAINT user_metadata_avatar_path_owner_check CHECK (
    avatar_path IS NULL
    OR avatar_path ~ ('^' || user_id::text || '/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.webp$')
  );

CREATE POLICY "user_metadata_update_owner" ON public.user_metadata
  FOR UPDATE
  TO "authenticated"
  USING ((user_id = ( SELECT auth.uid() AS uid)))
  WITH CHECK ((user_id = ( SELECT auth.uid() AS uid)));

GRANT UPDATE (display_name, avatar_source, avatar_path) ON TABLE public.user_metadata TO "authenticated";

-- Avatars are uploaded by the server after resizing; there are no client storage policies.
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES ('avatars', 'avatars', true, 1048576, ARRAY['image/webp']);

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
    matching.avatar_color, matching.created_at, matching.last_sign_in_at, matching.is_admin,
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
