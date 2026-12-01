ALTER TABLE "public"."user_keysets"
  DROP CONSTRAINT "user_keysets_category_check";

ALTER TABLE "public"."user_keysets"
  ALTER COLUMN "category" DROP DEFAULT;

CREATE TYPE "public"."user_keyset_category" AS ENUM (
  'favorites',
  'bought',
  'hidden'
);

ALTER TABLE "public"."user_keysets"
  ALTER COLUMN "category" TYPE public.user_keyset_category USING "category"::public.user_keyset_category;

GRANT USAGE ON TYPE "public"."user_keyset_category" TO "authenticated", "service_role";
