CREATE TABLE "public"."color_systems" (
  "name"       text                     NOT NULL,
  "is_generic" boolean                  NOT NULL DEFAULT false,
  "created_at" timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT "color_systems_name_check" CHECK (((name <> ''::text) AND (name = btrim(name)))),
  CONSTRAINT "color_systems_pkey" PRIMARY KEY (name)
);

ALTER TABLE "public"."color_systems"
  ENABLE ROW LEVEL SECURITY;

CREATE TABLE "public"."colors" (
  "system_name" text                     NOT NULL,
  "code"        text                     NOT NULL,
  "created_at"  timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT "colors_code_check" CHECK (((code <> ''::text) AND (code = btrim(code)))),
  CONSTRAINT "colors_pkey" PRIMARY KEY (system_name, code)
);

ALTER TABLE "public"."colors"
  ENABLE ROW LEVEL SECURITY;

CREATE TABLE "public"."keyset_colors" (
  "keyset_id"   text                     NOT NULL,
  "system_name" text                     NOT NULL,
  "color_code"  text                     NOT NULL,
  "created_at"  timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT "keyset_colors_pkey" PRIMARY KEY (keyset_id, system_name, color_code)
);

ALTER TABLE "public"."keyset_colors"
  ENABLE ROW LEVEL SECURITY;

ALTER TABLE "public"."colors"
  ADD CONSTRAINT "colors_system_name_fkey" FOREIGN KEY (system_name) REFERENCES public.color_systems(name) ON UPDATE CASCADE ON DELETE CASCADE;

ALTER TABLE "public"."keyset_colors"
  ADD CONSTRAINT "keyset_colors_keyset_id_fkey" FOREIGN KEY (keyset_id) REFERENCES public.keysets(id) ON UPDATE CASCADE ON DELETE CASCADE;

ALTER TABLE "public"."keyset_colors"
  ADD CONSTRAINT "keyset_colors_system_name_color_code_fkey" FOREIGN KEY (system_name, color_code) REFERENCES public.colors(system_name, code) ON UPDATE CASCADE ON DELETE CASCADE;

CREATE UNIQUE INDEX color_systems_name_case_insensitive_idx ON public.color_systems USING btree (lower(name));

CREATE UNIQUE INDEX colors_system_code_case_insensitive_idx ON public.colors USING btree (system_name, lower(code));

CREATE INDEX keyset_colors_color_idx ON public.keyset_colors USING btree (system_name, color_code, keyset_id);

CREATE POLICY "Editors and admins can delete color systems" ON "public"."color_systems"
  FOR DELETE
  TO "authenticated"
  USING (( SELECT private.has_any_role(ARRAY['admin'::private.app_role, 'editor'::private.app_role]) AS has_any_role));

CREATE POLICY "Editors and admins can insert color systems" ON "public"."color_systems"
  FOR INSERT
  TO "authenticated"
  WITH CHECK (( SELECT private.has_any_role(ARRAY['admin'::private.app_role, 'editor'::private.app_role]) AS has_any_role));

CREATE POLICY "Editors and admins can update color systems" ON "public"."color_systems"
  FOR UPDATE
  TO "authenticated"
  USING (( SELECT private.has_any_role(ARRAY['admin'::private.app_role, 'editor'::private.app_role]) AS has_any_role))
  WITH CHECK (( SELECT private.has_any_role(ARRAY['admin'::private.app_role, 'editor'::private.app_role]) AS has_any_role));

CREATE POLICY "Public read access" ON "public"."color_systems"
  FOR SELECT
  TO "anon", "authenticated"
  USING (true);

CREATE POLICY "Editors and admins can delete colors" ON "public"."colors"
  FOR DELETE
  TO "authenticated"
  USING (( SELECT private.has_any_role(ARRAY['admin'::private.app_role, 'editor'::private.app_role]) AS has_any_role));

