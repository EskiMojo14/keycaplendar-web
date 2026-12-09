CREATE TYPE public.view_preference AS ENUM ('card', 'list');

ALTER TABLE public.user_settings
  ADD COLUMN view public.view_preference;

GRANT USAGE ON TYPE public.view_preference TO authenticated, service_role;
