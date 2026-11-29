CREATE TYPE public.theme_preference AS ENUM ('system', 'light', 'dark');
CREATE TYPE public.contrast_preference AS ENUM ('system', 'standard', 'medium', 'high');
CREATE TYPE public.density_preference AS ENUM ('small', 'medium', 'large');

CREATE TABLE public.user_settings (
  user_id uuid PRIMARY KEY DEFAULT auth.uid()
    REFERENCES auth.users(id) ON DELETE CASCADE,
  theme public.theme_preference,
  contrast public.contrast_preference,
  density public.density_preference
);

ALTER TABLE public.user_settings ENABLE ROW LEVEL SECURITY;

GRANT USAGE ON TYPE
  public.theme_preference, public.contrast_preference, public.density_preference
  TO authenticated, service_role;
REVOKE ALL ON TABLE public.user_settings FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.user_settings TO authenticated;

CREATE POLICY user_settings_select_own ON public.user_settings
  FOR SELECT TO authenticated
  USING (user_id = (SELECT auth.uid()));

CREATE POLICY user_settings_insert_own ON public.user_settings
  FOR INSERT TO authenticated
  WITH CHECK (user_id = (SELECT auth.uid()));

CREATE POLICY user_settings_update_own ON public.user_settings
  FOR UPDATE TO authenticated
  USING (user_id = (SELECT auth.uid()))
  WITH CHECK (user_id = (SELECT auth.uid()));

CREATE POLICY user_settings_delete_own ON public.user_settings
  FOR DELETE TO authenticated
  USING (user_id = (SELECT auth.uid()));