SET local check_function_bodies = off;

DROP FUNCTION
  "public"."create_keyset"(text, text, text, date, text, text, date, date, public.keyset_status, text, text, text, boolean, smallint, date, public.date_precision, date,
  public.date_precision, date, public.date_precision, text, public.date_precision);

CREATE OR REPLACE FUNCTION private.generate_keyset_id()
  RETURNS text
  LANGUAGE plpgsql
  SET search_path TO ''
  AS $function$
DECLARE
  alphabet constant text := 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
  result text := '';
  random_bytes bytea;
  random_byte integer;
  byte_index integer;
BEGIN
  WHILE length(result) < 20 LOOP
    random_bytes := extensions.gen_random_bytes(32);
    FOR byte_index IN 0..31 LOOP
      random_byte := pg_catalog.get_byte(random_bytes, byte_index);
      -- Reject the excess byte values so all 62 characters are equally likely.
      IF random_byte < 248 THEN
        result := result || pg_catalog.substr(alphabet, (random_byte % 62) + 1, 1);
        EXIT WHEN length(result) = 20;
      END IF;
    END LOOP;
  END LOOP;
  RETURN result;
END;
$function$;

CREATE OR REPLACE FUNCTION public.create_keyset (
  p_profile                text,
  p_colorway               text,
  p_ic_date                date,
  p_thumbnail              text,
  p_details                text,
  p_gb_launch              date                  DEFAULT NULL::date,
  p_gb_end                 date                  DEFAULT NULL::date,
  p_status_override        public.keyset_status  DEFAULT NULL::public.keyset_status,
  p_manufacturer           text                  DEFAULT NULL::text,
  p_sales_graph            text                  DEFAULT NULL::text,
  p_notes                  text                  DEFAULT NULL::text,
  p_shipped                boolean               DEFAULT NULL::boolean,
  p_revision               smallint              DEFAULT NULL::smallint,
  p_eta                    date                  DEFAULT NULL::date,
  p_eta_precision          public.date_precision DEFAULT NULL::public.date_precision,
  p_ship_date              date                  DEFAULT NULL::date,
  p_ship_date_precision    public.date_precision DEFAULT NULL::public.date_precision,
  p_original_eta           date                  DEFAULT NULL::date,
  p_original_eta_precision public.date_precision DEFAULT NULL::public.date_precision,
  p_seed_color             text                  DEFAULT NULL::text,
  p_gb_launch_precision    public.date_precision DEFAULT 'day'::public.date_precision,
  p_id                     text                  DEFAULT NULL::text
)
  RETURNS SETOF public.keysets_with_status
  LANGUAGE plpgsql
  SECURITY DEFINER
  SET search_path TO ''
  AS $function$
DECLARE
  designer_username text;
  keyset_id text;
BEGIN
  IF (SELECT auth.uid()) IS NULL THEN
    RAISE EXCEPTION 'Authentication is required to create a keyset'
      USING ERRCODE = '42501';
  END IF;

  SELECT designers.username
  INTO designer_username
  FROM public.designers
  JOIN private.designer_users
    ON designer_users.designer_username = designers.username
  WHERE designer_users.auth_user_id = (SELECT auth.uid());

  IF designer_username IS NULL THEN
    RAISE EXCEPTION 'A linked designer profile is required to create a keyset'
      USING ERRCODE = '42501';
  END IF;

  INSERT INTO public.keysets (
    id, profile, colorway, ic_date, gb_launch, gb_end, status_override,
    thumbnail, manufacturer, details, sales_graph, notes, shipped, revision,
    _eta, _eta_precision, _ship_date, _ship_date_precision, _original_eta,
    _original_eta_precision, seed_color, gb_launch_precision
  )
  VALUES (
    COALESCE(p_id, private.generate_keyset_id()), p_profile, p_colorway, p_ic_date,
    p_gb_launch, p_gb_end, p_status_override, p_thumbnail, p_manufacturer,
    p_details, p_sales_graph, p_notes, p_shipped, p_revision, p_eta,
    p_eta_precision, p_ship_date, p_ship_date_precision, p_original_eta,
    p_original_eta_precision, p_seed_color, p_gb_launch_precision
  )
  RETURNING id INTO keyset_id;

  INSERT INTO public.designs (designer_name, keyset_id)
  VALUES (designer_username, keyset_id);

  RETURN QUERY
  SELECT keysets_with_status.*
  FROM public.keysets_with_status
  WHERE keysets_with_status.id = keyset_id;
END;
$function$;

REVOKE ALL
  ON FUNCTION
    "public"."create_keyset"(text, text, date, text, text, date, date, public.keyset_status, text, text, text, boolean, smallint, date, public.date_precision, date,
    public.date_precision, date, public.date_precision, text, public.date_precision, text)
  FROM PUBLIC, "anon", "service_role";

REVOKE ALL ON FUNCTION "private"."generate_keyset_id"() FROM PUBLIC;

GRANT EXECUTE ON FUNCTION "private"."generate_keyset_id"() TO "authenticated", "service_role";

GRANT EXECUTE
  ON FUNCTION
    "public"."create_keyset"(text, text, date, text, text, date, date, public.keyset_status, text, text, text, boolean, smallint, date, public.date_precision, date,
    public.date_precision, date, public.date_precision, text, public.date_precision, text)
  TO "authenticated";

REVOKE ALL
  ON FUNCTION
    "public"."create_keyset"(text, text, date, text, text, date, date, public.keyset_status, text, text, text, boolean, smallint, date, public.date_precision, date,
    public.date_precision, date, public.date_precision, text, public.date_precision, text)
  FROM "postgres";

GRANT EXECUTE
  ON FUNCTION
    "public"."create_keyset"(text, text, date, text, text, date, date, public.keyset_status, text, text, text, boolean, smallint, date, public.date_precision, date,
    public.date_precision, date, public.date_precision, text, public.date_precision, text)
  TO "postgres";

ALTER TABLE "public"."keysets"
  ALTER COLUMN "id" SET DEFAULT private.generate_keyset_id();

