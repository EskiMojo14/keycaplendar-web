SET local check_function_bodies = off;

DROP FUNCTION
  "public"."create_keyset"(text, text, text, date, text, text, date, date, public.keyset_status, text, text, text, boolean, smallint, date, public.date_precision, date,
  public.date_precision, date, public.date_precision, text, public.date_precision);

DROP VIEW "public"."keysets_with_status";

ALTER TABLE "public"."keysets"
  ADD COLUMN "updated_at" timestamp WITH time zone;

CREATE OR REPLACE FUNCTION private.set_keyset_updated_at()
  RETURNS TRIGGER
  LANGUAGE plpgsql
  SET search_path TO ''
  AS $function$
BEGIN
  IF pg_catalog.pg_trigger_depth() > 1 THEN
    RETURN NEW;
  END IF;

  IF (pg_catalog.to_jsonb(NEW) - ARRAY['updated_at', 'eta', 'ship_date', 'original_eta'])
    IS DISTINCT FROM
    (pg_catalog.to_jsonb(OLD) - ARRAY['updated_at', 'eta', 'ship_date', 'original_eta']) THEN
    NEW.updated_at := GREATEST(OLD.updated_at, pg_catalog.clock_timestamp());
  ELSE
    NEW.updated_at := OLD.updated_at;
  END IF;
  RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION private.touch_related_keyset()
  RETURNS TRIGGER
  LANGUAGE plpgsql
  SET search_path TO ''
  AS $function$
DECLARE
  affected_id text;
BEGIN
  -- Foreign-key cascades reflect shared-record changes, not set-specific edits.
  IF pg_catalog.pg_trigger_depth() > 1 THEN
    RETURN NULL;
  END IF;
  IF TG_OP = 'UPDATE' AND NEW IS NOT DISTINCT FROM OLD THEN
    RETURN NULL;
  END IF;

  FOR affected_id IN
    SELECT id FROM public.keysets
    WHERE id = CASE WHEN TG_OP <> 'INSERT' THEN OLD.keyset_id END
       OR id = CASE WHEN TG_OP <> 'DELETE' THEN NEW.keyset_id END
    ORDER BY id
    FOR UPDATE
  LOOP
    UPDATE public.keysets
    SET updated_at = GREATEST(updated_at, pg_catalog.clock_timestamp())
    WHERE id = affected_id;
  END LOOP;
  RETURN NULL;
END;
$function$;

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
    gb_launch_precision,
    updated_at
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

CREATE TRIGGER designs_touch_keyset
  AFTER INSERT OR DELETE OR UPDATE ON public.designs
  FOR EACH ROW
  EXECUTE FUNCTION private.touch_related_keyset();

CREATE TRIGGER keyset_colors_touch_keyset
  AFTER INSERT OR DELETE OR UPDATE ON public.keyset_colors
  FOR EACH ROW
  EXECUTE FUNCTION private.touch_related_keyset();

CREATE TRIGGER keysets_set_updated_at
  BEFORE UPDATE ON public.keysets
  FOR EACH ROW
  EXECUTE FUNCTION private.set_keyset_updated_at();

CREATE TRIGGER listings_touch_keyset
  AFTER INSERT OR DELETE OR UPDATE ON public.listings
  FOR EACH ROW
  EXECUTE FUNCTION private.touch_related_keyset();

REVOKE ALL ON FUNCTION "private"."set_keyset_updated_at"() FROM PUBLIC;

REVOKE ALL ON FUNCTION "private"."touch_related_keyset"() FROM PUBLIC;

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

