ALTER TABLE "public"."vendors"
  ADD CONSTRAINT "vendors_country_code_format_check" CHECK (((country COLLATE "C") ~ '^[A-Z]{2}$'::text));

