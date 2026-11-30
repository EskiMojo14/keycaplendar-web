ALTER TABLE public.user_settings
  ADD COLUMN seed_color text
    CONSTRAINT user_settings_seed_color_check
    CHECK (seed_color COLLATE "C" ~ '^#[0-9a-f]{6}$');