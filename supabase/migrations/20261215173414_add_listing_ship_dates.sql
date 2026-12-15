ALTER TABLE "public"."listings"
  ADD COLUMN "ship_date" date;

ALTER TABLE "public"."listings"
  ADD COLUMN "ship_date_precision" public.date_precision;

ALTER TABLE "public"."listings"
  ADD CONSTRAINT "listings_ship_date_normalised_check" CHECK (((ship_date IS NULL) OR (ship_date = (date_trunc((ship_date_precision)::text, (ship_date)::timestamp
    with time zone))::date)));

ALTER TABLE "public"."listings"
  ADD CONSTRAINT "listings_ship_date_precision_check" CHECK (((ship_date IS NULL) = (ship_date_precision IS NULL)));
