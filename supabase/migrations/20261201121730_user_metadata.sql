SET local check_function_bodies = off;

CREATE TABLE "public"."user_metadata" (
  "user_id" uuid NOT NULL,
  CONSTRAINT "user_metadata_pkey" PRIMARY KEY (user_id)
);

ALTER TABLE "public"."user_metadata"
  ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE "public"."user_metadata" FROM "anon";

CREATE TYPE "public"."avatar_color" AS ENUM (
  'red',
  'pink',
  'purple',
  'deep-purple',
  'indigo',
  'blue',
  'light-blue',
  'cyan',
  'teal',
  'green',
  'light-green',
  'lime',
  'yellow',
  'amber',
  'orange',
  'deep-orange',
  'brown',
  'grey',
  'blue-grey'
);

ALTER TABLE "public"."user_metadata"
  ADD COLUMN "avatar_color" public.avatar_color NOT NULL;

CREATE OR REPLACE FUNCTION private.assign_avatar_color()
  RETURNS TRIGGER
  LANGUAGE plpgsql
  SECURITY DEFINER
  SET search_path TO ''
  AS $function$
DECLARE
  colors public.avatar_color[] := pg_catalog.enum_range(NULL::public.avatar_color);
BEGIN
  INSERT INTO public.user_metadata (user_id, avatar_color)
  VALUES (NEW.id, colors[1 + pg_catalog.floor(pg_catalog.random() * pg_catalog.cardinality(colors))::integer]);
  RETURN NEW;
END;
$function$;

ALTER TABLE "public"."user_metadata"
  ADD CONSTRAINT "user_metadata_user_id_fkey" FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;

CREATE POLICY "user_metadata_select_owner_or_admin" ON "public"."user_metadata"
  FOR SELECT
  TO "authenticated"
  USING (((user_id = ( SELECT auth.uid() AS uid)) OR ( SELECT private.has_any_role(ARRAY['admin'::private.app_role]) AS has_any_role)));

REVOKE ALL ON FUNCTION "private"."assign_avatar_color"() FROM PUBLIC;

REVOKE ALL ON TABLE "public"."user_metadata" FROM "authenticated";

GRANT SELECT ON TABLE "public"."user_metadata" TO "authenticated";

REVOKE ALL ON TABLE "public"."user_metadata" FROM "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."user_metadata" TO "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."user_metadata" TO "service_role";

GRANT USAGE ON TYPE "public"."avatar_color" TO "authenticated";

