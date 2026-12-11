ALTER TABLE public.manufacturers
  ADD COLUMN country text,
  ADD CONSTRAINT manufacturers_country_code_format_check
    CHECK ((country COLLATE "C") ~ '^[A-Z]{2}$'::text);

COMMENT ON COLUMN public.manufacturers.country IS
  'Two-letter country code for the manufacturer headquarters; NULL means unknown.';