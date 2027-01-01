CREATE TYPE public.color_style_preference AS ENUM ('tonal', 'neutral', 'vibrant', 'expressive');

ALTER TABLE public.user_settings
  ADD COLUMN color_style public.color_style_preference;

GRANT USAGE ON TYPE public.color_style_preference TO authenticated, service_role;
