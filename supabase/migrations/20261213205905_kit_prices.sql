CREATE TABLE "public"."kit_prices" (
  "id"         bigint                   GENERATED ALWAYS AS IDENTITY NOT NULL,
  "keyset_id"  text                     NOT NULL,
  "listing_id" bigint,
  "name"       text                     NOT NULL,
  "amount"     numeric                  NOT NULL,
  "currency"   text                     NOT NULL,
  "created_at" timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT "kit_prices_amount_check" CHECK (((amount >= (0)::numeric) AND (amount < 'Infinity'::numeric))),
  CONSTRAINT "kit_prices_currency_check" CHECK ((currency ~ '^[A-Z]{3}$'::text)),
  CONSTRAINT "kit_prices_keyset_listing_name_currency_key" UNIQUE NULLS NOT DISTINCT (keyset_id, listing_id, name, currency),
  CONSTRAINT "kit_prices_name_check" CHECK (((name <> ''::text) AND (name = btrim(name)))),
  CONSTRAINT "kit_prices_pkey" PRIMARY KEY (id)
);

ALTER TABLE "public"."kit_prices"
  ENABLE ROW LEVEL SECURITY;

ALTER TABLE "public"."kit_prices"
  ADD CONSTRAINT "kit_prices_keyset_id_fkey" FOREIGN KEY (keyset_id) REFERENCES public.keysets(id) ON UPDATE CASCADE ON DELETE CASCADE;

ALTER TABLE "public"."listings"
  ADD CONSTRAINT "listings_listing_id_keyset_id_key" UNIQUE (listing_id, keyset_id);

ALTER TABLE "public"."kit_prices"
  ADD CONSTRAINT "kit_prices_listing_keyset_fkey" FOREIGN KEY (listing_id, keyset_id) REFERENCES public.listings(listing_id, keyset_id) ON UPDATE CASCADE ON DELETE CASCADE;

CREATE INDEX kit_prices_listing_keyset_idx ON public.kit_prices USING btree (listing_id, keyset_id);

CREATE TRIGGER kit_prices_touch_keyset
  AFTER INSERT OR DELETE OR UPDATE ON public.kit_prices
  FOR EACH ROW
  EXECUTE FUNCTION private.touch_related_keyset();

CREATE POLICY "Editors and admins can delete kit prices" ON "public"."kit_prices"
  FOR DELETE
  TO "authenticated"
  USING (( SELECT private.has_any_role(ARRAY['admin'::private.app_role, 'editor'::private.app_role]) AS has_any_role));

CREATE POLICY "Editors and admins can insert kit prices" ON "public"."kit_prices"
  FOR INSERT
  TO "authenticated"
  WITH CHECK (( SELECT private.has_any_role(ARRAY['admin'::private.app_role, 'editor'::private.app_role]) AS has_any_role));

CREATE POLICY "Editors and admins can update kit prices" ON "public"."kit_prices"
  FOR UPDATE
  TO "authenticated"
  USING (( SELECT private.has_any_role(ARRAY['admin'::private.app_role, 'editor'::private.app_role]) AS has_any_role))
  WITH CHECK (( SELECT private.has_any_role(ARRAY['admin'::private.app_role, 'editor'::private.app_role]) AS has_any_role));

CREATE POLICY "Public read access" ON "public"."kit_prices"
  FOR SELECT
  TO "anon", "authenticated"
  USING (true);

REVOKE ALL ON SEQUENCE "public"."kit_prices_id_seq" FROM PUBLIC, "anon", "authenticated";

REVOKE ALL ON SEQUENCE "public"."kit_prices_id_seq" FROM "postgres";

GRANT SELECT, UPDATE, USAGE ON SEQUENCE "public"."kit_prices_id_seq" TO "postgres";

REVOKE ALL ON SEQUENCE "public"."kit_prices_id_seq" FROM "service_role";

GRANT SELECT, UPDATE, USAGE ON SEQUENCE "public"."kit_prices_id_seq" TO "service_role";

REVOKE ALL ON TABLE "public"."kit_prices" FROM PUBLIC, "anon";

GRANT SELECT ON TABLE "public"."kit_prices" TO "anon";

REVOKE ALL ON TABLE "public"."kit_prices" FROM "authenticated";

GRANT DELETE, INSERT, SELECT, UPDATE ON TABLE "public"."kit_prices" TO "authenticated";

REVOKE ALL ON TABLE "public"."kit_prices" FROM "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."kit_prices" TO "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."kit_prices" TO "service_role";
