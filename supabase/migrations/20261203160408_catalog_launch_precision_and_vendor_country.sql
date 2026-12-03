SET local check_function_bodies = off;

DROP FUNCTION
  "public"."create_keyset"(text, text, text, date, text, text, date, date, public.keyset_status, text, text, text, boolean, smallint, date, public.date_precision, date,
  public.date_precision, date, public.date_precision, text);

DROP VIEW "public"."keysets_with_status";

ALTER TABLE "public"."keysets"
  ADD COLUMN "gb_launch_precision" public.date_precision NOT NULL DEFAULT 'day'::public.date_precision;

ALTER TABLE "public"."vendors"
  ALTER COLUMN "country" DROP NOT NULL;

ALTER TABLE "public"."keysets"
  ADD CONSTRAINT "keysets_gb_launch_precision_check"
    CHECK (((gb_launch IS NULL) OR (gb_launch = (date_trunc((gb_launch_precision)::text, (gb_launch)::timestamp without time zone))::date)));

CREATE VIEW "public"."keysets_with_status" WITH (security_invoker=true) AS  SELECT id,
    created_at,
    profile,
    colorway,
    ic_date,
    gb_launch,
    gb_end,
    status_override,
    thumbnail,
    manufacturer,
    details,
    sales_graph,
    notes,
    shipped,
    revision,
    _eta,
    _eta_precision,
    _ship_date,
    _ship_date_precision,
    eta,
    ship_date,
    _original_eta,
    _original_eta_precision,
    original_eta,
    COALESCE(status_override,
        CASE
            WHEN (gb_end < CURRENT_DATE) THEN 'closed'::public.keyset_status
            WHEN ((((gb_launch +
            CASE gb_launch_precision
                WHEN 'day'::public.date_precision THEN '1 day'::interval
                WHEN 'week'::public.date_precision THEN '7 days'::interval
                WHEN 'month'::public.date_precision THEN '1 mon'::interval
                WHEN 'quarter'::public.date_precision THEN '3 mons'::interval
                WHEN 'year'::public.date_precision THEN '1 year'::interval
                ELSE NULL::interval
            END) - '1 day'::interval))::date > CURRENT_DATE) THEN 'future'::public.keyset_status
            WHEN (gb_launch IS NOT NULL) THEN 'ongoing'::public.keyset_status
            ELSE 'ic'::public.keyset_status
        END) AS status,
    seed_color,
    supplemental_images,
    gb_launch_precision
   FROM public.keysets;

CREATE OR REPLACE FUNCTION public.create_keyset (
  p_id                     text,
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
  p_gb_launch_precision    public.date_precision DEFAULT 'day'::public.date_precision
)
  RETURNS SETOF public.keysets_with_status
  LANGUAGE plpgsql
  SECURITY DEFINER
  SET search_path TO ''
  AS $function$
DECLARE
  designer_username text;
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
    p_id, p_profile, p_colorway, p_ic_date, p_gb_launch, p_gb_end,
    p_status_override, p_thumbnail, p_manufacturer, p_details, p_sales_graph,
    p_notes, p_shipped, p_revision, p_eta, p_eta_precision, p_ship_date,
    p_ship_date_precision, p_original_eta, p_original_eta_precision,
    p_seed_color, p_gb_launch_precision
  );

  INSERT INTO public.designs (designer_name, keyset_id)
  VALUES (designer_username, p_id);

  RETURN QUERY
  SELECT keysets_with_status.*
  FROM public.keysets_with_status
  WHERE keysets_with_status.id = p_id;
END;
$function$;

REVOKE ALL
  ON FUNCTION
    "public"."create_keyset"(text, text, text, date, text, text, date, date, public.keyset_status, text, text, text, boolean, smallint, date, public.date_precision, date,
    public.date_precision, date, public.date_precision, text, public.date_precision)
  FROM PUBLIC, "anon", "service_role";

COMMENT ON COLUMN "public"."keysets"."gb_launch_precision" IS 'Precision of gb_launch; day is the default and the value is irrelevant when gb_launch is null.';

GRANT EXECUTE
  ON FUNCTION
    "public"."create_keyset"(text, text, text, date, text, text, date, date, public.keyset_status, text, text, text, boolean, smallint, date, public.date_precision, date,
    public.date_precision, date, public.date_precision, text, public.date_precision)
  TO "authenticated";

REVOKE ALL
  ON FUNCTION
    "public"."create_keyset"(text, text, text, date, text, text, date, date, public.keyset_status, text, text, text, boolean, smallint, date, public.date_precision, date,
    public.date_precision, date, public.date_precision, text, public.date_precision)
  FROM "postgres";

GRANT EXECUTE
  ON FUNCTION
    "public"."create_keyset"(text, text, text, date, text, text, date, date, public.keyset_status, text, text, text, boolean, smallint, date, public.date_precision, date,
    public.date_precision, date, public.date_precision, text, public.date_precision)
  TO "postgres";

REVOKE ALL ON TABLE "public"."keysets_with_status" FROM "anon";

GRANT SELECT ON TABLE "public"."keysets_with_status" TO "anon";

REVOKE ALL ON TABLE "public"."keysets_with_status" FROM "authenticated";

GRANT SELECT ON TABLE "public"."keysets_with_status" TO "authenticated";

REVOKE ALL ON TABLE "public"."keysets_with_status" FROM "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."keysets_with_status" TO "postgres";

REVOKE ALL ON TABLE "public"."keysets_with_status" FROM "service_role";

GRANT SELECT ON TABLE "public"."keysets_with_status" TO "service_role";

