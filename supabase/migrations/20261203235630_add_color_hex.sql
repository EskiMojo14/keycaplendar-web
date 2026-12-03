ALTER TABLE "public"."colors"
  ADD COLUMN "hex" text;

ALTER TABLE "public"."colors"
  ADD CONSTRAINT "colors_hex_check" CHECK (((hex COLLATE "C") ~ '^#[0-9a-f]{6}$'::text));

