SET local check_function_bodies = off;

ALTER TABLE "public"."keyset_colors"
  ADD COLUMN "is_primary" boolean NOT NULL DEFAULT false;

ALTER TABLE "public"."keyset_colors"
  ADD COLUMN "is_accent" boolean NOT NULL DEFAULT false;

CREATE OR REPLACE FUNCTION private.validate_keyset_palette_color()
  RETURNS TRIGGER
  LANGUAGE plpgsql
  SET search_path TO ''
  AS $function$
BEGIN
  IF (NEW.is_primary OR NEW.is_accent)
    AND (
      TG_OP = 'INSERT'
      OR (NEW.is_primary AND NOT OLD.is_primary)
      OR (NEW.is_accent AND NOT OLD.is_accent)
      OR (
        (NEW.system_name, NEW.color_code) IS DISTINCT FROM (OLD.system_name, OLD.color_code)
        AND EXISTS (
          SELECT 1 FROM public.colors
          WHERE system_name = OLD.system_name AND code = OLD.color_code AND hex IS NOT NULL
        )
      )
    )
    AND NOT EXISTS (
      SELECT 1 FROM public.colors
      WHERE system_name = NEW.system_name AND code = NEW.color_code AND hex IS NOT NULL
    )
  THEN
    RAISE EXCEPTION 'Palette colours must have a hex value' USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION public.set_keyset_palette (
  p_keyset_id      text,
  p_primary_system text DEFAULT NULL::text,
  p_primary_code   text DEFAULT NULL::text,
  p_accent_system  text DEFAULT NULL::text,
  p_accent_code    text DEFAULT NULL::text
)
  RETURNS void
  LANGUAGE plpgsql
  SET search_path TO ''
  AS $function$
BEGIN
  IF (SELECT auth.uid()) IS NULL OR NOT (
    private.has_any_role(ARRAY['admin', 'editor']::private.app_role[])
    OR private.is_keyset_designer(p_keyset_id)
  ) THEN
    RAISE EXCEPTION 'Not permitted to set this keyset palette' USING ERRCODE = '42501';
  END IF;
  IF (p_primary_system IS NULL) <> (p_primary_code IS NULL)
    OR (p_accent_system IS NULL) <> (p_accent_code IS NULL) THEN
    RAISE EXCEPTION 'A palette colour requires a system and code' USING ERRCODE = '22023';
  END IF;

  PERFORM 1 FROM public.keysets WHERE id = p_keyset_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Keyset not found' USING ERRCODE = '22023';
  END IF;
  IF (p_primary_system IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM public.keyset_colors AS assignment
    JOIN public.colors AS color
      ON color.system_name = assignment.system_name AND color.code = assignment.color_code
    WHERE assignment.keyset_id = p_keyset_id
      AND assignment.system_name = p_primary_system AND assignment.color_code = p_primary_code
      AND color.hex IS NOT NULL
  )) OR (p_accent_system IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM public.keyset_colors AS assignment
    JOIN public.colors AS color
      ON color.system_name = assignment.system_name AND color.code = assignment.color_code
    WHERE assignment.keyset_id = p_keyset_id
      AND assignment.system_name = p_accent_system AND assignment.color_code = p_accent_code
      AND color.hex IS NOT NULL
  )) THEN
    RAISE EXCEPTION 'Palette colours must be assigned and have a hex value' USING ERRCODE = '22023';
  END IF;

  UPDATE public.keyset_colors SET is_primary = false, is_accent = false
    WHERE keyset_id = p_keyset_id AND (is_primary OR is_accent);
  UPDATE public.keyset_colors
    SET is_primary = (system_name = p_primary_system AND color_code = p_primary_code) IS TRUE,
        is_accent = (system_name = p_accent_system AND color_code = p_accent_code) IS TRUE
    WHERE keyset_id = p_keyset_id
      AND ((system_name = p_primary_system AND color_code = p_primary_code)
        OR (system_name = p_accent_system AND color_code = p_accent_code));
END;
$function$;

REVOKE ALL ON FUNCTION "public"."set_keyset_palette"(text, text, text, text, text) FROM PUBLIC, "anon", "service_role";

CREATE UNIQUE INDEX keyset_colors_accent_idx ON public.keyset_colors USING btree (keyset_id)
  WHERE is_accent;

CREATE UNIQUE INDEX keyset_colors_primary_idx ON public.keyset_colors USING btree (keyset_id)
  WHERE is_primary;

CREATE TRIGGER validate_keyset_palette_color
  BEFORE INSERT OR UPDATE ON public.keyset_colors
  FOR EACH ROW
  EXECUTE FUNCTION private.validate_keyset_palette_color();

GRANT EXECUTE ON FUNCTION "public"."set_keyset_palette"(text, text, text, text, text) TO "authenticated";

REVOKE ALL ON FUNCTION "public"."set_keyset_palette"(text, text, text, text, text) FROM "postgres";

GRANT EXECUTE ON FUNCTION "public"."set_keyset_palette"(text, text, text, text, text) TO "postgres";

