ALTER TABLE "public"."user_settings"
  ADD COLUMN "accent_color" text;

ALTER TABLE "public"."user_settings"
  ADD CONSTRAINT "user_settings_accent_color_check" CHECK (((accent_color COLLATE "C") ~ '^#[0-9a-f]{6}$'::text));

