-- When an admin last reset the profile, until the user has been told.
ALTER TABLE public.user_metadata
  ADD COLUMN profile_reset_at timestamp with time zone;

-- Users clear the reset notice once it has been shown.
GRANT UPDATE (profile_reset_at) ON TABLE public.user_metadata TO "authenticated";

CREATE OR REPLACE FUNCTION public.admin_reset_user_profile (p_user_id uuid)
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
  SET display_name = NULL, avatar_source = 'provider', avatar_path = NULL,
    profile_reset_at = pg_catalog.now()
  WHERE user_id = p_user_id;
END;
$function$;