CREATE POLICY "Editors and admins can insert colors" ON "public"."colors"
  FOR INSERT
  TO "authenticated"
  WITH CHECK (( SELECT private.has_any_role(ARRAY['admin'::private.app_role, 'editor'::private.app_role]) AS has_any_role));

CREATE POLICY "Editors and admins can update colors" ON "public"."colors"
  FOR UPDATE
  TO "authenticated"
  USING (( SELECT private.has_any_role(ARRAY['admin'::private.app_role, 'editor'::private.app_role]) AS has_any_role))
  WITH CHECK (( SELECT private.has_any_role(ARRAY['admin'::private.app_role, 'editor'::private.app_role]) AS has_any_role));

CREATE POLICY "Public read access" ON "public"."colors"
  FOR SELECT
  TO "anon", "authenticated"
  USING (true);

CREATE POLICY "Editors and designers can delete keyset colors" ON "public"."keyset_colors"
  FOR DELETE
  TO "authenticated"
  USING
    ((( SELECT private.has_any_role(ARRAY['admin'::private.app_role, 'editor'::private.app_role]) AS has_any_role) OR ( SELECT private.is_keyset_designer(keyset_colors.keyset_id)
    AS is_keyset_designer)));

CREATE POLICY "Editors and designers can insert keyset colors" ON "public"."keyset_colors"
  FOR INSERT
  TO "authenticated"
  WITH
    CHECK
    ((( SELECT private.has_any_role(ARRAY['admin'::private.app_role, 'editor'::private.app_role]) AS has_any_role) OR ( SELECT private.is_keyset_designer(keyset_colors.keyset_id)
    AS is_keyset_designer)));

CREATE POLICY "Editors and designers can update keyset colors" ON "public"."keyset_colors"
  FOR UPDATE
  TO "authenticated"
  USING
    ((( SELECT private.has_any_role(ARRAY['admin'::private.app_role, 'editor'::private.app_role]) AS has_any_role) OR ( SELECT private.is_keyset_designer(keyset_colors.keyset_id)
    AS is_keyset_designer)))
  WITH
    CHECK
    ((( SELECT private.has_any_role(ARRAY['admin'::private.app_role, 'editor'::private.app_role]) AS has_any_role) OR ( SELECT private.is_keyset_designer(keyset_colors.keyset_id)
    AS is_keyset_designer)));

CREATE POLICY "Public read access" ON "public"."keyset_colors"
  FOR SELECT
  TO "anon", "authenticated"
  USING (true);

REVOKE ALL ON TABLE "public"."color_systems" FROM "anon";

GRANT SELECT ON TABLE "public"."color_systems" TO "anon";

REVOKE ALL ON TABLE "public"."color_systems" FROM "authenticated";

GRANT DELETE, INSERT, SELECT, UPDATE ON TABLE "public"."color_systems" TO "authenticated";

REVOKE ALL ON TABLE "public"."color_systems" FROM "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."color_systems" TO "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."color_systems" TO "service_role";

REVOKE ALL ON TABLE "public"."colors" FROM "anon";

GRANT SELECT ON TABLE "public"."colors" TO "anon";

REVOKE ALL ON TABLE "public"."colors" FROM "authenticated";

GRANT DELETE, INSERT, SELECT, UPDATE ON TABLE "public"."colors" TO "authenticated";

REVOKE ALL ON TABLE "public"."colors" FROM "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."colors" TO "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."colors" TO "service_role";

REVOKE ALL ON TABLE "public"."keyset_colors" FROM "anon";

GRANT SELECT ON TABLE "public"."keyset_colors" TO "anon";

REVOKE ALL ON TABLE "public"."keyset_colors" FROM "authenticated";

GRANT DELETE, INSERT, SELECT, UPDATE ON TABLE "public"."keyset_colors" TO "authenticated";

REVOKE ALL ON TABLE "public"."keyset_colors" FROM "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."keyset_colors" TO "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."keyset_colors" TO "service_role";

