CREATE TABLE "public"."collection_keysets" (
  "collection_id" uuid                     NOT NULL,
  "keyset_id"     text                     NOT NULL,
  "created_at"    timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT "collection_keysets_pkey" PRIMARY KEY (collection_id, keyset_id)
);

ALTER TABLE "public"."collection_keysets"
  ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE "public"."collection_keysets" FROM "anon";

CREATE TABLE "public"."collections" (
  "id"          uuid                     NOT NULL DEFAULT gen_random_uuid(),
  "name"        text                     NOT NULL,
  "share_token" uuid,
  "created_at"  timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT "collections_name_check" CHECK ((length(btrim(name)) > 0)),
  CONSTRAINT "collections_pkey" PRIMARY KEY (id),
  CONSTRAINT "collections_share_token_key" UNIQUE (share_token),
  "user_id"     uuid                     NOT NULL DEFAULT auth.uid()
);

ALTER TABLE "public"."collections"
  ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE "public"."collections" FROM "anon";

ALTER TABLE "public"."collection_keysets"
  ADD CONSTRAINT "collection_keysets_keyset_id_fkey" FOREIGN KEY (keyset_id) REFERENCES public.keysets(id) ON UPDATE CASCADE ON DELETE CASCADE;

ALTER TABLE "public"."collection_keysets"
  ADD CONSTRAINT "collection_keysets_collection_id_fkey" FOREIGN KEY (collection_id) REFERENCES public.collections(id) ON UPDATE CASCADE ON DELETE CASCADE;

CREATE INDEX collection_keysets_keyset_id_idx ON public.collection_keysets USING btree (keyset_id);

REVOKE ALL ON TABLE "public"."collection_keysets" FROM "authenticated";

GRANT DELETE, INSERT, SELECT ON TABLE "public"."collection_keysets" TO "authenticated";

REVOKE ALL ON TABLE "public"."collection_keysets" FROM "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."collection_keysets" TO "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."collection_keysets" TO "service_role";

REVOKE ALL ON TABLE "public"."collections" FROM "authenticated";

GRANT DELETE, INSERT, SELECT, UPDATE ON TABLE "public"."collections" TO "authenticated";

REVOKE ALL ON TABLE "public"."collections" FROM "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."collections" TO "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."collections" TO "service_role";

ALTER TABLE "public"."collections"
  ADD CONSTRAINT "collections_user_id_fkey" FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;

CREATE INDEX collections_user_id_idx ON public.collections USING btree (user_id);

CREATE POLICY "collection_keysets_delete_own" ON "public"."collection_keysets"
  FOR DELETE
  TO "authenticated"
  USING ((collection_id IN ( SELECT collections.id
   FROM public.collections
  WHERE (collections.user_id = ( SELECT auth.uid() AS uid)))));

CREATE POLICY "collection_keysets_insert_own" ON "public"."collection_keysets"
  FOR INSERT
  TO "authenticated"
  WITH CHECK ((collection_id IN ( SELECT collections.id
   FROM public.collections
  WHERE (collections.user_id = ( SELECT auth.uid() AS uid)))));

CREATE POLICY "collection_keysets_select_own" ON "public"."collection_keysets"
  FOR SELECT
  TO "authenticated"
  USING ((collection_id IN ( SELECT collections.id
   FROM public.collections
  WHERE (collections.user_id = ( SELECT auth.uid() AS uid)))));

CREATE POLICY "collections_delete_own" ON "public"."collections"
  FOR DELETE
  TO "authenticated"
  USING ((user_id = ( SELECT auth.uid() AS uid)));

CREATE POLICY "collections_insert_own" ON "public"."collections"
  FOR INSERT
  TO "authenticated"
  WITH CHECK ((user_id = ( SELECT auth.uid() AS uid)));

CREATE POLICY "collections_select_own" ON "public"."collections"
  FOR SELECT
  TO "authenticated"
  USING ((user_id = ( SELECT auth.uid() AS uid)));

CREATE POLICY "collections_update_own" ON "public"."collections"
  FOR UPDATE
  TO "authenticated"
  USING ((user_id = ( SELECT auth.uid() AS uid)))
  WITH CHECK ((user_id = ( SELECT auth.uid() AS uid)));
