CREATE TABLE "public"."user_keysets" (
  "keyset_id"  text                     NOT NULL,
  "category"   text                     NOT NULL,
  "created_at" timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT "user_keysets_category_check" CHECK ((category = ANY (ARRAY['favorites'::text, 'bought'::text, 'hidden'::text]))),
  "user_id"    uuid                     NOT NULL DEFAULT auth.uid(),
  CONSTRAINT "user_keysets_pkey" PRIMARY KEY (user_id, keyset_id, category)
);

ALTER TABLE "public"."user_keysets"
  ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE "public"."user_keysets" FROM "anon";

ALTER TABLE "public"."user_keysets"
  ADD CONSTRAINT "user_keysets_keyset_id_fkey" FOREIGN KEY (keyset_id) REFERENCES public.keysets(id) ON UPDATE CASCADE ON DELETE CASCADE;

CREATE INDEX user_keysets_keyset_idx ON public.user_keysets USING btree (keyset_id);

REVOKE ALL ON TABLE "public"."user_keysets" FROM "authenticated";

GRANT DELETE, INSERT, SELECT ON TABLE "public"."user_keysets" TO "authenticated";

REVOKE ALL ON TABLE "public"."user_keysets" FROM "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."user_keysets" TO "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."user_keysets" TO "service_role";

ALTER TABLE "public"."user_keysets"
  ADD CONSTRAINT "user_keysets_user_id_fkey" FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;

CREATE INDEX user_keysets_user_category_idx ON public.user_keysets USING btree (user_id, category, keyset_id);

CREATE POLICY "user_keysets_delete_own" ON "public"."user_keysets"
  FOR DELETE
  TO "authenticated"
  USING ((user_id = ( SELECT auth.uid() AS uid)));

CREATE POLICY "user_keysets_insert_own" ON "public"."user_keysets"
  FOR INSERT
  TO "authenticated"
  WITH CHECK ((user_id = ( SELECT auth.uid() AS uid)));

CREATE POLICY "user_keysets_select_own" ON "public"."user_keysets"
  FOR SELECT
  TO "authenticated"
  USING ((user_id = ( SELECT auth.uid() AS uid)));
