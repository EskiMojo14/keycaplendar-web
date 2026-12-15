ALTER TABLE "public"."listings"
  ADD COLUMN "eta" date;

ALTER TABLE "public"."listings"
  ADD COLUMN "eta_precision" public.date_precision;

ALTER TABLE "public"."listings"
  ADD CONSTRAINT "listings_eta_date_normalised_check" CHECK (((eta IS NULL) OR (eta = (date_trunc((eta_precision)::text, (eta)::timestamp
    with time zone))::date)));

ALTER TABLE "public"."listings"
  ADD CONSTRAINT "listings_eta_precision_check" CHECK (((eta IS NULL) = (eta_precision IS NULL)));